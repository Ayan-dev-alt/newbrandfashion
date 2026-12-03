import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { getCurrentUser } from "../services/auth";
import { createOrder } from "../services/orders";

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

    const placedItems = items.map((item) => ({ ...item }));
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
      const number = import.meta.env.VITE_WHATSAPP_NUMBER || "923001234567";
      const address = [
        customer.address,
        customer.area,
        customer.city,
        customer.landmark && `Landmark: ${customer.landmark}`,
      ].filter(Boolean).join(", ");
      const message = [
        "New Brand Fashion order",
        `Order ID: ${savedOrder.orderId}`,
        `Customer: ${customer.name}`,
        `Phone: ${customer.phone}`,
        customer.email && `Email: ${customer.email}`,
        `Address: ${address}`,
        "Payment: Cash on Delivery",
        `Total: Rs. ${placedTotal.toLocaleString()}`,
        `Items: ${placedItems.map((item) => `${item.name} x${item.qty}`).join(", ")}`,
      ].filter(Boolean).join("\n");

      setOrder({
        ...savedOrder,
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
          <div className="order-success-id">
            <span>Order ID</span>
            <strong>{order.orderId}</strong>
          </div>
          <p className="order-success-total">Order total <b>Rs. {order.total.toLocaleString()}</b></p>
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
          {items.map((item) => (
            <div className="checkout-item" key={item.id}>
              <img src={item.image} alt="" />
              <span>{item.name} <small>× {item.qty}</small></span>
              <b>Rs. {(item.price * item.qty).toLocaleString()}</b>
            </div>
          ))}
          <div className="checkout-total"><span>Total</span><b>Rs. {total.toLocaleString()}</b></div>
        </aside>
      </div>
    </main>
  );
}
