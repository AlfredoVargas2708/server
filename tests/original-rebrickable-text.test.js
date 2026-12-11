import assert from "node:assert/strict";
import { test } from "node:test";
import axios from "axios";

process.env.REBRICKABLE_API_URL = "https://example.test";
process.env.DATABASE_URL ||= "postgres://localhost/test";

test("los controladores conservan los nombres originales de Rebrickable", async (t) => {
  const part = {
    element_id: "1",
    part: { name: "  Blue Brick  ", part_num: "p", part_cat_id: 7 },
    color: { id: 2, name: "Bright Blue", rgb: "0000ff" },
  };
  const responses = {
    "https://example.test/colors": { results: [{ id: 2, name: "Bright Blue" }], next: null },
    "https://example.test/colors/2": { id: 2, name: "Bright Blue", rgb: "0000ff" },
    "https://example.test/part_categories": { results: [{ id: 7, name: "Bricks" }] },
    "https://example.test/part_categories/7": { id: 7, name: "Bricks" },
    "https://example.test/elements/1": { ...part, element_img_url: "image" },
    "https://example.test/sets/123-1": { set_num: "123-1", name: "  Space Ship  ", theme_id: 1, num_parts: 1 },
    "https://example.test/sets/123-1/parts": { results: [part], next: null },
    "https://example.test/minifigs/fig-1": { name: "Space Explorer", num_parts: 1 },
    "https://example.test/minifigs/fig-1/parts": { results: [part], next: null },
    "https://example.test/parts/p/colors": { results: [{ color_id: 2 }], next: null },
    "/themes/": { results: [{ id: 1, name: "Space", parent_id: null }], next: null },
    "/themes/3/": { id: 3, name: "Child", parent_id: 4 },
    "/themes/4/": { id: 4, name: "Original Parent", parent_id: null },
  };
  const originalAdapter = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = originalAdapter; });
  axios.defaults.adapter = async (config) => {
    const data = responses[config.url];
    if (!data) throw new Error(`URL inesperada: ${config.url}`);
    return { data, status: 200, statusText: "OK", headers: {}, config };
  };

  const { ColorsController } = await import("../controllers/colors.controller.js");
  const { PartCategoriesController } = await import("../controllers/part_categories.controller.js");
  const { ElementsController } = await import("../controllers/elements.controller.js");
  const { ThemesController } = await import("../controllers/themes.controller.js");
  const { SetsController } = await import("../controllers/sets.controller.js");
  const { MinifigsController } = await import("../controllers/minifigs.controller.js");
  const { PartsController } = await import("../controllers/parts.controller.js");

  assert.deepEqual((await ColorsController.getColors()).results[0], responses["https://example.test/colors"].results[0]);
  assert.deepEqual(await ColorsController.getColor(2), responses["https://example.test/colors/2"]);
  assert.deepEqual(await PartCategoriesController.getPartCategories(), responses["https://example.test/part_categories"]);
  assert.deepEqual(await PartCategoriesController.getPartCategory(7), responses["https://example.test/part_categories/7"]);
  assert.deepEqual((await ThemesController.getThemes()).results[0], responses["/themes/"].results[0]);
  assert.deepEqual(await ThemesController.getTheme(3), responses["/themes/4/"]);

  const element = await ElementsController.getElement(1);
  assert.equal(element.element_name, "  Blue Brick  ");
  assert.equal(element.color_name, "Bright Blue");
  assert.equal(element.part_cat_name, "Bricks");
  const set = await SetsController.getSet("123");
  assert.equal(set.name, "  Space Ship  ");
  assert.equal(set.theme_name, "Space");

  for (const result of [
    (await SetsController.getSetParts("123", 1, 10)).results[0],
    (await SetsController.getSetParts("123", 1, 10, 2)).results[0],
    (await MinifigsController.getMinifigParts("fig-1", 1, 10)).results[0],
  ]) {
    assert.equal(result.element_name, "  Blue Brick  ");
    assert.equal(result.color_name, "Bright Blue");
    assert.equal(result.part_cat_name, "Bricks");
  }
  assert.deepEqual(await MinifigsController.getMinifig("fig-1"), {
    name: "Space Explorer",
    num_parts: 1,
    num_pieces: 1,
  });
  assert.equal((await PartsController.getPartColors("p", 1, 10)).results[0].color_name, "Bright Blue");
  assert.equal((await PartsController._enrichThemeResults([{ theme_id: 1 }]))[0].theme_name, "Space");
});
