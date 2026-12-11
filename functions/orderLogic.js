const DAY_MS = 24 * 60 * 60 * 1000;

class OrderLogicError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function fail(code, message) {
  throw new OrderLogicError(code, message);
}

function normalizeCustomer(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Enter valid customer details.");
  }

  const fields = {
    name: { required: true, maxLength: 100 },
    phone: { required: true, maxLength: 30 },
    email: { required: false, maxLength: 160 },
    city: { required: true, maxLength: 100 },
    area: { required: true, maxLength: 120 },
    address: { required: true, maxLength: 500 },
    landmark: { required: false, maxLength: 200 },
  };
  const customer = {};

  for (const [field, rules] of Object.entries(fields)) {
    const value = input[field] ?? "";
    if (typeof value !== "string") {
      fail("invalid-argument", `Enter a valid ${field}.`);
    }
    const normalized = value.trim();
    if ((rules.required && !normalized) || normalized.length > rules.maxLength) {
      fail("invalid-argument", `Enter a valid ${field}.`);
    }
    customer[field] = normalized;
  }

  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    fail("invalid-argument", "Enter a valid email address.");
  }
  return customer;
}

function normalizeTrackingPhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(2);
  if (digits.startsWith("92") && digits.length >= 12) return digits.slice(-10);
  if (digits.startsWith("0") && digits.length >= 11) return digits.slice(-10);
  return digits;
}

function normalizeRequestedItems(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 50) {
    fail("invalid-argument", "An order must contain between 1 and 50 items.");
  }

  return input.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      fail("invalid-argument", "An order item is invalid.");
    }

    const { productId, size = "", color = "", quantity } = item;
    if (
      typeof productId !== "string"
      || !productId
      || productId.includes("/")
      || productId.length > 150
      || typeof size !== "string"
      || size.length > 30
      || typeof color !== "string"
      || color.length > 50
      || !Number.isInteger(quantity)
      || quantity < 1
      || quantity > 99
    ) {
      fail("invalid-argument", "An order item has invalid product options or quantity.");
    }
    return { productId, size, color, quantity };
  });
}

function getPakistanDateKey(date) {
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const parts = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getProductDeliveryDays(product, orderDateKey) {
  if (Number.isInteger(product.deliveryDays) && product.deliveryDays >= 1 && product.deliveryDays <= 365) {
    return product.deliveryDays;
  }

  const legacyDate = typeof product.deliveryDate === "string"
    && product.deliveryDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!legacyDate) return null;

  const targetTime = Date.parse(`${product.deliveryDate}T00:00:00.000Z`);
  const orderTime = Date.parse(`${orderDateKey}T00:00:00.000Z`);
  if (!Number.isFinite(targetTime) || !Number.isFinite(orderTime)) return null;

  const daysUntilDelivery = Math.round((targetTime - orderTime) / DAY_MS);
  if (daysUntilDelivery < 0) return null;
  return Math.min(365, Math.max(1, daysUntilDelivery));
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildOrderItems(requestedItems, productsById, orderDateKey) {
  return requestedItems.map((requestedItem) => {
    const product = productsById.get(requestedItem.productId);
    if (!product || product.active !== true) {
      fail("failed-precondition", "One or more products are no longer available.");
    }

    const sizes = Array.isArray(product.sizes)
      ? product.sizes.filter((size) => typeof size === "string" && size)
      : [];
    const colors = Array.isArray(product.colors)
      ? product.colors.filter((option) => option && typeof option.name === "string" && option.name)
      : [];
    const size = requestedItem.size || sizes[0] || "";
    const color = requestedItem.color || colors[0]?.name || "";
    if (
      (sizes.length > 0 && !sizes.includes(size))
      || (colors.length > 0 && !colors.some((option) => option.name === color))
      || (colors.length === 0 && color !== "")
    ) {
      fail("failed-precondition", "A product option changed. Review your order and try again.");
    }

    const price = Number(product.price);
    if (!Number.isFinite(price) || price <= 0 || price > 10000000) {
      fail("failed-precondition", "A product has an invalid price and cannot be ordered.");
    }

    const selectedColor = colors.find((option) => option.name === color);
    const deliveryDays = getProductDeliveryDays(product, orderDateKey);
    return {
      productId: requestedItem.productId,
      name: product.name,
      size,
      color,
      image: selectedColor?.image || product.image || "",
      price,
      originalPrice: Math.max(price, Number(product.oldPrice) || price),
      quantity: requestedItem.quantity,
      ...(deliveryDays === null ? {} : { deliveryDays }),
      deliveryDate: deliveryDays === null ? "" : addDays(orderDateKey, deliveryDays),
    };
  });
}

function calculateOrderTotal(items) {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const roundedTotal = Math.round((total + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(roundedTotal) || roundedTotal < 0 || roundedTotal > 100000000) {
    fail("failed-precondition", "The order total is outside the allowed range.");
  }
  return roundedTotal;
}

function assertExpectedTotal(expectedTotal, actualTotal) {
  if (!Number.isFinite(expectedTotal) || expectedTotal < 0) {
    fail("invalid-argument", "The order total is invalid.");
  }
  if (Math.abs(expectedTotal - actualTotal) > 0.01) {
    fail("failed-precondition", "Product prices changed. Review your order and try again.");
  }
}

module.exports = {
  OrderLogicError,
  addDays,
  assertExpectedTotal,
  buildOrderItems,
  calculateOrderTotal,
  getPakistanDateKey,
  normalizeCustomer,
  normalizeTrackingPhone,
  normalizeRequestedItems,
};
