import { Link } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useConfirmation } from "../context/ConfirmationContext";
import { useProducts } from "../context/ProductContext";
import { useCategories } from "../context/CategoryContext";
import { useDeliveryCharge } from "../context/DeliveryChargeContext";
import { getDeliveryTimeLabel } from "../utils/orderDate";
import { getProductVariantUrl } from "../utils/productVariantUrl";

export default function Cart() {
  const { items, remove, change, total } = useCart();
  const { products } = useProducts();
  const { categories } = useCategories();
  const { deliveryCharge, loading: deliveryChargeLoading } = useDeliveryCharge();
  const confirm = useConfirmation();
  const totalWithShipping = total + deliveryCharge;

  const confirmRemove = async (product, lineId) => {
    const shouldRemove = await confirm({
      title: "Remove from cart?",
      message: `Are you sure you want to remove "${product.name}" from your cart?`,
      confirmLabel: "Remove",
    });
    if (shouldRemove) remove(lineId);
  };

  return (
    <main className="section cart-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Cart</b></div>
      <div className="page-heading-row cart-heading">
        <h1 className="page-title">Your Cart</h1>
        <Link className="outline-btn continue-shopping" to="/shop">
          <span>Continue Shopping</span><ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {!items.length ? (
        <div className="empty cart-empty">
          <p>Your cart is empty.</p>
          <Link className="gold-btn" to="/shop">Continue shopping</Link>
        </div>
      ) : (
        <div className="cart-content">
          <div className="cart-list">
            <div className="cart-table-head">
              <span>Product</span><span>Price</span><span>Quantity</span><span>Total</span><span />
            </div>
            {items.map((product) => {
              const lineId = `${product.id}:${product.size || ""}:${product.color || ""}`;
              const deliveryProduct = products.find((item) => item.id === product.id) || product;
              const productUrl = getProductVariantUrl({
                productId: product.id,
                size: product.size,
                color: product.color,
              });
              return <div className="cart-row" key={lineId}>
                <div className="cart-name">
                  <Link to={productUrl} aria-label={`View ${product.name}`}>
                    <img src={product.image} alt={product.name} />
                  </Link>
                  <div>
                    <b><Link className="cart-product-link" to={productUrl}>{product.name}</Link></b>
                    <small>{[categories.includes(product.category) ? product.category : "", product.size && `Size ${product.size}`, product.color].filter(Boolean).join(" · ")}</small>
                    <small className="cart-delivery-date">
                      {getDeliveryTimeLabel(deliveryProduct)}
                    </small>
                  </div>
                </div>
                <span className="cart-price">Rs. {product.price.toLocaleString()}</span>
                <div className="qty">
                  <button onClick={() => change(lineId, product.qty - 1)} aria-label="Decrease quantity">−</button>
                  {product.qty}
                  <button onClick={() => change(lineId, product.qty + 1)} aria-label="Increase quantity">+</button>
                </div>
                <b className="cart-line-total">Rs. {(product.price * product.qty).toLocaleString()}</b>
                <button type="button" className="icon-btn" onClick={() => confirmRemove(product, lineId)} aria-label={`Remove ${product.name}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            })}
          </div>
          <aside className="cart-total">
            <h2>Order Summary</h2>
            <p>Subtotal <b>Rs. {total.toLocaleString()}</b></p>
            <p>Shipping <b>{deliveryChargeLoading ? "Loading…" : `Rs. ${deliveryCharge.toLocaleString()}`}</b></p>
            <h3>Total <b>{deliveryChargeLoading ? "Loading…" : `Rs. ${totalWithShipping.toLocaleString()}`}</b></h3>
            <Link className="gold-btn wide" to="/checkout">Proceed to Checkout</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
