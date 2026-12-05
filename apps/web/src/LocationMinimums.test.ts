import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { LocationMinimum } from "./LocationMinimums.js";

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: () => "zh-CN", setItem: () => {} },
});
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { documentElement: { lang: "" } },
});
const { LocationMinimumRows, ItemLocationMinimums, LocationShortageBadges, transferSourceFor } = await import("./LocationMinimums.js");
const { default: i18n } = await import("./i18n/index.js");

const tea: LocationMinimum = {
  itemId: "tea", itemName: "乌龙茶", baseUnit: "瓶", locationId: "living",
  locationName: "客厅", minimumQuantity: 4, quantity: 0, shortage: 4, availableElsewhere: 7,
};
function render(rows: LocationMinimum[], busy = false) {
  return renderToStaticMarkup(createElement(LocationMinimumRows, {
    rows, busy, onEdit: () => {}, onRemove: () => {}, onTransfer: () => {},
  }));
}

test("an empty configured location still displays its shortage and other-location stock", () => {
  const html = render([tea]);
  assert.match(html, /客厅/);
  assert.match(html, /0 瓶/);
  assert.match(html, /本位置缺少 4 瓶/);
  assert.match(html, /其他位置共 7 瓶/);
  assert.match(html, />移动库存<\/button>/);
  assert.doesNotMatch(html, /采购|购买/);
});

test("location shortages without other stock do not offer a stock move", () => {
  const html = render([{ ...tea, availableElsewhere: 0 }]);
  assert.match(html, /本位置缺少 4 瓶/);
  assert.doesNotMatch(html, />移动库存<\/button>/);
});

test("a satisfied location shows no transfer prompt and mutation controls disable while saving", () => {
  const satisfied = render([{ ...tea, quantity: 4, shortage: 0 }]);
  assert.match(satisfied, /充足/);
  assert.doesNotMatch(satisfied, /本位置缺少|>移动库存<\/button>/);
  const busy = render([tea], true);
  assert.equal((busy.match(/disabled=""/g) ?? []).length, 3);
});

test("inventory badges are clickable only when stock elsewhere can be moved", () => {
  const html = renderToStaticMarkup(createElement(LocationShortageBadges, {
    rows: [tea, { ...tea, locationId: "bedroom", locationName: "卧室", shortage: 1, availableElsewhere: 0 }], onTransfer: () => {},
  }));
  assert.match(html, /<button[^>]*>客厅缺 4 瓶<\/button>/);
  assert.match(html, /<span[^>]*>卧室缺 1 瓶<\/span>/);
});

test("transfers start from another location that has stock", () => {
  const item = { id: "tea", name: "乌龙茶", locationId: "living" } as never;
  const stock = [
    { itemId: "tea", locationId: "living", quantity: 0 },
    { itemId: "tea", locationId: "fridge", quantity: 4 },
  ] as never;
  assert.equal(transferSourceFor(tea, [item], stock)?.locationId, "fridge");
  assert.equal(transferSourceFor(tea, [item], [] as never), null);
});

test("English item settings use translated labels", async () => {
  await i18n.changeLanguage("en-US");
  try {
    const form = renderToStaticMarkup(createElement(ItemLocationMinimums, {
      homeId: "home", item: { id: "tea", baseUnit: "瓶" }, locations: [{ id: "living", name: "客厅", parentId: null }] as never, rows: [tea], onSaved: () => {}, onTransfer: () => {},
    }));
    assert.match(form, /Stock by location/);
    assert.match(form, />Add par level<\/button>/);
    assert.match(form, />Move stock<\/button>/);
    assert.match(form, />Remove<\/button>/);
  } finally {
    await i18n.changeLanguage("zh-CN");
  }
});
