import { useParams, Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Truck } from 'lucide-react'
import { useProducts } from '../context/ProductContext'
import { useCart } from '../context/CartContext'
import AddToCartButton from '../components/AddToCartButton'
import { getDeliveryTimeLabel } from '../utils/orderDate'

export default function Product() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { products, loading, error } = useProducts()
  const { add } = useCart()
  const navigate = useNavigate()
  const product = products.find((item) => item.id === id)
  const [qty, setQty] = useState(1)
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [activeImage, setActiveImage] = useState('')
  const [activeTab, setActiveTab] = useState('Description')
  const requestedSize = searchParams.get('size') || ''
  const requestedColor = searchParams.get('color') || ''
  const colors = product?.colors || []
  const sizes = Array.isArray(product?.sizes) ? product.sizes : []

  useEffect(() => {
    setColor(colors.some((option) => option.name === requestedColor)
      ? requestedColor
      : colors[0]?.name || '')
    setSize(sizes.includes(requestedSize) ? requestedSize : sizes[0] || '')
  }, [product?.id, product?.colors, product?.sizes, requestedColor, requestedSize])

  const selectedColorForImage = product?.colors?.find((option) => option.name === color)
  const mainProductImage = selectedColorForImage?.image || product?.image || ''
  useEffect(() => {
    setActiveImage(mainProductImage)
  }, [mainProductImage])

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
  const galleryImages = [...new Set([productImage, ...(product.gallery || [])].filter(Boolean))].slice(0, 4)
  const shownImage = galleryImages.includes(activeImage) ? activeImage : productImage
  const shownImageIndex = galleryImages.indexOf(shownImage)
  const moveGallery = (direction) => {
    const nextIndex = (shownImageIndex + direction + galleryImages.length) % galleryImages.length
    setActiveImage(galleryImages[nextIndex])
  }
  const discountPercent = product.oldPrice > product.price
    ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
    : 0
  const sku = product.sku || `NBF-${product.id.slice(-6).toUpperCase()}`
  const isCustomSize = size.toLowerCase() === 'custom size'
  const customSizeMessage = `Assalam-o-Alaikum, I want a custom size for ${product.name} (SKU: ${sku}). Please guide me about measurements and ordering.`
  const customSizeWhatsAppUrl = `https://wa.me/${(import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '')}?text=${encodeURIComponent(customSizeMessage)}`

  return (
    <main className="section detail product-detail">
      <div className="product-gallery">
        <div className="product-gallery-thumbs" role="group" aria-label="Product photos">
          {galleryImages.map((image, index) => (
            <button type="button" key={image} className={shownImage === image ? 'active' : ''} onClick={() => setActiveImage(image)} aria-label={`Show product photo ${index + 1}`} aria-pressed={shownImage === image}>
              <img src={image} alt="" />
            </button>
          ))}
        </div>
        <div className="detail-image">
          {discountPercent > 0 && <span className="product-detail-sale">{discountPercent}% OFF</span>}
          <img src={shownImage} alt={`${product.name}${color ? ` in ${color}` : ''}`} />
          {galleryImages.length > 1 && (
            <>
              <button type="button" className="product-gallery-arrow product-gallery-arrow--left" onClick={() => moveGallery(-1)} aria-label="Previous product photo">
                <ChevronLeft size={21} aria-hidden="true" />
              </button>
              <button type="button" className="product-gallery-arrow product-gallery-arrow--right" onClick={() => moveGallery(1)} aria-label="Next product photo">
                <ChevronRight size={21} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
      <div className="detail-copy">
        <div className="breadcrumbs"><Link to="/">Home</Link> / <Link to="/shop">{product.category}</Link> / {product.name}</div>
        <h1>{product.name}</h1>
        <div className="rating"><span aria-label={`${product.rating} out of 5 stars`}>{'★'.repeat(Math.round(product.rating))}{'☆'.repeat(5 - Math.round(product.rating))}</span> <span>({Number(product.rating).toFixed(1)} rating)</span></div>
        <h2 className="price">Rs. {product.price.toLocaleString()} {product.oldPrice > 0 && <del>Rs. {product.oldPrice.toLocaleString()}</del>}</h2>
        <p>{product.description || "Designed for comfort, quality and everyday style. Carefully selected premium materials with a refined finish."}</p>
        <b className="stock-status">● In Stock</b>
        <p className="product-sku">SKU: {sku}</p>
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
        {sizes.length > 0 && <>
          <p className="option-label">Size</p>
          <div className="size-row">{sizes.map((item) => (
            <button type="button" className={size === item ? 'active' : ''} onClick={() => setSize(item)} key={item}>{item}</button>
          ))}</div>
        </>}
        {isCustomSize && <p className="custom-size-note">Message the seller to confirm custom measurements before ordering.</p>}
        <p className="option-label">Quantity</p>
        <div className="qty">
          <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>{qty}
          <button onClick={() => setQty(qty + 1)}>+</button>
        </div>
        <div className="purchase-actions">
          {isCustomSize ? (
            <a className="gold-btn custom-size-message" href={customSizeWhatsAppUrl} target="_blank" rel="noreferrer">Message for Custom Size</a>
          ) : (
            <>
              <button
                type="button"
                className="gold-btn"
                onClick={() => {
                  add(product, { size, color, quantity: qty })
                  navigate('/cart')
                }}
              >
                Buy Now
              </button>
              <AddToCartButton className="outline-btn" product={product} options={{ size, color, quantity: qty }}>Add to Cart</AddToCartButton>
            </>
          )}
        </div>
        <div className="detail-perks">
          <span><Truck size={14} aria-hidden="true" /> Delivery across Pakistan</span>
          <span><CalendarDays size={14} aria-hidden="true" /> {getDeliveryTimeLabel(product)}</span>
        </div>
      </div>
      <section className="product-info-tabs">
        <div className="tabs" role="tablist" aria-label="Product information">
          {['Description', 'Reviews', 'Shipping'].map((tab) => (
            <button type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'active' : ''} key={tab} onClick={() => setActiveTab(tab)}>{tab}</button>
          ))}
        </div>
        {activeTab === 'Description' && <p>{product.description || "Designed for comfort, quality and everyday style. Carefully selected premium materials with a refined finish."}</p>}
        {activeTab === 'Reviews' && <p>Customer rating: {Number(product.rating).toFixed(1)} out of 5.</p>}
        {activeTab === 'Shipping' && <p>Delivery across Pakistan. Estimated delivery: {getDeliveryTimeLabel(product)}.</p>}
      </section>
    </main>
  )
}
