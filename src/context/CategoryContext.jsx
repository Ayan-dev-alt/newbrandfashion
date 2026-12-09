import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { firebaseReady } from "../firebase";
import { watchCategories } from "../services/categories";

const CategoryContext = createContext(null);

export function CategoryProvider({ children }) {
  const [categoryItems, setCategoryItems] = useState([]);

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return watchCategories(setCategoryItems, (error) => console.error("Could not load categories:", error));
  }, []);

  const categories = useMemo(() => categoryItems.map((item) => item.name), [categoryItems]);
  return (
    <CategoryContext.Provider value={{ categories, categoryItems }}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories() {
  const context = useContext(CategoryContext);
  if (!context) throw new Error("useCategories must be used within CategoryProvider.");
  return context;
}
