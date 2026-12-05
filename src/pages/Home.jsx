import {
  ArrowRight,
  BadgeCheck,
  Headphones,
  Menu,
  Play,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { products, categories } from "../data/products";
import ProductCard from "../components/ProductCard";
import StoreSidebar from "../components/StoreSidebar";
import StoreMobileActions from "../components/StoreMobileActions";

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const heroSlides = [
    "/client-img/WhatsApp%20Image%202026-11-30%20at%2011.25.09%20PM.jpeg",
    "/client-img/client-img-2.jpeg",
    "/client-img/client-img-3.jpeg",
    "/client-img/client-img-4.jpeg",
    "/client-img/client-img-5.jpeg",
    "/client-img/client-img-6.jpeg",
  ];
  const [heroSlide, setHeroSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlide((current) => (current + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  return (
    <div className="home-layout">
      <StoreSidebar
        className={`home-sidebar${sidebarOpen ? " is-open" : ""}`}
        id="home-category-sidebar"
        onNavigate={() => setSidebarOpen(false)}
      />

      <main className="home-main">
        <div className="home-mobile-toolbar">
          <button
            type="button"
            className="home-menu-toggle"
            aria-controls="home-category-sidebar"
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? "Close categories menu" : "Open categories menu"}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={17} /> : <Menu size={17} />}
            {sidebarOpen ? "Close categories" : "Categories"}
          </button>
          <StoreMobileActions />
        </div>
        <section className="home-hero">
          <div className="hero-copy">
            <p className="hero-description">Premium Fashion &amp; Cosmetics<br />All in One Place</p>
            <Link className="gold-btn cta" to="/shop">
              Shop Now <ArrowRight size={15} />
            </Link>
          </div>
          <div className="hero-slides" aria-label="Featured images">
            <div
              className="hero-slides-track"
              style={{
                width: `${heroSlides.length * 100}%`,
                transform: `translateX(-${(heroSlide * 100) / heroSlides.length}%)`,
              }}
            >
              {heroSlides.map((slide) => (
                <img
                  key={slide}
                  className="hero-slide"
                  src={slide}
                  alt=""
                  style={{ flex: `0 0 ${100 / heroSlides.length}%` }}
                />
              ))}
            </div>
          </div>
          <div className="hero-slide-dots" role="group" aria-label="Choose featured image">
            {heroSlides.map((slide, index) => (
              <button
                key={slide}
                type="button"
                className={`hero-slide-dot${heroSlide === index ? " is-active" : ""}`}
                aria-label={`Show image ${index + 1}`}
                aria-pressed={heroSlide === index}
                onClick={() => setHeroSlide(index)}
              />
            ))}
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
            <img
              className="offer-fashion-image"
              src="https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=500"
              alt="Featured hoodie"
            />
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
