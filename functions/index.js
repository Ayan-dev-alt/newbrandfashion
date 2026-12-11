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
  normalizeTrackingPhone,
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
        trackingPhone: normalizeTrackingPhone(customer.phone),
        items,
        deliveryDate,
        total,
        advancePaid: 0,
        advanceConfirmed: false,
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

function canonicalOrderId(value) {
  const canonical = String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^NBF/, "");
  return /^\d+$/.test(canonical) && canonical.length < 8 ? canonical.padStart(8, "0") : canonical;
}

function dateValue(value) {
  if (!value) return "";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

exports.trackOrder = onCall(async (request) => {
  const data = request.data || {};
  const rawOrderId = typeof data.orderId === "string" ? data.orderId.trim() : "";
  const phone = normalizeTrackingPhone(data.phone);
  if (!rawOrderId || rawOrderId.length > 120 || phone.length < 10 || phone.length > 15) {
    throw new HttpsError("invalid-argument", "Enter a valid order ID and phone number.");
  }

  const orderId = rawOrderId.replace(/\s+/g, "");
  const idWithoutPrefix = orderId.replace(/^NBF-?/i, "");
  const canonicalId = canonicalOrderId(orderId);
  const idVariants = new Set([idWithoutPrefix, idWithoutPrefix.toUpperCase(), idWithoutPrefix.toLowerCase()]);
  if (/^\d+$/.test(canonicalId)) {
    idVariants.add(canonicalId);
    idVariants.add(String(Number(canonicalId)));
  }
  const candidates = new Set([orderId, orderId.toUpperCase(), orderId.toLowerCase()]);
  for (const idVariant of idVariants) {
    candidates.add(idVariant);
    candidates.add(`NBF-${idVariant}`);
    candidates.add(`nbf-${idVariant}`);
  }
  if (/^\d+$/.test(idWithoutPrefix)) {
    const numericId = Number(idWithoutPrefix);
    if (Number.isSafeInteger(numericId)) candidates.add(numericId);
  }

  let orderDocument = null;
  for (const candidate of candidates) {
    const querySnapshot = await db.collection("orders").where("orderId", "==", candidate).limit(1).get();
    if (!querySnapshot.empty) {
      orderDocument = querySnapshot.docs[0];
      break;
    }
    if (typeof candidate === "string" && /^[A-Z0-9_-]+$/i.test(candidate)) {
      const directSnapshot = await db.collection("orders").doc(candidate).get();
      if (directSnapshot.exists) {
        orderDocument = directSnapshot;
        break;
      }
    }
  }

  let order = orderDocument?.data();
  const orderMatchesPhone = (candidateOrder) => {
    return normalizeTrackingPhone(candidateOrder?.trackingPhone) === phone
      || normalizeTrackingPhone(candidateOrder?.customer?.phone) === phone;
  };
  const orderMatchesInputs = (candidate) => {
    const candidateOrder = candidate?.data();
    return candidateOrder
      && canonicalOrderId(candidateOrder.orderId || candidate.id) === canonicalOrderId(orderId)
      && orderMatchesPhone(candidateOrder);
  };
  let matchingPhoneOrderFound = false;
  if (!orderMatchesInputs(orderDocument)) {
    const trackedOrders = await db.collection("orders")
      .where("trackingPhone", "==", phone)
      .limit(500)
      .get();
    matchingPhoneOrderFound = trackedOrders.docs.some((candidate) => orderMatchesPhone(candidate.data()));
    const matchingTrackedOrder = trackedOrders.docs.find(orderMatchesInputs);
    if (matchingTrackedOrder) {
      orderDocument = matchingTrackedOrder;
      order = matchingTrackedOrder.data();
    }
  }

  if (!orderMatchesInputs(orderDocument)) {
    const phoneSuffix = phone.slice(-10);
    const phoneCandidates = new Set([
      String(data.phone || "").trim(),
      String(data.phone || "").replace(/\D/g, ""),
      `0${phoneSuffix}`,
      `+92${phoneSuffix}`,
      `92${phoneSuffix}`,
      `0092${phoneSuffix}`,
    ].filter(Boolean));
    const phoneSnapshot = await db.collection("orders")
      .where("customer.phone", "in", [...phoneCandidates])
      .limit(500)
      .get();
    matchingPhoneOrderFound ||= phoneSnapshot.docs.some((candidate) => orderMatchesPhone(candidate.data()));
    const matchingOrder = phoneSnapshot.docs.find((candidate) => {
      const candidateOrder = candidate.data();
      return canonicalOrderId(candidateOrder.orderId || candidate.id) === canonicalOrderId(orderId)
        && orderMatchesPhone(candidateOrder);
    });
    if (matchingOrder) {
      orderDocument = matchingOrder;
      order = matchingOrder.data();
    }
  }

  if (!orderMatchesInputs(orderDocument)) {
    const candidateOrder = orderDocument?.data();
    const candidateOrderId = candidateOrder?.orderId || orderDocument?.id;
    logger.warn("Order tracking lookup did not match", {
      orderIdSuffix: canonicalOrderId(orderId).slice(-4),
      orderDocumentFound: Boolean(candidateOrder),
      orderIdMatched: Boolean(candidateOrder && canonicalOrderId(candidateOrderId) === canonicalOrderId(orderId)),
      matchingPhoneOrderFound,
      savedPhoneMatched: Boolean(candidateOrder
        && orderMatchesPhone(candidateOrder)),
    });
    throw new HttpsError("not-found", "We could not find an order with those details.");
  }

  if (order.trackingPhone !== phone) {
    await orderDocument.ref.update({ trackingPhone: phone });
  }

  const shippingDate = dateValue(order.promisedDeliveryAt) || order.deliveryDate || "";
  return {
    orderId: order.orderId || orderDocument.id,
    createdAt: dateValue(order.createdAt),
    shippingDate,
    deliveredAt: dateValue(order.deliveredAt),
    status: ["pending", "processing", "shipped", "delivered", "cancelled"].includes(order.status)
      ? order.status : "pending",
    items: (Array.isArray(order.items) ? order.items : []).map((item) => ({
      productId: String(item.productId || ""),
      name: String(item.name || "Product"),
      size: String(item.size || ""),
      color: String(item.color || ""),
      quantity: Number(item.quantity) || 0,
      price: Number(item.price) || 0,
    })),
    subtotal: Number(order.subtotal) || (Array.isArray(order.items)
      ? order.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0)
      : 0),
    deliveryCharge: Number(order.deliveryCharge) || 0,
    total: Number(order.total) || 0,
  };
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
