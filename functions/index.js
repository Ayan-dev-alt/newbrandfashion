const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { logger } = require("firebase-functions");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { HttpsError, onCall } = require("firebase-functions/v2/https");
const {
  assertExpectedTotal,
  buildOrderItems,
  calculateOrderTotal,
  getPakistanDateKey,
  normalizeCustomer,
  normalizeRequestedItems,
} = require("./orderLogic");

initializeApp();

const db = getFirestore();
const DELETE_BATCH_SIZE = 400;

exports.createOrder = onCall(async (request) => {
  if (!request.auth || request.auth.token.firebase?.sign_in_provider === "anonymous") {
    throw new HttpsError("unauthenticated", "Sign in before placing your order.");
  }

  const data = request.data || {};
  if (data.paymentMethod !== "cod") {
    throw new HttpsError("invalid-argument", "Only Cash on Delivery is available.");
  }

  try {
    const customer = normalizeCustomer(data.customer);
    const requestedItems = normalizeRequestedItems(data.items);
    const visitorAnalyticsId = data.visitorAnalyticsId ?? "";
    if (typeof visitorAnalyticsId !== "string" || visitorAnalyticsId.length > 128) {
      throw new HttpsError("invalid-argument", "Visitor tracking data is invalid.");
    }

    const orderDate = new Date();
    const orderDateKey = getPakistanDateKey(orderDate);
    const orderRef = db.collection("orders").doc();
    const orderId = `NBF-${orderRef.id}`;
    const productIds = [...new Set(requestedItems.map((item) => item.productId))];
    const order = await db.runTransaction(async (transaction) => {
      const productRecords = new Map();
      for (const productId of productIds) {
        const productSnapshot = await transaction.get(db.collection("products").doc(productId));
        if (productSnapshot.exists) productRecords.set(productId, productSnapshot.data());
      }

      const items = buildOrderItems(requestedItems, productRecords, orderDateKey);
      const total = calculateOrderTotal(items);
      assertExpectedTotal(data.expectedTotal, total);
      const deliveryDate = items.reduce(
        (latestDate, item) => item.deliveryDate > latestDate ? item.deliveryDate : latestDate,
        "",
      );
      const orderData = {
        orderId,
        userId: request.auth.uid,
        customer,
        items,
        deliveryDate,
        total,
        advancePaid: 0,
        advanceConfirmed: false,
        paymentMethod: "cod",
        status: "pending",
        createdAt: orderDate,
        ...(visitorAnalyticsId ? { visitorAnalyticsId } : {}),
      };

      transaction.create(orderRef, orderData);
      return orderData;
    });

    return {
      documentId: orderRef.id,
      ...order,
      createdAt: orderDate.toISOString(),
    };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error.code === "invalid-argument" || error.code === "failed-precondition") {
      throw new HttpsError(error.code, error.message);
    }
    logger.error("Order creation failed.", {
      uid: request.auth.uid,
      errorCode: error.code || "unknown",
      errorMessage: error.message || "",
      stack: error.stack || "",
    });
    throw new HttpsError("internal", "Could not place your order. Please try again.");
  }
});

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

exports.deleteExpiredVisitorAnalytics = onSchedule(
  { schedule: "every day 03:30", timeZone: "Etc/UTC", timeoutSeconds: 540 },
  async () => {
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const visitorSessions = db.collection("visitorAnalytics");
    let deletedCount = 0;

    while (true) {
      const snapshot = await visitorSessions
        .where("lastSeenAt", "<", cutoff)
        .orderBy("lastSeenAt")
        .limit(DELETE_BATCH_SIZE)
        .get();

      if (snapshot.empty) break;

      const sessionIds = snapshot.docs.map((visitor) => visitor.id);
      const result = await getAuth().deleteUsers(sessionIds);
      const failedDeletes = result.errors.filter(
        ({ error }) => error.code !== "auth/user-not-found",
      );
      if (failedDeletes.length) {
        logger.error("Anonymous visitor account cleanup failed", {
          failedCount: failedDeletes.length,
        });
        throw new Error("Could not clean up expired anonymous visitor accounts.");
      }

      const batch = db.batch();
      snapshot.docs.forEach((visitor) => batch.delete(visitor.ref));
      await batch.commit();
      deletedCount += snapshot.size;
    }

    logger.info("Expired visitor analytics cleanup completed", {
      deletedCount,
      cutoff: cutoff.toISOString(),
    });
  },
);
