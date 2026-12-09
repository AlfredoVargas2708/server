import * as deepl from "deepl-node";

// ───────────────────────── Configuración ─────────────────────────
const KEY = process.env.DEEPL_API_KEY || "";

const MAX_TEXTS_PER_REQUEST = 50; // límite duro de DeepL por request
const MAX_BYTES_PER_REQUEST = 100 * 1024; // DeepL acepta 128 KiB; dejamos margen
const MAX_CONCURRENT_REQUESTS = Number(process.env.DEEPL_MAX_CONCURRENCY) || 3;

const MAX_RETRIES = 4;
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 30000;

const CACHE_MAX_ENTRIES = 50000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 h

// ───────────────────────── Cliente (lazy) ─────────────────────────
let client = null;
function getClient() {
  if (!client) {
    // maxRetries: 0 -> desactivamos los reintentos internos de deepl-node
    // para no multiplicarlos con los nuestros (y poder pausar globalmente).
    client = new deepl.DeepLClient(KEY, { maxRetries: 0 });
  }
  return client;
}

// ───────────────────────── Caché LRU con TTL ─────────────────────────
class LruCache {
  constructor(maxEntries, ttlMs) {
    this.max = maxEntries;
    this.ttl = ttlMs;
    this.map = new Map();
  }
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // refresca posición (más reciente al final)
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + this.ttl });
    if (this.map.size > this.max) {
      this.map.delete(this.map.keys().next().value); // expulsa el más antiguo
    }
  }
}

const translationCache = new LruCache(CACHE_MAX_ENTRIES, CACHE_TTL_MS);
// key -> Promise<string> (deduplica llamadas idénticas concurrentes)
const inFlightRequests = new Map();

