import {
  ChevronRight,
  CircleHelp,
  FlaskConical,
  Gem,
  Heart,
  Menu,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useCategories } from "../context/CategoryContext";

const categoryIcons = [
  UserRound,
  UserRound,
  Sparkles,
  FlaskConical,
  Gem,
  Heart,
  ShoppingBag,
  ShoppingBag,
];

export default function StoreSidebar({ className = "", id, onNavigate }) {
  const { categories } = useCategories();
  return (
    <aside id={id} className={`store-sidebar ${className}`.trim()} aria-label="Shop categories">
      <Link className="all-categories" to="/shop" onClick={onNavigate}>
        <Menu size={16} />
        All Categories
        <ChevronRight size={15} />
      </Link>
      <nav className="sidebar-category-list">
        {categories.map((category, index) => {
          const Icon = categoryIcons[index] || ShoppingBag;
          return (
            <Link to={`/shop?category=${encodeURIComponent(category)}`} key={category} onClick={onNavigate}>
              <Icon size={15} />
              {category}
            </Link>
          );
        })}
        <Link to="/shop" onClick={onNavigate}>
          <CircleHelp size={15} />
          More Categories
        </Link>
      </nav>
      <div className="sidebar-shipping">
        <Truck size={23} />
        <div>
          <b>Free Shipping</b>
          <small>On orders above Rs. 3,999</small>
        </div>
      </div>
    </aside>
  );
}
