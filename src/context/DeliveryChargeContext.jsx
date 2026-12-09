import { createContext, useContext, useEffect, useState } from "react";
import { firebaseReady } from "../firebase";
import { watchDeliveryCharge } from "../services/deliveryCharges";

const DeliveryChargeContext = createContext(0);

export function DeliveryChargeProvider({ children }) {
  const [chargeState, setChargeState] = useState({ deliveryCharge: 0, loading: firebaseReady });

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return watchDeliveryCharge(
      (deliveryCharge) => setChargeState({ deliveryCharge, loading: false }),
      (error) => {
        console.error("Could not load delivery charges:", error);
        setChargeState({ deliveryCharge: 0, loading: false });
      },
    );
  }, []);

  return (
    <DeliveryChargeContext.Provider value={chargeState}>
      {children}
    </DeliveryChargeContext.Provider>
  );
}

export function useDeliveryCharge() {
  return useContext(DeliveryChargeContext);
}
