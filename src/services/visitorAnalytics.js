import { signInAnonymously } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from "firebase/firestore";
import { db, requireFirebase, visitorAuth, visitorDb } from "../firebase";

const HISTORY_DAYS = 90;
let anonymousSignIn;

function getAllowedPage(pathname) {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/product/")) return "product";
  if (pathname.startsWith("/track-order")) return "track-order";
  if (["/shop", "/cart", "/checkout", "/wishlist", "/account", "/login"].includes(pathname)) {
    return pathname.slice(1);
  }
  return "other";
}

async function getVisitorId() {
  requireFirebase();
  if (!visitorAuth || !visitorDb) throw new Error("Anonymous visitor tracking is not available.");

  const currentUser = visitorAuth.currentUser;
  if (currentUser?.isAnonymous) return currentUser.uid;
  if (!anonymousSignIn) {
    anonymousSignIn = signInAnonymously(visitorAuth)
      .then((credential) => credential.user.uid)
      .finally(() => {
        anonymousSignIn = undefined;
      });
  }
  return anonymousSignIn;
}

async function updateVisitorActivity({ pathname, event }) {
  const visitorId = await getVisitorId();
  const sessionRef = doc(visitorDb, "visitorAnalytics", visitorId);
  const page = pathname ? getAllowedPage(pathname) : undefined;

  await runTransaction(visitorDb, async (transaction) => {
    const snapshot = await transaction.get(sessionRef);
    if (!snapshot.exists()) {
      transaction.set(sessionRef, {
        sessionId: visitorId,
        firstSeenAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        lastPage: page || "other",
        pageViews: event === "page" ? 1 : 0,
        productViews: event === "page" && page === "product" ? 1 : 0,
        cartAdds: event === "cart" ? 1 : 0,
      });
      return;
    }

    const updates = { lastSeenAt: serverTimestamp() };
    if (event === "page") {
      updates.lastPage = page;
      updates.pageViews = snapshot.data().pageViews + 1;
      if (page === "product") updates.productViews = snapshot.data().productViews + 1;
    } else if (event === "cart") {
      updates.cartAdds = snapshot.data().cartAdds + 1;
    }
    transaction.update(sessionRef, updates);
  });
}

export function recordVisitorPage(pathname) {
  return updateVisitorActivity({ pathname, event: "page" });
}

export function recordVisitorCartAdd() {
  return updateVisitorActivity({ event: "cart" });
}

export function recordVisitorHeartbeat() {
  return updateVisitorActivity({ event: "heartbeat" });
}

export async function getVisitorAnalyticsId() {
  const visitorId = await getVisitorId();
  const sessionRef = doc(visitorDb, "visitorAnalytics", visitorId);
  await runTransaction(visitorDb, async (transaction) => {
    const snapshot = await transaction.get(sessionRef);
    if (snapshot.exists()) return;
    transaction.set(sessionRef, {
      sessionId: visitorId,
      firstSeenAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      lastPage: "checkout",
      pageViews: 0,
      productViews: 0,
      cartAdds: 0,
    });
  });
  return visitorId;
}

function getHistoryCutoff() {
  return Timestamp.fromDate(new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000));
}

function visitorQuery() {
  return query(
    collection(db, "visitorAnalytics"),
    where("lastSeenAt", ">=", getHistoryCutoff()),
    orderBy("lastSeenAt", "desc"),
  );
}

export function watchVisitorSessions(onSessions, onError) {
  requireFirebase();
  return onSnapshot(
    visitorQuery(),
    (snapshot) => onSessions(snapshot.docs.map((visitor) => ({
      id: visitor.id,
      ...visitor.data(),
    }))),
    onError,
  );
}

export { HISTORY_DAYS };
