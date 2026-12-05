export function getProductVariantUrl(item) {
  if (!item?.productId) return "";

  const params = new URLSearchParams();
  if (item.size) params.set("size", item.size);
  if (item.color) params.set("color", item.color);
  const query = params.toString();

  return `/product/${encodeURIComponent(item.productId)}${query ? `?${query}` : ""}`;
}
