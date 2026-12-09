import axios from "axios";
import CacheManager from "../utils/cacheManager.js";
import { translateWordList } from "../utils/translate.js";

const URL = process.env.REBRICKABLE_API_URL || "";
const KEY = process.env.REBRICKABLE_API_KEY || "";
const categoriesCache = new CacheManager(5 * 60 * 1000);
const categoryCache = new CacheManager(5 * 60 * 1000);

export const PartCategoriesController = {
  async getPartCategories(targetLang = "es") {
    return categoriesCache.getOrSet("all", async () => {
      const { data } = await axios.get(`${URL}/part_categories`, {
        headers: {
          Authorization: `key ${KEY}`,
        },
      });

      // Traducir nombres de categorías
      const categoryNames = data.results
        .map((c) => c.name)
        .filter((name) => typeof name === "string" && name.trim().length > 0);

      const translationsMap = await translateWordList({
        words: categoryNames,
        targetLang,
        sourceLang: "en",
      });

      const translatedResults = data.results.map((category) => ({
        ...category,
        name_translated: translationsMap.get(category.name) ?? category.name,
      }));

      return {
        ...data,
        results: translatedResults,
      };
    });
  },

  async getPartCategory(part_cat_id, targetLang = "es") {
    return categoryCache.getOrSet(part_cat_id, async () => {
      const { data } = await axios.get(`${URL}/part_categories/${part_cat_id}`, {
        headers: {
          Authorization: `key ${KEY}`,
        },
      });

      // Traducir nombre de categoría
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
