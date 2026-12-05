import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useProducts } from "../context/ProductContext";
import { getCurrentUser } from "../services/auth";
import { createOrder } from "../services/orders";
import OrderDateBadge from "../components/OrderDateBadge";
import { formatOrderDate } from "../utils/orderDate";
import { getProductVariantUrl } from "../utils/productVariantUrl";

const initialForm = {
  name: "",
  phone: "",
  email: "",
  city: "",
  area: "",
  address: "",
  landmark: "",
};

export default function Checkout() {
  const { items, total, clear } = useCart();
  const { products } = useProducts();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({
    ...initialForm,
    ...location.state?.checkoutForm,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!items.length) return;

    setSubmitting(true);
    setError("");

    const placedItems = items.map((item) => ({
      ...item,
      deliveryDate: products.find((product) => product.id === item.id)?.deliveryDate || item.deliveryDate || "",
    }));
    const placedTotal = total;
    const customer = {
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      city: form.city.trim(),
      area: form.area.trim(),
      address: form.address.trim(),
      landmark: form.landmark.trim(),
    };

    try {
      const user = await getCurrentUser();
      if (!user || user.isAnonymous) {
        navigate("/login", {
          state: { returnTo: "/checkout", checkoutForm: form },
        });
        return;
      }

      const savedOrder = await createOrder({
        customer,
        items: placedItems,
        total: placedTotal,
      });
      const placedAt = new Date();
      const number = import.meta.env.VITE_WHATSAPP_NUMBER || "923010228213";
      const siteUrl = window.location.origin;
      const address = [
        customer.address,
        customer.area,
        customer.city,
        customer.landmark && `Landmark: ${customer.landmark}`,
      ].filter(Boolean).join(", ");
      const itemDetails = placedItems.map((item, index) => {
        const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
        const productUrl = getProductVariantUrl(item);
        return [
          `${index + 1}. ${item.name}${item.size ? ` | Size: ${item.size}` : ""}${item.color ? ` | Color: ${item.color}` : ""}`,
          `   Quantity: ${item.qty} | Unit price: Rs. ${Number(item.price || 0).toLocaleString()} | Line total: Rs. ${lineTotal.toLocaleString()}`,
          item.deliveryDate && `   Delivery date: ${formatOrderDate(item.deliveryDate)}`,
          productUrl && `   Product: ${siteUrl}${productUrl}`,
        ].filter(Boolean).join("\n");
      }).join("\n");
      const message = [
        "New Brand Fashion order",
        `Order ID: ${savedOrder.orderId}`,
        `Order date: ${formatOrderDate(placedAt)}`,
        savedOrder.deliveryDate && `Delivery date: ${formatOrderDate(savedOrder.deliveryDate)}`,
        `Customer: ${customer.name}`,
        `Phone: ${customer.phone}`,
        customer.email && `Email: ${customer.email}`,
        `Address: ${address}`,
        "Payment: Cash on Delivery",
        `Total: Rs. ${placedTotal.toLocaleString()}`,
        "Order items:",
        itemDetails,
        `Admin Dashboard: ${siteUrl}/admin`,
        `This order in Admin (photos + full details): ${siteUrl}/admin/orders/${savedOrder.documentId}`,
        `Customer order details: ${siteUrl}/track-order/${savedOrder.documentId}`,
      ].filter(Boolean).join("\n");

      setOrder({
        ...savedOrder,
        placedAt,
        customer,
        items: placedItems,
        total: placedTotal,
        whatsappUrl: `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
      });
      clear();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (order) {
    return (
      <main className="section checkout-page">
        <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Order placed</b></div>
        <section className="order-success">
          <CheckCircle2 className="order-success-icon" size={54} />
          <h1>Order Placed Successfully!</h1>
          <p>Your order has been saved. Send the details to WhatsApp to confirm with our team.</p>
          <div className="order-success-order-meta">
            <div className="order-success-id">
              <span>Order ID</span>
              <strong>{order.orderId}</strong>
            </div>
            <div className="order-success-date-stack">
              <OrderDateBadge date={order.placedAt} className="order-date-highlight--compact" />
              <OrderDateBadge
                date={order.deliveryDate}
                label="DELIVERY DATE"
                fallback="Not set"
                className="order-date-highlight--compact"
              />
            </div>
          </div>
          <p className="order-success-total">Order total <b>Rs. {order.total.toLocaleString()}</b></p>
          <div className="order-success-items">
            {order.items.map((item, index) => (
              <div className="order-success-item" key={`${item.id}-${index}`}>
                <img src={item.image} alt={item.name} />
                <span>
                  <strong>{item.name}</strong>
                  <small>{[item.size && `Size ${item.size}`, item.color, `Qty ${item.qty}`, item.deliveryDate && `Delivery ${formatOrderDate(item.deliveryDate)}`].filter(Boolean).join(" · ")}</small>
                </span>
                <b>Rs. {(Number(item.price || 0) * Number(item.qty || 0)).toLocaleString()}</b>
              </div>
            ))}
          </div>
          <div className="order-success-actions">
            <a className="gold-btn" href={order.whatsappUrl} target="_blank" rel="noreferrer">
              Go to WhatsApp
            </a>
            <Link className="outline-btn" to={`/track-order/${order.documentId}`}>
              View Order Details
            </Link>
          </div>
          <Link className="track-link" to={`/track-order/${order.documentId}`}>
            Track your order from here
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="section checkout-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><Link to="/cart">Cart</Link><span>›</span><b>Checkout</b></div>
      <h1 className="page-title">Checkout</h1>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={submit}>
          <h2>Customer Information</h2>
          <div className="checkout-fields">
            <label>
              Full Name *
              <input name="name" autoComplete="name" required maxLength="100" value={form.name} onChange={updateField} />
            </label>
            <label>
              Phone Number *
              <input name="phone" type="tel" autoComplete="tel" required maxLength="30" value={form.phone} onChange={updateField} />
            </label>
            <label className="checkout-field-wide">
              Email (Optional)
              <input name="email" type="email" autoComplete="email" maxLength="160" value={form.email} onChange={updateField} />
            </label>
            <label>
              City *
              <input name="city" autoComplete="address-level2" required maxLength="100" value={form.city} onChange={updateField} />
            </label>
            <label>
              Area / Town *
              <input name="area" autoComplete="address-level3" required maxLength="120" value={form.area} onChange={updateField} />
            </label>
            <label className="checkout-field-wide">
              Address *
              <textarea name="address" autoComplete="street-address" required maxLength="500" value={form.address} onChange={updateField} />
            </label>
            <label className="checkout-field-wide">
              Landmark (Optional)
              <input name="landmark" maxLength="200" value={form.landmark} onChange={updateField} />
            </label>
          </div>
          <div className="payment-method">
            <span>Payment Method</span>
            <b>Cash on Delivery</b>
            <small>Pay when your order arrives.</small>
          </div>
          <button className="gold-btn wide" disabled={submitting || !items.length}>
            {submitting ? "Saving order..." : "Place Order"}
          </button>
          {error && <small className="firebase-error" role="alert">{error}</small>}
          {!items.length && <small className="muted">Your cart is empty. <Link to="/shop">Browse products</Link></small>}
        </form>
        <aside className="checkout-summary">
          <h2>Your Order</h2>
          {items.map((item) => {
            const deliveryDate = products.find((product) => product.id === item.id)?.deliveryDate || item.deliveryDate;
            return (
              <div className="checkout-item" key={`${item.id}-${item.size}-${item.color}`}>
                <img src={item.image} alt="" />
                <span>
                  {item.name} {item.size && <small>· Size {item.size}</small>} {item.color && <small>· {item.color}</small>} <small>× {item.qty}</small>
                  {deliveryDate && <small className="checkout-item-delivery-date">Delivery by {formatOrderDate(deliveryDate)}</small>}
                </span>
                <b>Rs. {(item.price * item.qty).toLocaleString()}</b>
              </div>
            );
          })}
          <div className="checkout-total"><span>Total</span><b>Rs. {total.toLocaleString()}</b></div>
        </aside>
      </div>
    </main>
  );
}
