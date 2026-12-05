import { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db, firebaseReady } from "../firebase";
import { products as demoProducts } from "../data/products";

const ProductContext = createContext(null);

function getDemoProducts() {
  const deliveryDate = new Date();
  deliveryDate.setDate(deliveryDate.getDate() + 7);
  const dateValue = `${deliveryDate.getFullYear()}-${String(deliveryDate.getMonth() + 1).padStart(2, "0")}-${String(deliveryDate.getDate()).padStart(2, "0")}`;
  return demoProducts.map((product) => ({ ...product, deliveryDate: dateValue }));
}

export function ProductProvider({ children }) {
  const [products, setProducts] = useState(getDemoProducts);
  const [loading, setLoading] = useState(firebaseReady);
  const [error, setError] = useState("");
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(true);

  useEffect(() => {
    if (!firebaseReady) return undefined;

    return onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        setUsingDemoCatalog(snapshot.empty);
        setProducts(snapshot.empty
          ? getDemoProducts()
          : snapshot.docs
            .map((productDocument) => ({ id: productDocument.id, ...productDocument.data() }))
            .filter((product) => product.active === true));
        setError("");
        setLoading(false);
      },
      (loadError) => {
        setError(loadError.message);
        setUsingDemoCatalog(true);
        setLoading(false);
      },
    );
  }, []);

  return (
    <ProductContext.Provider value={{ products, loading, error, usingDemoCatalog }}>
      {children}
    </ProductContext.Provider>
  );
}

export function useProducts() {
  const context = useContext(ProductContext);
  if (!context) throw new Error("useProducts must be used within ProductProvider.");
  return context;
}
