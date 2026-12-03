import { Link } from "react-router-dom";
import { Facebook, Instagram, Mail, Music2, Youtube } from "lucide-react";
import BrandLogo from "./BrandLogo";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-brand">
        <Link className="brand" to="/" aria-label="New Brand Fashion home">
          <BrandLogo className="footer-brand-logo" />
        </Link>
        <p>Your one-stop shop for fashion and beauty, designed for everyday confidence.</p>
        <div className="social-links" aria-label="Social media">
          <span aria-label="Facebook"><Facebook size={15} /></span>
          <span aria-label="Instagram"><Instagram size={15} /></span>
          <span aria-label="YouTube"><Youtube size={15} /></span>
          <span aria-label="TikTok"><Music2 size={15} /></span>
          <span aria-label="Email"><Mail size={15} /></span>
        </div>
      </div>
      <div>
        <b>Quick Links</b>
        <Link to="/">Home</Link>
        <Link to="/shop">Shop</Link>
        <Link to="/#categories">About</Link>
        <Link to="/#offers">Contact</Link>
        <Link to="/shop">FAQs</Link>
      </div>
      <div>
        <b>Customer Care</b>
        <Link to="/track-order">Track Order</Link>
        <span>Return Policy</span>
        <span>Shipping Info</span>
        <span>Privacy Policy</span>
        <span>Terms &amp; Conditions</span>
      </div>
      <div className="newsletter">
        <b>Subscribe to Newsletter</b>
        <p>Get exclusive offers and updates.</p>
        <label>
          <input type="email" placeholder="Enter your email" aria-label="Email address" />
          <span aria-hidden="true">›</span>
        </label>
      </div>
      <small className="copyright">
        © 2026 New Brand Fashion. All Rights Reserved. Made with ♥ in Pakistan
      </small>
    </footer>
  );
}
