import { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useProducts } from "../context/ProductContext";
import { getCurrentUser } from "../services/auth";
import { createOrder } from "../services/orders";
import { getVisitorAnalyticsId } from "../services/visitorAnalytics";
import OrderDateBadge from "../components/OrderDateBadge";
import {
  formatOrderDate,
  getProductDeliveryDays,
} from "../utils/orderDate";
import { getProductVariantUrl } from "../utils/productVariantUrl";
import { downloadOrderReceipt } from "../utils/orderReceipt";

const initialForm = {
  name: "",
  phone: "",
  email: "",
  city: "",
  area: "",
  address: "",
  landmark: "",
};

function makeWhatsAppOrderRequest({ customer, items, total }) {
  const number = import.meta.env.VITE_WHATSAPP_NUMBER || "923010228213";
  const siteUrl = window.location.origin;
  const address = [
    customer.address,
    customer.area,
    customer.city,
    customer.landmark && `Landmark: ${customer.landmark}`,
  ].filter(Boolean).join(", ");
  const itemDetails = items.map((item, index) => {
    const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
    const productUrl = getProductVariantUrl(item);
    return [
      `${index + 1}. ${item.name}${item.size ? ` | Size: ${item.size}` : ""}${item.color ? ` | Color: ${item.color}` : ""}`,
      `   Quantity: ${item.qty} | Unit price: Rs. ${Number(item.price || 0).toLocaleString()} | Line total: Rs. ${lineTotal.toLocaleString()}`,
      productUrl && `   Product: ${siteUrl}${productUrl}`,
    ].filter(Boolean).join("\n");
  }).join("\n");
  const message = [
    "New Brand Fashion order request (please confirm manually)",
    `Customer: ${customer.name}`,
    `Phone: ${customer.phone}`,
    customer.email && `Email: ${customer.email}`,
    `Address: ${address}`,
    "Payment: Cash on Delivery",
    `Total: Rs. ${Number(total || 0).toLocaleString()}`,
    "Order items:",
    itemDetails,
    "Automatic website saving was unavailable. This request is not in the website order history until confirmed.",
  ].filter(Boolean).join("\n");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function openWhatsApp(url, tab) {
  if (tab && !tab.closed) {
    tab.opener = null;
    tab.location.href = url;
    return;
  }
  window.location.assign(url);
}

export default function Checkout() {
  const { items: cartItems, total: cartTotal, clear } = useCart();
  const { products } = useProducts();
  const location = useLocation();
  const navigate = useNavigate();
  const isBuyNowCheckout = Array.isArray(location.state?.checkoutItems)
    && location.state.checkoutItems.length > 0;
  const items = isBuyNowCheckout ? location.state.checkoutItems : cartItems;
  const total = isBuyNowCheckout
    ? items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0)
    : cartTotal;
  const [form, setForm] = useState(() => ({
    ...initialForm,
    ...location.state?.checkoutForm,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [error, setError] = useState("");

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const downloadReceipt = async () => {
    if (!order) return;
    setReceiptError("");
    setDownloadingReceipt(true);
    try {
      await downloadOrderReceipt(order);
    } catch (downloadError) {
      setReceiptError(downloadError.message);
    } finally {
      setDownloadingReceipt(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!items.length) return;

    setSubmitting(true);
    setError("");
    let whatsappTab = null;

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
      whatsappTab = window.open("about:blank", "_blank");
      const user = await getCurrentUser();
      if (!user || user.isAnonymous) {
        whatsappTab?.close();
        navigate("/login", {
          state: {
            returnTo: "/checkout",
            checkoutForm: form,
            ...(isBuyNowCheckout ? { checkoutItems: items } : {}),
          },
        });
        return;
      }

      let visitorAnalyticsId = "";
      try {
        visitorAnalyticsId = await getVisitorAnalyticsId();
      } catch (analyticsError) {
        console.error("Could not link this order to anonymous visitor analytics.", analyticsError);
      }

      const savedOrder = await createOrder({
        customer,
        items,
        total,
        visitorAnalyticsId,
      });
      const placedAt = new Date(savedOrder.createdAt);
      const placedItems = savedOrder.items.map((item) => ({
        ...item,
        id: item.productId,
        qty: item.quantity,
        oldPrice: item.originalPrice,
      }));
      const placedTotal = savedOrder.total;
      const savedCustomer = savedOrder.customer;
      const number = import.meta.env.VITE_WHATSAPP_NUMBER || "923010228213";
      const siteUrl = window.location.origin;
      const address = [
        savedCustomer.address,
        savedCustomer.area,
        savedCustomer.city,
        savedCustomer.landmark && `Landmark: ${savedCustomer.landmark}`,
      ].filter(Boolean).join(", ");
      const itemDetails = placedItems.map((item, index) => {
        const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
        const productUrl = getProductVariantUrl(item);
        return [
          `${index + 1}. ${item.name}${item.size ? ` | Size: ${item.size}` : ""}${item.color ? ` | Color: ${item.color}` : ""}`,
          `   Quantity: ${item.qty} | Unit price: Rs. ${Number(item.price || 0).toLocaleString()} | Line total: Rs. ${lineTotal.toLocaleString()}`,
          `   Delivery date: ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "To be confirmed"}`,
          productUrl && `   Product: ${siteUrl}${productUrl}`,
        ].filter(Boolean).join("\n");
      }).join("\n");
      const message = [
        "New Brand Fashion order",
        `Order ID: ${savedOrder.orderId}`,
        `Order date: ${formatOrderDate(placedAt)}`,
        `Delivery date: ${savedOrder.deliveryDate ? formatOrderDate(savedOrder.deliveryDate) : "To be confirmed"}`,
        `Customer: ${savedCustomer.name}`,
        `Phone: ${savedCustomer.phone}`,
        savedCustomer.email && `Email: ${savedCustomer.email}`,
        `Address: ${address}`,
        "Payment: Cash on Delivery",
        `Total: Rs. ${placedTotal.toLocaleString()}`,
        "Order items:",
        itemDetails,
        `Admin Dashboard: ${siteUrl}/admin`,
        `This order in Admin (photos + full details): ${siteUrl}/admin/orders/${savedOrder.documentId}`,
        `Customer order details: ${siteUrl}/track-order/${savedOrder.documentId}`,
      ].filter(Boolean).join("\n");

      const whatsappUrl = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
      setOrder({
        ...savedOrder,
        placedAt,
        customer: savedCustomer,
        items: placedItems,
        total: placedTotal,
        whatsappUrl,
      });
      if (!isBuyNowCheckout) clear();
      openWhatsApp(whatsappUrl, whatsappTab);
    } catch (submitError) {
      const isInternalOrderError = [
        "internal",
        "functions/internal",
        "permission-denied",
        "firestore/permission-denied",
      ].includes(submitError.code)
        || /\binternal\s*\[?0\]?/i.test(submitError.message || "");
      if (isInternalOrderError) {
        const fallbackItems = items.map((item) => ({
          ...item,
          id: item.id || item.productId,
          qty: Number(item.qty || item.quantity || 0),
        }));
        const whatsappUrl = makeWhatsAppOrderRequest({ customer, items: fallbackItems, total });
        setOrder({
          whatsappFallback: true,
          orderId: "Pending seller confirmation",
          placedAt: new Date(),
          customer,
          items: fallbackItems,
          total,
          whatsappUrl,
        });
        setError("");
        openWhatsApp(whatsappUrl, whatsappTab);
      } else {
        if (whatsappTab && !whatsappTab.closed) whatsappTab.close();
        setError(submitError.message);
      }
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
          <h1>{order.whatsappFallback ? "Send Order Request" : "Order Placed Successfully!"}</h1>
          <p>
            <strong>Please share your order on WhatsApp.</strong>{" "}
            {order.whatsappFallback
              ? "The website could not save this order automatically, so its request is opening on WhatsApp. Send it there and wait for the seller to confirm; it is not in your website order history yet."
              : "Your order is saved and WhatsApp is opening with its details. Send the message there, or view your order and receipt here."}
          </p>
          <div className="order-success-order-meta">
            <div className="order-success-id">
              <span>Order ID</span>
              <strong>{order.orderId}</strong>
            </div>
            {!order.whatsappFallback && (
              <div className="order-success-date-stack">
                <OrderDateBadge date={order.placedAt} className="order-date-highlight--compact" />
                <OrderDateBadge
                  date={order.deliveryDate}
                  label="DELIVERY DATE"
                  fallback="To be confirmed"
                  className="order-date-highlight--compact"
                />
              </div>
            )}
          </div>
          <div className="order-success-items">
            {order.items.map((item, index) => (
              <div className="order-success-item" key={`${item.id}-${index}`}>
                <img src={item.image} alt={item.name} />
                <span>
                  <strong>{item.name}</strong>
                  <small>{[item.size && `Size ${item.size}`, item.color, `Qty ${item.qty}`, `Delivery ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "to be confirmed"}`].filter(Boolean).join(" · ")}</small>
                </span>
                <b>Rs. {(Number(item.price || 0) * Number(item.qty || 0)).toLocaleString()}</b>
              </div>
            ))}
          </div>
          <div className="order-success-actions">
            <a className="gold-btn" href={order.whatsappUrl} target="_blank" rel="noreferrer">
              Go to WhatsApp
            </a>
            {!order.whatsappFallback && (
              <>
                <button
                  type="button"
                  className="outline-btn"
                  onClick={downloadReceipt}
                  disabled={downloadingReceipt}
                >
                  <Download size={15} />
                  {downloadingReceipt ? "Preparing receipt…" : "Download PDF Receipt"}
                </button>
                <Link className="outline-btn" to={`/track-order/${order.documentId}`}>
                  View Order Details
                </Link>
              </>
            )}
          </div>
          {error && <p className="firebase-error" role="alert">{error}</p>}
          {receiptError && <p className="firebase-error" role="alert">{receiptError}</p>}
          {!order.whatsappFallback && (
            <Link className="track-link" to={`/track-order/${order.documentId}`}>
              Track your order from here
            </Link>
          )}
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
            const deliveryDays = getProductDeliveryDays(products.find((product) => product.id === item.id))
              ?? getProductDeliveryDays(item);
            return (
              <div className="checkout-item" key={`${item.id}-${item.size}-${item.color}`}>
                <img src={item.image} alt="" />
                <span>
                  {item.name} {item.size && <small>· Size {item.size}</small>} {item.color && <small>· {item.color}</small>} <small>× {item.qty}</small>
                  <small className="checkout-item-delivery-date">
                    {deliveryDays === null
                      ? "Delivery time to be confirmed"
                      : `Delivery in ${deliveryDays} ${deliveryDays === 1 ? "day" : "days"}`}
                  </small>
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
