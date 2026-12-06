import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { auth, cloudFunctions, db, requireFirebase } from "../firebase";

export async function createOrder({
  customer,
  items,
  total,
  paymentMethod = "cod",
  visitorAnalyticsId = "",
}) {
  requireFirebase();

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Please sign in before placing your order.");
  }

  if (!cloudFunctions) throw new Error("Order service is not configured.");
  const createOrderCallable = httpsCallable(cloudFunctions, "createOrder");
  const result = await createOrderCallable({
    customer,
    items: items.map((item) => ({
      productId: item.id,
      size: item.size || "",
      color: item.color || "",
      quantity: item.qty,
    })),
    expectedTotal: total,
    paymentMethod,
    visitorAnalyticsId,
  });
  return result.data;
}

export function watchAdminOrders(onOrders, onError) {
  requireFirebase();
  const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));
  return onSnapshot(
    ordersQuery,
    (snapshot) => onOrders(snapshot.docs.map((orderDocument) => ({
      id: orderDocument.id,
      ...orderDocument.data(),
    }))),
    onError,
  );
}

export function watchCustomerOrders(userId, onOrders, onError) {
  requireFirebase();
  const ordersQuery = query(
    collection(db, "orders"),
    where("userId", "==", userId),
  );
  return onSnapshot(
    ordersQuery,
    (snapshot) => onOrders(
      snapshot.docs
        .map((orderDocument) => ({ id: orderDocument.id, ...orderDocument.data() }))
        .sort((left, right) => (
          (right.createdAt?.toMillis?.() || 0) - (left.createdAt?.toMillis?.() || 0)
        )),
    ),
    onError,
  );
}

export async function deleteCustomerOrder(documentId) {
  requireFirebase();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Sign in to delete an order from your account.");
  }
  await deleteDoc(doc(db, "orders", documentId));
}

export async function deleteAdminOrder(documentId) {
  requireFirebase();
  await deleteDoc(doc(db, "orders", documentId));
}

export async function getOrderForCurrentUser(documentId) {
  requireFirebase();

  const user = auth.currentUser || await new Promise((resolve) => {
    let unsubscribe = () => {};
    unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      unsubscribe();
      resolve(currentUser);
    });
  });
  if (!user) throw new Error("Sign in with the account used to place the order to view it.");

  const orderDocument = await getDoc(doc(db, "orders", documentId));
  if (!orderDocument.exists()) throw new Error("Order not found.");
  return { id: orderDocument.id, ...orderDocument.data() };
}

export function watchOrderForCurrentUser(documentId, userId, onOrder, onError) {
  requireFirebase();
  if (!userId) throw new Error("Sign in with the account used to place the order to view it.");

  return onSnapshot(
    doc(db, "orders", documentId),
    (orderDocument) => {
      if (!orderDocument.exists()) {
        onError(new Error("Order not found."));
        return;
      }

      const order = orderDocument.data();
      if (order.userId !== userId) {
        onError(new Error("This order belongs to a different account."));
        return;
      }
      onOrder({ id: orderDocument.id, ...order });
    },
    onError,
  );
}

export async function updateOrderStatus(documentId, status) {
  requireFirebase();
  const updates = { status };
  if (status === "delivered") updates.deliveredAt = serverTimestamp();
  if (status === "cancelled") updates.cancelledAt = serverTimestamp();
  await updateDoc(doc(db, "orders", documentId), updates);
}

export async function updateOrderDeliveryDate(documentId, deliveryDate) {
  requireFirebase();
  const match = deliveryDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error("Choose a valid delivery date.");

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day, 23, 59, 59, 999);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    throw new Error("Choose a valid delivery date.");
  }

  const promisedDeliveryAt = Timestamp.fromDate(date);
  await updateDoc(doc(db, "orders", documentId), { promisedDeliveryAt });
  return promisedDeliveryAt;
}

export async function updateOrderAdvancePaid(documentId, advancePaid) {
  requireFirebase();
  if (!Number.isInteger(advancePaid) || advancePaid < 0) {
    throw new Error("Enter a whole-number advance amount of zero or more.");
  }
  await updateDoc(doc(db, "orders", documentId), {
    advancePaid,
    advanceConfirmed: true,
  });
}
