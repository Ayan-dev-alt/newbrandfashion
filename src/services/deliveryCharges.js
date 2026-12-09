import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db, requireFirebase } from "../firebase";

const deliverySettingsRef = () => doc(db, "storeSettings", "delivery");

export function watchDeliveryCharge(onCharge, onError) {
  requireFirebase();
  return onSnapshot(deliverySettingsRef(), (snapshot) => {
    const amount = snapshot.exists() ? Number(snapshot.data().deliveryCharge) : 0;
    onCharge(Number.isSafeInteger(amount) && amount >= 0 ? amount : 0);
  }, onError);
}

export async function saveDeliveryCharge(value) {
  requireFirebase();
  const deliveryCharge = Number(value);
  if (!Number.isSafeInteger(deliveryCharge) || deliveryCharge < 0 || deliveryCharge > 100000) {
    throw new Error("Enter a whole-number delivery charge between Rs. 0 and Rs. 100,000.");
  }
  await setDoc(deliverySettingsRef(), {
    deliveryCharge,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