// ───────────────────────── Control de tasa ─────────────────────────
function createLimiter(max) {
  let active = 0;
  const waiting = [];
  const next = () => {
    if (active >= max || waiting.length === 0) return;
    active++;
    const { fn, resolve, reject } = waiting.shift();
    fn()
      .then(resolve, reject)
      .finally(() => {
        active--;
        next();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      waiting.push({ fn, resolve, reject });
      next();
    });
}

const limit = createLimiter(MAX_CONCURRENT_REQUESTS);

// Pausa global: si DeepL responde 429, TODAS las llamadas esperan,
// en lugar de que cada una siga golpeando el API por su cuenta.
let pausedUntil = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitIfPaused() {
  let remaining;
  while ((remaining = pausedUntil - Date.now()) > 0) {
    await sleep(remaining);
  }
}

function getRetryDelay(attempt) {
  const exp = INITIAL_RETRY_DELAY_MS * 2 ** attempt;
  const jitter = Math.random() * exp * 0.5; // jitter proporcional
  return Math.min(exp + jitter, MAX_RETRY_DELAY_MS);
}

function classifyError(error) {
  const status = error?.httpStatusCode;
  if (error instanceof deepl.QuotaExceededError || status === 456)
    return "fatal";
  if (error instanceof deepl.AuthorizationError || status === 403)
    return "fatal";
  if (error instanceof deepl.TooManyRequestsError || status === 429)
    return "rate-limit";
  if (
    error instanceof deepl.ConnectionError ||
    status === 503 ||
    status === 529 ||
    status >= 500
  ) {
    return "transient";
  }
  return "fatal";
}

// ───────────────────────── Utilidades ─────────────────────────
// DeepL: el origen no admite variantes regionales y algunos destinos genéricos están obsoletos.
const TARGET_ALIASES = { en: "en-US", pt: "pt-BR" };

function normalizeSource(lang) {
  return lang ? lang.split("-")[0].toLowerCase() : null;
}
function normalizeTarget(lang) {
  const l = lang.toLowerCase();
  return TARGET_ALIASES[l] ?? l;
}

// Agrupa por cantidad Y por tamaño en bytes.
function chunkItems(items) {
  const chunks = [];
  let current = [];
  let bytes = 0;
  for (const item of items) {
    const size = Buffer.byteLength(item.word, "utf8");
    if (
      current.length >= MAX_TEXTS_PER_REQUEST ||
      (current.length > 0 && bytes + size > MAX_BYTES_PER_REQUEST)
    ) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(item);
    bytes += size;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

// La caché distingue mayúsculas: "Apple" (empresa) != "apple" (fruta), y en
// otros idiomas el género/capitalización puede cambiar la traducción.
function buildCacheKey(word, source, target, optionsKey) {
  return `${source ?? "auto"}|${target}|${optionsKey}|${word}`;
}

// ───────────────────────── Llamada a DeepL con reintentos ─────────────────────────
async function translateBatch(texts, source, target, options) {
  for (let attempt = 0; ; attempt++) {
    await waitIfPaused();
    try {
      const res = await getClient().translateText(
        texts,
        source,
        target,
        options,
      );
      return (Array.isArray(res) ? res : [res]).map((r) => r?.text);
    } catch (error) {
      const kind = classifyError(error);

      if (kind === "fatal" || attempt >= MAX_RETRIES) throw error;

      const delay = getRetryDelay(attempt);
      if (kind === "rate-limit") {
        pausedUntil = Math.max(pausedUntil, Date.now() + delay);
      }
      console.warn(
        `⚠️ DeepL ${kind} (${error.httpStatusCode ?? error.name}). ` +
          `Reintento ${attempt + 1}/${MAX_RETRIES} en ${(delay / 1000).toFixed(1)}s`,
      );
      await sleep(delay);
    }
  }
}

/**
 * Traduce una lista de textos con caché LRU, deduplicación, lotes y control de tasa.
 *
 * @param {Object} params
 * @param {string[]} params.words
 * @param {string} params.targetLang          'es', 'en-US', 'pt-BR'...
 * @param {string|null} [params.sourceLang='en']  null = autodetección
 * @param {Object} [params.options]           Opciones de DeepL (formality, glossary, context...)
 * @returns {Promise<Map<string,string>>} original -> traducción (si falla, el original)
 */
export async function translateWordList({
  words,
  targetLang,
  sourceLang = "en",
  options = {},
}) {
  if (!KEY) {
    console.warn(
      "⚠️ DEEPL_API_KEY no configurada - devolviendo palabras sin traducir",
    );
    return new Map((words ?? []).map((w) => [w, w]));
  }
  if (!Array.isArray(words) || words.length === 0) return new Map();

  const source = normalizeSource(sourceLang);
  const target = normalizeTarget(targetLang);
  const deeplOptions = {
    splitSentences: "off",
    preserveFormatting: true,
    ...options,
  };
  const optionsKey = JSON.stringify(deeplOptions);

  const uniqueWords = [
    ...new Set(
      words
        .filter((w) => typeof w === "string")
        .map((w) => w.trim())
        .filter(Boolean),
    ),
  ];

  const resultsMap = new Map();

  // Mismo idioma origen/destino: DeepL devolvería error, no hay nada que traducir.
  if (source && target.split("-")[0] === source) {
    return new Map(uniqueWords.map((w) => [w, w]));
  }

  const pending = []; // promesas de otras llamadas en vuelo
  const toFetch = [];

  for (const word of uniqueWords) {
    const key = buildCacheKey(word, source, target, optionsKey);
    const cached = translationCache.get(key);

    if (cached !== undefined) {
      resultsMap.set(word, cached);
    } else if (inFlightRequests.has(key)) {
      // No hacemos await aquí: lo recolectamos y esperamos todo en paralelo al final
      pending.push(
        inFlightRequests.get(key).then((t) => resultsMap.set(word, t)),
      );
    } else {
      toFetch.push({ word, key });
    }
  }

  const batchTasks = chunkItems(toFetch).map((batch) => {
    // Registramos TODAS las claves en vuelo de inmediato (no solo las del lote actual)
    const batchPromise = limit(async () => {
      const texts = batch.map((i) => i.word);
      try {
        const translated = await translateBatch(
          texts,
          source,
          target,
          deeplOptions,
        );
        const out = new Map();
        batch.forEach((item, idx) => {
          const t = translated[idx];
          if (typeof t === "string") {
            translationCache.set(item.key, t); // solo cacheamos éxitos
            out.set(item.key, t);
          }
        });
        return out;
      } catch (error) {
        console.error(
          `❌ Error de traducción (${texts.length} textos): ${error.message}`,
        );
        return new Map(); // sin entradas -> se usa el original y NO se cachea
      }
    });

    const perKey = new Map();
    for (const item of batch) {
      const p = batchPromise.then((out) => out.get(item.key) ?? item.word);
      perKey.set(item.key, p);
      inFlightRequests.set(item.key, p);
    }

    return batchPromise
      .then((out) => {
        for (const item of batch)
          resultsMap.set(item.word, out.get(item.key) ?? item.word);
      })
      .finally(() => {
        for (const item of batch) {
          // borra solo si sigue siendo nuestra promesa
          if (inFlightRequests.get(item.key) === perKey.get(item.key)) {
            inFlightRequests.delete(item.key);
          }
        }
      });
  });

  await Promise.all([...pending, ...batchTasks]);
  return resultsMap;
}
