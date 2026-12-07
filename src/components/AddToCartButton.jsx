import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function AddToCartButton({ product, options, className = "", children }) {
  const { add } = useCart();
  const navigate = useNavigate();
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    if (!promptOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPromptOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [promptOpen]);

  const addToCart = () => {
    add(product, options);
    setPromptOpen(true);
  };

  return (
    <>
      <button type="button" className={className} onClick={addToCart}>
        {children}
      </button>
      {promptOpen && (
        <div
          className="cart-prompt-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPromptOpen(false);
          }}
        >
          <section
            className="cart-prompt"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-prompt-title"
            aria-describedby="cart-prompt-description"
          >
            <h2 id="cart-prompt-title">Added to cart</h2>
            <p id="cart-prompt-description">
              {product.name} is in your cart. Would you like to view your cart or keep shopping?
            </p>
            <div className="cart-prompt-actions">
              <button
                type="button"
                className="gold-btn"
                onClick={() => {
                  setPromptOpen(false);
                  navigate("/cart");
                }}
              >
                Go to Cart
              </button>
              <button
                type="button"
                className="outline-btn"
                autoFocus
                onClick={() => setPromptOpen(false)}
              >
                Keep shopping
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
