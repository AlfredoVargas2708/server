import axios from "axios";
import CacheManager from "../utils/cacheManager.js";
import { translateWordList } from "../utils/translate.js";

const URL = process.env.REBRICKABLE_API_URL || "";
const KEY = process.env.REBRICKABLE_API_KEY || "";

// Caché de colores individuales (10 minutos)
const colorCache = new CacheManager(10 * 60 * 1000);

export const ColorsController = {
  async getColors(targetLang = "es") {
    const allColors = [];
    let page = 1;
    const page_size = 100;
    let hasMore = true;

    while (hasMore) {
      try {
        const { data } = await axios.get(`${URL}/colors`, {
          headers: {
            Authorization: `key ${KEY}`,
          },
          params: { page, page_size },
        });

        if (data.results && data.results.length > 0) {
          allColors.push(
            ...data.results.filter((result) => result.id !== -1),
          );
          page++;

          // Esperar 100ms entre requests para evitar error 429
          await new Promise((resolve) => setTimeout(resolve, 100));

          // Verificar si hay más páginas
          hasMore = !!data.next;
        } else {
          hasMore = false;
        }
      } catch (error) {
        throw error;
      }
    }

    // Traducir nombres de colores
    const colorNames = allColors
      .map((c) => c.name)
      .filter((name) => typeof name === "string" && name.trim().length > 0);

    const translationsMap = await translateWordList({
      words: colorNames,
      targetLang,
      sourceLang: "en",
    });

    const translatedColors = allColors.map((color) => ({
      ...color,
      name_translated: translationsMap.get(color.name) ?? color.name,
    }));

    return {
      count: translatedColors.length,
      results: translatedColors,
    };
  },

  async getColor(color_id, targetLang = "es") {
    return colorCache.getOrSet(color_id, async () => {
      const { data } = await axios.get(`${URL}/colors/${color_id}`, {
        headers: {
          Authorization: `key ${KEY}`,
        },
      });

      // Traducir nombre del color
      const translationsMap = await translateWordList({
        words: [data.name],
        targetLang,
        sourceLang: "en",
      });

      return {
        ...data,
        name_translated: translationsMap.get(data.name) ?? data.name,
      };
    });
  },
};
