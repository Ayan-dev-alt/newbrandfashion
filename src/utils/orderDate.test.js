import test from "node:test";
import assert from "node:assert/strict";
import { getDateAfterDays, getProductDeliveryDays } from "./orderDate.js";

test("delivery estimates add calendar days from the order date", () => {
  assert.equal(getDateAfterDays(3, new Date(2026, 11, 25)), "2026-12-28");
});

test("expired legacy delivery dates require confirmation", () => {
  assert.equal(getProductDeliveryDays({ deliveryDate: "2025-01-01" }), null);
});
