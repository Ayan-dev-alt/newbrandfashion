import {
  ArrowRight,
  BadgeCheck,
  Diamond,
  Headphones,
  Menu,
  ShieldCheck,
  Shirt,
  Truck,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import ProductCard from "../components/ProductCard";
import StoreSidebar from "../components/StoreSidebar";
import StoreMobileActions from "../components/StoreMobileActions";
import { useProducts } from "../context/ProductContext";

const homeCategories = [
  { name: "Men's Fashion", categories: ["Men's Fashion"], image: "/categoriesimg/category-4.jpeg" },
  { name: "Women's Fashion", categories: ["Women's Fashion"], image: "/categoriesimg/category-3.jpeg" },
  { name: "Cosmetics", categories: ["Cosmetics"], image: "/categoriesimg/category-5.jpeg" },
  { name: "Skincare & Fragrances", categories: ["Skincare", "Fragrances"], image: "/categoriesimg/category-2.jpeg" },
  { name: "Baby Fashion", categories: ["Baby Fashion"], image: "/categoriesimg/category-1.jpeg" },
];

export default function Home() {
  const { products, loading, error } = useProducts();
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
          <div className="hero-slides" aria-label="Featured images">
            <div
              className="hero-slides-track"
              style={{
                width: `${heroSlides.length * 100}%`,
                transform: `translateX(-${(heroSlide * 100) / heroSlides.length}%)`,
              }}
            >
              {heroSlides.map((slide) => (
                <div className="hero-slide-panel" key={slide} style={{ flex: `0 0 ${100 / heroSlides.length}%` }}>
                  <img className="hero-slide" src={slide} alt="" />
                </div>
              ))}
            </div>
          </div>
          <div className="hero-copy">
            <div className="hero-wordmark" aria-label="New Brand Fashion">
              <span>New Brand</span>
              <strong>Fashion</strong>
            </div>
            <p className="hero-description">Style Your Way, Live in Fashion</p>
            <div className="hero-highlights" aria-label="Store benefits">
              <div><Diamond /><span>Premium<br />Quality</span></div>
              <div><Shirt /><span>Trendy<br />Collection</span></div>
              <div><Truck /><span>Fast<br />Delivery</span></div>
              <div><Headphones /><span>24/7<br />Support</span></div>
            </div>
            <Link className="gold-btn cta" to="/shop">
              Shop Now <ArrowRight size={15} />
            </Link>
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
            {homeCategories.map((category, index) => (
              <Link to={`/shop?category=${encodeURIComponent(category.categories.join(","))}`} className="category-tile" key={category.name}>
                <div className={`cat-photo cat-${index}`} style={{ backgroundImage: `url("${category.image}")` }} aria-hidden="true" />
                <b>{category.name}</b>
              </Link>
            ))}
          </div>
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
          {error && <p className="firebase-error" role="alert">Live product catalog could not be loaded: {error}</p>}
          {loading ? <p>Loading products…</p> : !products.length ? (
            <p>No products available right now.</p>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
