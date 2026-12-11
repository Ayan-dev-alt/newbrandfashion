export function formatOrderId(value) {
  let id = String(value || "").trim().replace(/^NBF-?/i, "");
  // Firestore's 20-character auto document IDs are internal record keys,
  // not customer-facing order numbers.
  if (/^[A-Za-z0-9]{20}$/.test(id)) return "Order ID unavailable";
  if (/^\d+$/.test(id) && id.length < 8) id = id.padStart(8, "0");
  return id ? `NBF-${id}` : "NBF-";
}

export function normalizeTrackingPhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(2);
  if (digits.startsWith("92") && digits.length >= 12) return digits.slice(-10);
  if (digits.startsWith("0") && digits.length >= 11) return digits.slice(-10);
  return digits;
}
