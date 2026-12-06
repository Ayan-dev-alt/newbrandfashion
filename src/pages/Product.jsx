import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Banknote, CalendarDays, Truck } from 'lucide-react'
import { useProducts } from '../context/ProductContext'
import { createCartItem } from '../context/CartContext'
import AddToCartButton from '../components/AddToCartButton'
import { getDeliveryTimeLabel } from '../utils/orderDate'

const DEFAULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL']

export default function Product() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { products, loading, error } = useProducts()
  const navigate = useNavigate()
  const product = products.find((item) => item.id === id)
  const [qty, setQty] = useState(1)
  const [size, setSize] = useState('M')
  const [color, setColor] = useState('')
  const requestedSize = searchParams.get('size') || ''
  const requestedColor = searchParams.get('color') || ''
  const colors = product?.colors || []
  const sizes = product?.sizes?.length ? product.sizes : DEFAULT_SIZES

  useEffect(() => {
    setColor(colors.some((option) => option.name === requestedColor)
      ? requestedColor
      : colors[0]?.name || '')
    setSize(sizes.includes(requestedSize) ? requestedSize : sizes[0] || '')
  }, [product?.id, product?.colors, product?.sizes, requestedColor, requestedSize])

  if (loading) return <main className="section"><p>Loading product…</p></main>
  if (!product) {
    return <main className="section">
      <h1 className="page-title">Product not found</h1>
      {error && <p className="firebase-error" role="alert">{error}</p>}
      <Link className="gold-btn" to="/shop">Back to Shop</Link>
    </main>
  }

  const selectedColor = colors.find((option) => option.name === color)
  const productImage = selectedColor?.image || product.image

  return (
    <main className="section detail product-detail">
      <div className="detail-image"><img src={productImage} alt={`${product.name}${color ? ` in ${color}` : ''}`} /></div>
      <div className="detail-copy">
        <div className="breadcrumbs"><Link to="/">Home</Link> / <Link to="/shop">Shop</Link> / {product.name}</div>
        <h1>{product.name}</h1>
        <div className="rating">★★★★★ <span>({product.rating} customer rating)</span></div>
        <h2 className="price">Rs. {product.price.toLocaleString()} {product.oldPrice > 0 && <del>Rs. {product.oldPrice.toLocaleString()}</del>}</h2>
        <p>{product.description || "Designed for comfort, quality and everyday style. Carefully selected premium materials with a refined finish."}</p>
        <b className="stock-status">● Available</b>
        <div className="product-delivery-date">
          <CalendarDays size={16} aria-hidden="true" />
          <span>
            <b>Delivery estimate</b>
            <small>{getDeliveryTimeLabel(product)}</small>
          </span>
        </div>
        {colors.length > 0 && (
          <>
            <p className="option-label">Color <span className="selected-color">{color}</span></p>
            <div className="color-options" role="group" aria-label="Choose a color">
              {colors.map((option) => (
                <button
                  type="button"
                  className="color-option"
                  key={option.name}
                  aria-label={option.name}
                  aria-pressed={color === option.name}
                  onClick={() => setColor(option.name)}
                >
                  <span className="color-swatch" style={{ backgroundColor: option.hex }} />
                  {option.name}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="option-label">Size</p>
        <div className="size-row">{sizes.map((item) => (
          <button className={size === item ? 'active' : ''} onClick={() => setSize(item)} key={item}>{item}</button>
        ))}</div>
        <p className="option-label">Quantity</p>
        <div className="qty">
          <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>{qty}
          <button onClick={() => setQty(qty + 1)}>+</button>
        </div>
        <div className="purchase-actions">
          <button
            type="button"
            className="gold-btn"
            onClick={() => navigate('/checkout', {
              state: { checkoutItems: [createCartItem(product, { size, color, quantity: qty })] },
            })}
          >
            Buy Now
          </button>
          <AddToCartButton className="outline-btn" product={product} options={{ size, color, quantity: qty }}>Add to Cart</AddToCartButton>
        </div>
        <div className="detail-perks">
          <span><Truck size={14} aria-hidden="true" /> Delivery across Pakistan</span>
          <span><Banknote size={14} aria-hidden="true" /> Cash on Delivery</span>
        </div>
      </div>
    </main>
  )
}