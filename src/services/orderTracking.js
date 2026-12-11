import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db, requireFirebase } from "../firebase";
import { normalizeTrackingPhone } from "../utils/orderId";

function canonicalOrderId(value) {
  const id = String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^NBF/, "");
  return /^\d+$/.test(id) && id.length < 8 ? id.padStart(8, "0") : id;
}

function dateValue(value) {
  if (!value) return "";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export async function lookupOrderForTracking(orderId, phone) {
  requireFirebase();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    const error = new Error("Sign in to track orders placed from your account.");
    error.code = "auth-required";
    throw error;
  }

  const requestedId = canonicalOrderId(orderId);
  const requestedPhone = normalizeTrackingPhone(phone);
  if (!requestedId || requestedPhone.length < 10 || requestedPhone.length > 15) {
    throw new Error("Enter a valid order ID and phone number.");
  }

  // Firestore rules only allow customers to list their own orders. Query by the
  // signed-in UID first, then verify both the ID and phone against each result.
  const snapshot = await getDocs(query(
    collection(db, "orders"),
    where("userId", "==", user.uid),
  ));
  const match = snapshot.docs.find((document) => {
    const order = document.data();
    const phoneMatches = normalizeTrackingPhone(order.trackingPhone) === requestedPhone
      || normalizeTrackingPhone(order.customer?.phone) === requestedPhone;
    return phoneMatches
      && canonicalOrderId(order.orderId || document.id) === requestedId;
  });

  if (!match) throw new Error("We could not find an order with those details.");

  const order = match.data();
  return {
    orderId: order.orderId || match.id,
    createdAt: dateValue(order.createdAt),
    shippingDate: dateValue(order.promisedDeliveryAt) || order.deliveryDate || "",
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
    subtotal: Number(order.subtotal) || 0,
    deliveryCharge: Number(order.deliveryCharge) || 0,
    total: Number(order.total) || 0,
  };
}
