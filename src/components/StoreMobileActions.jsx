import { Heart, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function StoreMobileActions() {
  const { count } = useCart();

  return (
    <div className="store-mobile-actions">
      <Link className="store-mobile-action" to="/wishlist" aria-label="Wishlist" title="Wishlist">
        <Heart size={16} />
      </Link>
      <Link
        className="store-mobile-action store-mobile-cart"
        to="/cart"
        aria-label={`Cart, ${count} items`}
        title="Cart"
      >
        <ShoppingCart size={16} />
        <b>{count}</b>
      </Link>
    </div>
  );
}
