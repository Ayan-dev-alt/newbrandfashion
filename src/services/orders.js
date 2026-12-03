import {
  collection,
  doc,
  getDocs,
  getDoc,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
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
  const order = {
    orderId,
    userId: user.uid,
    customer,
    items: items.map((item) => ({
      productId: item.id,
      name: item.name,
      price: item.price,
      quantity: item.qty,
    })),
    total,
    paymentMethod,
    status: "pending",
    createdAt: serverTimestamp(),
  };

  await setDoc(orderRef, order);
  return { documentId: orderRef.id, orderId };
}

export async function listAdminOrders() {
  requireFirebase();
  const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(ordersQuery);
  return snapshot.docs.map((orderDocument) => ({
    id: orderDocument.id,
    ...orderDocument.data(),
  }));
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
  await updateDoc(doc(db, "orders", documentId), { status });
}
