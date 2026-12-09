import { translateWordList } from "../services/deeplTranslator.js";

export async function translateController(req, res, next) {
  try {
    const { words, targetLang = "es", sourceLang = "en" } = req.body;

    if (!Array.isArray(words) || words.length === 0) {
      return res
        .status(400)
        .json({ error: 'Debes enviar un arreglo "words" no vacío.' });
    }

    const dict = await translateWordList({
      words,
      targetLang,
      sourceLang,
      batchSize: 50,
    });

    const translations = words.map((original) => {
      const clean = typeof original === "string" ? original.trim() : "";
      return {
        original,
        translated: dict.get(clean) ?? original,
      };
    });

    return res.status(200).json({ translations });
  } catch (error) {
    return next(error);
  }
}
