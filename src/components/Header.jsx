import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { UserRound, Heart, ShoppingCart, ArrowLeft } from "lucide-react";
import { useCart } from "../context/CartContext";
import BrandLogo from "./BrandLogo";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, firebaseReady } from "../firebase";

export default function Header({ moveStoreActions = false }) {
  const { count } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(() => auth?.currentUser || null);

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return onAuthStateChanged(auth, setUser);
  }, []);

  return (
    <header className="topbar">
      <div className="header-brand-area">
        <button
          type="button"
          className="header-back"
          onClick={() => navigate(window.history.state?.idx > 0 ? -1 : "/")}
          aria-label="Go back"
          title="Go back"
        >
          <ArrowLeft />
        </button>
        <Link className="brand" to="/" aria-label="New Brand Fashion home">
          <BrandLogo className="header-brand-logo" />
        </Link>
      </div>
      <nav className="header-nav" aria-label="Main navigation">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/shop">Shop</NavLink>
        <NavLink to="/track-order">
          <span className="header-link-full">Track Order</span>
          <span className="header-link-compact">Track</span>
        </NavLink>
        <a href="https://wa.me/923010228213" target="_blank" rel="noreferrer">Contact Us</a>
      </nav>
      <div className={`head-actions${moveStoreActions ? " head-actions--store-moved" : ""}`}>
        <Link
          to={user ? "/account" : "/login"}
          state={!user ? { returnTo: `${location.pathname}${location.search}${location.hash}` } : undefined}
          className="account-link"
          aria-label={user ? `Account: ${user.displayName || user.email}` : "Account"}
          title={user ? user.displayName || user.email : "Account"}
        >
          <UserRound />
          <span>{user?.displayName || user?.email?.split("@")[0] || "Account"}</span>
        </Link>
        <Link to="/wishlist" aria-label="Wishlist" title="Wishlist">
          <Heart />
        </Link>
        <Link to="/cart" className="cart-icon" aria-label={`Cart, ${count} items`} title="Cart">
          <ShoppingCart />
          <b>{count}</b>
        </Link>
      </div>
    </header>
  );
}
