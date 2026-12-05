import { Link } from "react-router-dom";
import { useState } from "react";
import { ChevronDown, Facebook, Heart, Instagram, Mail, Music2, Youtube } from "lucide-react";
import BrandLogo from "./BrandLogo";

export default function Footer() {
  const [openSection, setOpenSection] = useState(null);
  const [newsletterMessage, setNewsletterMessage] = useState("");

  const toggleSection = (section) => {
    setOpenSection((current) => current === section ? null : section);
  };

  const submitNewsletter = (event) => {
    event.preventDefault();
    setNewsletterMessage("Newsletter sign-up is not connected yet.");
  };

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
      <div className={`footer-accordion${openSection === "quick-links" ? " is-open" : ""}`}>
        <button
          type="button"
          className="footer-accordion-trigger"
          aria-expanded={openSection === "quick-links"}
          aria-controls="footer-quick-links"
          onClick={() => toggleSection("quick-links")}
        >
          Quick Links <ChevronDown size={16} />
        </button>
        <b className="footer-section-heading">Quick Links</b>
        <div className="footer-accordion-panel" id="footer-quick-links">
          <Link to="/">Home</Link>
          <Link to="/shop">Shop</Link>
          <Link to="/#categories">About</Link>
          <Link to="/#offers">Contact</Link>
          <Link to="/shop">FAQs</Link>
        </div>
      </div>
      <div className={`footer-accordion${openSection === "customer-care" ? " is-open" : ""}`}>
        <button
          type="button"
          className="footer-accordion-trigger"
          aria-expanded={openSection === "customer-care"}
          aria-controls="footer-customer-care"
          onClick={() => toggleSection("customer-care")}
        >
          Customer Care <ChevronDown size={16} />
        </button>
        <b className="footer-section-heading">Customer Care</b>
        <div className="footer-accordion-panel" id="footer-customer-care">
          <Link to="/track-order">Track Order</Link>
          <span>Return Policy</span>
          <span>Shipping Info</span>
          <span>Privacy Policy</span>
          <span>Terms &amp; Conditions</span>
        </div>
      </div>
      <div className={`footer-accordion newsletter${openSection === "newsletter" ? " is-open" : ""}`}>
        <button
          type="button"
          className="footer-accordion-trigger"
          aria-expanded={openSection === "newsletter"}
          aria-controls="footer-newsletter"
          onClick={() => toggleSection("newsletter")}
        >
          Subscribe to Newsletter <ChevronDown size={16} />
        </button>
        <b className="footer-section-heading">Subscribe to Newsletter</b>
        <div className="footer-accordion-panel" id="footer-newsletter">
          <p>Get exclusive offers and updates.</p>
          <form className="newsletter-signup" onSubmit={submitNewsletter}>
            <input type="email" placeholder="Enter your email" aria-label="Email address" />
            <button type="submit" aria-label="Submit newsletter sign-up">›</button>
          </form>
          {newsletterMessage && <small className="newsletter-message" role="status">{newsletterMessage}</small>}
        </div>
      </div>
      <small className="copyright">
        © 2026 New Brand Fashion. All Rights Reserved. Made with <Heart className="footer-heart" size={11} fill="currentColor" aria-hidden="true" /> in Pakistan
      </small>
    </footer>
  );
}
