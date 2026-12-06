const DAY_MS = 24 * 60 * 60 * 1000;

function parseDateOnly(value, endOfDay = false) {
  const match = typeof value === "string" && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);

  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function getProductDeliveryDays(product) {
  const deliveryDays = product?.deliveryDays;
  if (Number.isInteger(deliveryDays) && deliveryDays >= 1 && deliveryDays <= 365) {
    return deliveryDays;
  }

  const legacyDate = parseDateOnly(product?.deliveryDate);
  if (!legacyDate) return null;

  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const deliveryUtc = Date.UTC(
    legacyDate.getFullYear(),
    legacyDate.getMonth(),
    legacyDate.getDate(),
  );
  const daysUntilDelivery = Math.round((deliveryUtc - todayUtc) / DAY_MS);
  if (daysUntilDelivery < 0) return null;
  return Math.min(365, Math.max(1, daysUntilDelivery));
}

export function getDateAfterDays(days, fromDate = new Date()) {
  if (
    !Number.isInteger(days)
    || days < 0
    || !(fromDate instanceof Date)
    || Number.isNaN(fromDate.getTime())
  ) {
    return "";
  }

  const date = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getDeliveryTimeLabel(product) {
  const days = getProductDeliveryDays(product);
  if (days === null) return "To be confirmed";
  return `Delivery in ${days} ${days === 1 ? "day" : "days"}`;
}

export function isTodayOrFutureDateOnly(value) {
  const date = parseDateOnly(value);
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date.getTime() >= today.getTime();
}

export function getOrderDeliveryDate(order) {
  const manualDate = order?.promisedDeliveryAt?.toDate?.();
  if (manualDate instanceof Date && !Number.isNaN(manualDate.getTime())) return manualDate;
  return parseDateOnly(order?.deliveryDate, true);
}

export function formatOrderDate(value) {
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : value instanceof Date
      ? value
      : parseDateOnly(value);

  if (!date || Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
