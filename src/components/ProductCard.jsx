import { Heart, ShoppingCart, Star } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { createCartItem, useCart } from '../context/CartContext'
import { getDeliveryTimeLabel } from '../utils/orderDate'
import AddToCartButton from './AddToCartButton'
export default function ProductCard({ product }) {
  const { toggleWishlist, isWishlisted } = useCart()
  const navigate = useNavigate()
  const wished = isWishlisted(product.id)

  return (
    <article className="product-card">
      <Link to={`/product/${product.id}`}>
        <div className="product-image">
          <img src={product.image} alt={product.name} />
          {product.tag && <span className="sale-tag">{product.tag}</span>}
        </div>
      </Link>
      <div className="product-info">
        <Link className="product-title" to={`/product/${product.id}`}>{product.name}</Link>
        <div className="rating"><Star size={13} fill="currentColor" /> {product.rating}</div>
        <div className="price">Rs. {Number(product.price).toLocaleString()} {product.oldPrice > 0 && <del>Rs. {Number(product.oldPrice).toLocaleString()}</del>}</div>
        <small className="product-card-delivery">
          {getDeliveryTimeLabel(product)}
        </small>
        <div className="product-buttons">
          <AddToCartButton product={product}><ShoppingCart size={14} /> Add to Cart</AddToCartButton>
          <button
            className="gold-btn"
            onClick={() => navigate("/checkout", {
              state: { checkoutItems: [createCartItem(product)] },
            })}
          >
            Buy Now
          </button>
        </div>
      </div>
      <button
        className={`wish${wished ? " is-wishlisted" : ""}`}
        aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={wished}
        onClick={() => toggleWishlist(product)}
      >
        <Heart size={17} fill={wished ? "currentColor" : "none"} />
      </button>
    </article>
  )
}