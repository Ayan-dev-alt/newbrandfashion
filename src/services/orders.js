import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db, requireFirebase } from "../firebase";

export async function createOrder({ customer, items, total, paymentMethod = "cod" }) {
  requireFirebase();

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Please sign in before placing your order.");
  }

  const orderRef = doc(collection(db, "orders"));
  const orderId = `NBF-${orderRef.id}`;
  const orderItems = items.map((item) => ({
    productId: item.id,
    name: item.name,
    size: item.size || "",
    color: item.color || "",
    image: item.image || "",
    price: item.price,
    quantity: item.qty,
    deliveryDate: item.deliveryDate || "",
  }));
  const deliveryDate = orderItems.reduce(
    (latestDate, item) => item.deliveryDate > latestDate ? item.deliveryDate : latestDate,
    "",
  );
  const order = {
    orderId,
    userId: user.uid,
    customer,
    items: orderItems,
    deliveryDate,
    total,
    paymentMethod,
    status: "pending",
    createdAt: serverTimestamp(),
  };

  await setDoc(orderRef, order);
  return { documentId: orderRef.id, orderId, deliveryDate };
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
