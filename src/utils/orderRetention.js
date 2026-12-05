export const ORDER_HISTORY_MONTHS = 6;

export function getOrderHistoryCutoff(now = new Date()) {
  const cutoff = new Date(now);
  const originalDay = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - ORDER_HISTORY_MONTHS);
  const lastDayOfMonth = new Date(Date.UTC(
    cutoff.getUTCFullYear(),
    cutoff.getUTCMonth() + 1,
    0,
  )).getUTCDate();
  cutoff.setUTCDate(Math.min(originalDay, lastDayOfMonth));
  return cutoff;
}

export function isWithinOrderHistory(order, cutoff = getOrderHistoryCutoff()) {
  const createdAt = order.createdAt?.toDate?.();
  return createdAt instanceof Date
    && !Number.isNaN(createdAt.getTime())
    && createdAt >= cutoff;
}
