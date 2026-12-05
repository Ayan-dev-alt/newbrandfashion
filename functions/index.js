const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { logger } = require("firebase-functions");
const { onSchedule } = require("firebase-functions/v2/scheduler");

initializeApp();

const db = getFirestore();
const DELETE_BATCH_SIZE = 400;

function sixMonthsAgo(now) {
  const cutoff = new Date(now);
  const originalDay = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);
  const lastDayOfMonth = new Date(Date.UTC(
    cutoff.getUTCFullYear(),
    cutoff.getUTCMonth() + 1,
    0,
  )).getUTCDate();
  cutoff.setUTCDate(Math.min(originalDay, lastDayOfMonth));
  return cutoff;
}

exports.deleteExpiredOrders = onSchedule(
  { schedule: "every day 03:00", timeZone: "Etc/UTC", timeoutSeconds: 540 },
  async () => {
    const cutoff = sixMonthsAgo(new Date());
    const expiredOrders = db.collection("orders");
    let deletedCount = 0;

    while (true) {
      const snapshot = await expiredOrders
        .where("createdAt", "<", cutoff)
        .orderBy("createdAt")
        .limit(DELETE_BATCH_SIZE)
        .get();

      if (snapshot.empty) break;

      const batch = db.batch();
      snapshot.docs.forEach((order) => batch.delete(order.ref));
      await batch.commit();
      deletedCount += snapshot.size;
    }

    logger.info("Expired order cleanup completed", {
      deletedCount,
      cutoff: cutoff.toISOString(),
    });
  },
);
