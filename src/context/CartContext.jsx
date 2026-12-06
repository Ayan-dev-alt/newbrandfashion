import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { recordVisitorCartAdd } from "../services/visitorAnalytics";

const CartContext = createContext(null);

function readStoredItems(key) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter((item) => (
      item
      && typeof item.id === "string"
      && (key !== "nbf-cart"
        || (Number.isFinite(item.price) && Number.isInteger(item.qty) && item.qty > 0))
    ));
  } catch (error) {
    console.error(`Could not restore ${key} from local storage.`, error);
    return [];
  }
}

function writeStoredItems(key, items) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch (error) {
    console.error(`Could not save ${key} to local storage.`, error);
  }
}

function cartLineId(item) {
  return `${item.id}:${item.size || ""}:${item.color || ""}`;
}

export function createCartItem(product, options = {}) {
  const size = options.size ?? product.size ?? product.sizes?.[0] ?? "M";
  const color = options.color ?? product.color ?? product.colors?.[0]?.name ?? "";
  const quantity = options.quantity ?? 1;
  const colorImage = product.colors?.find((option) => option.name === color)?.image;
  return {
    ...product,
    image: colorImage || product.image,
    size,
    color,
    qty: Math.min(99, quantity),
  };
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => readStoredItems("nbf-cart"));
  const [wishlist, setWishlist] = useState(() => readStoredItems("nbf-wishlist"));

  useEffect(() => {
    writeStoredItems("nbf-cart", items);
  }, [items]);

  useEffect(() => {
    writeStoredItems("nbf-wishlist", wishlist);
  }, [wishlist]);

  const add = (product, options = {}) => {
    recordVisitorCartAdd().catch((error) => {
      console.error("Could not record anonymous cart activity.", error);
    });
    const cartItem = createCartItem(product, options);
    const { size, color, qty: quantity, image } = cartItem;

    setItems((current) => {
      const existing = current.find((item) => (
        item.id === product.id
        && (item.size || "") === size
        && (item.color || "") === color
      ));
      if (existing) {
        return current.map((item) => (
          item.id === product.id && (item.size || "") === size && (item.color || "") === color
            ? { ...item, image, qty: Math.min(99, item.qty + quantity) }
            : item
        ));
      }
      return [...current, cartItem];
    });
  };

  const remove = (lineId) => setItems((current) => current.filter((item) => cartLineId(item) !== lineId));
  const change = (lineId, qty) => setItems((current) => current.map((item) => (
    cartLineId(item) === lineId ? { ...item, qty: Math.max(1, Math.min(99, qty)) } : item
  )));
  const clear = () => setItems([]);
  const toggleWishlist = (product) => setWishlist((current) => (
    current.some((item) => item.id === product.id)
      ? current.filter((item) => item.id !== product.id)
      : [...current, product]
  ));
  const isWishlisted = (productId) => wishlist.some((item) => item.id === productId);

  const value = useMemo(() => ({
    items,
    wishlist,
    add,
    remove,
    change,
    clear,
    toggleWishlist,
    isWishlisted,
    count: items.reduce((sum, item) => sum + item.qty, 0),
    total: items.reduce((sum, item) => sum + item.price * item.qty, 0),
  }), [items, wishlist]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider.");
  return context;
};
