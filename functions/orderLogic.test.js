const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assertExpectedTotal,
  buildOrderItems,
  calculateOrderTotal,
  getPakistanDateKey,
  normalizeRequestedItems,
} = require("./orderLogic");

const products = new Map([
  ["shirt-1", {
    active: true,
    name: "Shirt",
    price: 1250,
    oldPrice: 1500,
    image: "https://example.com/shirt.jpg",
    sizes: ["M", "L"],
    colors: [{ name: "Black", image: "https://example.com/black.jpg" }],
    deliveryDays: 3,
  }],
]);

test("builds order prices from the catalog, not client-supplied prices", () => {
  const requestedItems = normalizeRequestedItems([{
    productId: "shirt-1",
    size: "M",
    color: "Black",
    quantity: 2,
    price: 1,
  }]);
  const items = buildOrderItems(requestedItems, products, "2026-12-25");

  assert.equal(items[0].price, 1250);
  assert.equal(items[0].deliveryDate, "2026-12-28");
  assert.equal(calculateOrderTotal(items), 2500);
});

test("rejects order totals that do not match catalog prices", () => {
  assert.throws(
    () => assertExpectedTotal(1, 2500),
    { code: "failed-precondition" },
  );
  assert.doesNotThrow(() => assertExpectedTotal(2500, 2500));
});

test("rejects invalid quantities and unavailable product options", () => {
  assert.throws(
    () => normalizeRequestedItems([{ productId: "shirt-1", quantity: 100 }]),
    { code: "invalid-argument" },
  );
  assert.throws(
    () => buildOrderItems(
      [{ productId: "shirt-1", size: "XS", color: "Black", quantity: 1 }],
      products,
      "2026-12-25",
    ),
    { code: "failed-precondition" },
  );
});

test("does not turn expired legacy delivery dates into one day", () => {
  const legacyProducts = new Map([
    ["shirt-1", {
      ...products.get("shirt-1"),
      deliveryDays: undefined,
      deliveryDate: "2025-01-01",
    }],
  ]);
  const [item] = buildOrderItems(
    [{ productId: "shirt-1", size: "M", color: "Black", quantity: 1 }],
    legacyProducts,
    "2026-12-25",
  );

  assert.equal(item.deliveryDate, "");
  assert.equal(item.deliveryDays, undefined);
});

test("allows a legacy product without color variants", () => {
  const legacyProducts = new Map([
    ["shirt-1", {
      ...products.get("shirt-1"),
      colors: [],
    }],
  ]);
  const [item] = buildOrderItems(
    [{ productId: "shirt-1", size: "M", color: "", quantity: 1 }],
    legacyProducts,
    "2026-12-25",
  );

  assert.equal(item.color, "");
  assert.equal(item.image, "https://example.com/shirt.jpg");
});

test("rejects a malformed or stale color variant clearly", () => {
  const malformedProducts = new Map([
    ["shirt-1", {
      ...products.get("shirt-1"),
      colors: [null, { name: "Black", image: "https://example.com/black.jpg" }],
    }],
  ]);

  assert.doesNotThrow(() => buildOrderItems(
    [{ productId: "shirt-1", size: "M", color: "Black", quantity: 1 }],
    malformedProducts,
    "2026-12-25",
  ));
  assert.throws(() => buildOrderItems(
    [{ productId: "shirt-1", size: "M", color: "Red", quantity: 1 }],
    malformedProducts,
    "2026-12-25",
  ), { code: "failed-precondition" });
});

test("uses the Pakistan calendar date for the order day", () => {
  assert.equal(getPakistanDateKey(new Date("2026-12-25T20:00:00.000Z")), "2026-12-26");
});
