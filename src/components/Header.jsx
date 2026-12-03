import { Link } from "react-router-dom";
import { Search, UserRound, Heart, ShoppingBag } from "lucide-react";
import { useCart } from "../context/CartContext";
import BrandLogo from "./BrandLogo";

export default function Header() {
  const { count } = useCart();

  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="New Brand Fashion home">
        <BrandLogo className="header-brand-logo" />
      </Link>
      <label className="search">
        <input aria-label="Search products" placeholder="Search for products..." />
        <button type="button" aria-label="Search">
          <Search size={16} />
        </button>
      </label>
      <div className="head-actions">
        <Link to="/login" aria-label="Account" title="Account">
          <UserRound />
          <span>Account</span>
        </Link>
        <Link to="/wishlist" aria-label="Wishlist" title="Wishlist">
          <Heart />
        </Link>
        <Link to="/cart" className="cart-icon" aria-label={`Cart, ${count} items`} title="Cart">
          <ShoppingBag />
          <b>{count}</b>
        </Link>
      </div>
    </header>
  );
}
