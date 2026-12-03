import {
  ArrowRight,
  BadgeCheck,
  Headphones,
  Play,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { products, categories } from "../data/products";
import ProductCard from "../components/ProductCard";
import BrandLogo from "../components/BrandLogo";
import StoreSidebar from "../components/StoreSidebar";

export default function Home() {
  return (
    <div className="home-layout">
      <StoreSidebar className="home-sidebar" />

      <main className="home-main">
        <section className="home-hero">
          <div className="hero-copy">
            <BrandLogo className="hero-brand-logo" />
            <p className="hero-description">Premium Fashion &amp; Cosmetics<br />All in One Place</p>
            <Link className="gold-btn cta" to="/shop">
              Shop Now <ArrowRight size={15} />
            </Link>
          </div>
          <div className="hero-models" aria-hidden="true">
            <div className="hero-model hero-model-man" />
            <div className="hero-model hero-model-woman" />
          </div>
        </section>

        <div className="benefits">
          <div>
            <BadgeCheck /> Premium Quality<small>Guaranteed</small>
          </div>
          <div>
            <ShieldCheck /> Secure Payments<small>100% Secure</small>
          </div>
          <div>
            <Truck /> Fast Delivery<small>Across Pakistan</small>
          </div>
          <div>
            <Headphones /> 24/7 Support<small>Always here</small>
          </div>
        </div>

        <section id="categories" className="section home-categories">
          <div className="section-head">
            <div>
              <h2>Our Categories</h2>
            </div>
            <Link to="/shop">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="category-grid">
            {categories.slice(0, 5).map((category, index) => (
              <Link to="/shop" className="category-tile" key={category}>
                <div className={`cat-photo cat-${index}`} aria-hidden="true" />
                <b>{category}</b>
                <small>Shop Now <ArrowRight size={11} /></small>
              </Link>
            ))}
          </div>
        </section>

        <section id="offers" className="home-promos">
          <div className="offer-banner">
            <div className="offer-gift" aria-hidden="true">🎁</div>
            <div className="offer-copy">
              <h2>Special Offer<br />Up to 50% OFF</h2>
              <Link className="gold-btn" to="/shop">
                Grab the Deal <ArrowRight size={13} />
              </Link>
            </div>
          </div>
          <Link className="howto-card" to="/shop">
            <div className="howto-model" aria-hidden="true" />
            <div className="howto-copy">
              <h2>How to Order?</h2>
              <span>Explore the collection</span>
              <span className="play-button"><Play size={14} fill="currentColor" /></span>
            </div>
          </Link>
        </section>

        <section className="section home-products">
          <div className="section-head">
            <div>
              <h2>Featured Products</h2>
            </div>
            <Link to="/shop">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
