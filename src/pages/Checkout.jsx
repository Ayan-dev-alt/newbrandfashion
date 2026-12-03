import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function Checkout() {
  const { items, total } = useCart();
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [done, setDone] = useState(false);

  const submit = (event) => {
    event.preventDefault();
    const number = import.meta.env.VITE_WHATSAPP_NUMBER || "923001234567";
    const message = [
      "New Brand Fashion order",
      `Customer: ${form.name}`,
      `Phone: ${form.phone}`,
      `Address: ${form.address}`,
      `Total: Rs. ${total}`,
      `Items: ${items.map((item) => `${item.name} x${item.qty}`).join(", ")}`,
    ].join("\n");
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank");
    setDone(true);
  };

  return (
    <main className="section checkout-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><Link to="/cart">Cart</Link><span>›</span><b>Checkout</b></div>
      <h1 className="page-title">Checkout</h1>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={submit}>
          <h2>Delivery Information</h2>
          <label>
            Full Name
            <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label>
            Phone Number
            <input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </label>
          <label>
            Delivery Address
            <textarea required value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </label>
          <button className="gold-btn wide">Place order via WhatsApp</button>
          <button type="button" className="outline-btn wide" onClick={() => setDone(true)}>
            Place order (Firebase setup required)
          </button>
          {done && <small className="status">WhatsApp order window opened if supported. Firebase order saving will be enabled after project configuration.</small>}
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
          {!items.length && <p className="muted">Your cart is empty.</p>}
          <div className="checkout-total"><span>Total</span><b>Rs. {total.toLocaleString()}</b></div>
        </aside>
      </div>
    </main>
  );
}
