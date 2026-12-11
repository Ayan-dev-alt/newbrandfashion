import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Check, Circle, Download, Package, PackageCheck, Phone, Search, ShieldCheck, Truck } from "lucide-react";
import { lookupOrderForTracking } from "../services/orderTracking";
import { downloadOrderProductDetails } from "../utils/orderReceipt";
import { formatOrderDate } from "../utils/orderDate";
import { friendlyError } from "../utils/friendlyError";
import { formatOrderId } from "../utils/orderId";

const steps = [
  { key: "pending", label: "Order Placed", Icon: Check },
  { key: "processing", label: "Processing", Icon: Package },
  { key: "shipped", label: "Shipped", Icon: Truck },
  { key: "delivered", label: "Delivered", Icon: Check },
];
const statusIndex = { pending: 0, processing: 1, shipped: 2, delivered: 3 };

function trackingDate(value) {
  if (!value) return "To be confirmed";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatOrderDate(value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "To be confirmed" : date.toLocaleDateString(undefined, {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export default function TrackOrder() {
  const { documentId = "" } = useParams();
  const routeOrderCode = /^[A-Za-z0-9]{20}$/.test(documentId) ? "" : documentId;
  const [orderCode, setOrderCode] = useState(routeOrderCode);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloadingProducts, setDownloadingProducts] = useState(false);
  const [productDetailsError, setProductDetailsError] = useState("");

  const findOrder = async (event) => {
    event.preventDefault();
    setOrder(null);
    setError("");
    setLoading(true);
    try {
      const foundOrder = await lookupOrderForTracking(orderCode, phone);
      setOrder(foundOrder);
    } catch (lookupError) {
      setError(friendlyError(lookupError, "We could not find an order with those details."));
    } finally {
      setLoading(false);
    }
  };

  const downloadProductDetails = async () => {
    if (!order || downloadingProducts) return;
    setProductDetailsError("");
    setDownloadingProducts(true);
    try {
      await downloadOrderProductDetails(order);
    } catch (downloadError) {
      setProductDetailsError(friendlyError(downloadError, "Could not download product details."));
    } finally {
      setDownloadingProducts(false);
    }
  };

  const currentStep = statusIndex[order?.status] ?? -1;
  const currentStatusLabel = order?.status === "pending" ? "Order Placed"
    : order?.status === "processing" ? "Processing"
      : order?.status === "shipped" ? "In Progress"
        : order?.status === "delivered" ? "Delivered"
          : order?.status === "cancelled" ? "Cancelled" : "";

  return (
    <main className="track-order-page section">
      <div className="track-order-hero">
        <div className="track-order-hero-icon"><PackageCheck size={52} aria-hidden="true" /></div>
        <h1>Track Your <span>Order</span></h1>
        <p>Enter your order ID and phone number to check your order status.</p>
      </div>

      <form className="track-order-lookup" onSubmit={findOrder}>
        <label className="track-lookup-field">
          <span><Package size={18} /> Order ID</span>
          <input value={orderCode} onChange={(event) => setOrderCode(event.target.value)} placeholder="e.g. NBF-736372" autoComplete="off" required />
        </label>
        <label className="track-lookup-field">
          <span><Phone size={18} /> Phone Number</span>
          <input type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="03XX XXXXXXX" autoComplete="tel" required />
        </label>
        <button className="gold-btn" type="submit" disabled={loading}>
          <Search size={18} /> {loading ? "Checking..." : "Track Order"}
        </button>
        {error && <p className="firebase-error track-lookup-error" role="alert">
          {error}{error === "Sign in to track orders placed from your account." && (
            <> <Link to="/login" state={{ returnTo: "/track-order" }}>Sign in</Link></>
          )}
        </p>}
      </form>

      {order && (
        <section className="track-order-result" aria-live="polite">
          <div className="track-result-heading">
            <PackageCheck size={34} aria-hidden="true" />
            <h2>Order ID: <strong>{formatOrderId(order.orderId)}</strong></h2>
          </div>
          <div className="track-result-meta">
            <div><CalendarDays size={34} aria-hidden="true" /><span>Order Date<b>{trackingDate(order.createdAt)}</b></span></div>
            <div><Truck size={38} aria-hidden="true" /><span>Shipping Date<b>{trackingDate(order.shippingDate)}</b></span></div>
            <div><ShieldCheck size={38} aria-hidden="true" /><span>Order Status<b className={order.status === "cancelled" ? "is-cancelled" : ""}>{currentStatusLabel}</b></span></div>
          </div>

          {order.status === "cancelled" ? (
            <p className="track-cancelled-message">This order has been cancelled. Please contact support if you need help.</p>
          ) : (
            <div className="track-progress" aria-label={`Order progress: ${currentStatusLabel}`}>
              <div className="track-progress-rail"><span style={{ width: `${Math.max(0, currentStep) / (steps.length - 1) * 100}%` }} /></div>
              {steps.map(({ key, label, Icon }, index) => {
                const complete = index <= currentStep;
                return (
                  <div className={`track-progress-step${complete ? " is-complete" : ""}${index === currentStep ? " is-current" : ""}`} key={key}>
                    <span className="track-progress-icon">{complete ? <Icon size={21} /> : <Circle size={21} />}</span>
                    <b>{label}</b>
                    {index === 0 && <small>{trackingDate(order.createdAt)}</small>}
                    {index === 3 && order.deliveredAt && <small>{trackingDate(order.deliveredAt)}</small>}
                  </div>
                );
              })}
            </div>
          )}

          {!!order.items?.length && (
            <div className="track-result-products">
              <h3>Products in this order</h3>
              {order.items.map((item, index) => (
                <div className="track-result-product" key={`${item.productId}-${index}`}>
                  <span><b>{item.name}</b><small>{[item.size && `Size ${item.size}`, item.color, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}</small></span>
                  <strong>Rs. {(item.price * item.quantity).toLocaleString()}</strong>
                </div>
              ))}
              <button type="button" className="outline-btn" disabled={downloadingProducts} onClick={downloadProductDetails}>
                <Download size={15} /> {downloadingProducts ? "Preparing details..." : "Download Product Details"}
              </button>
              {productDetailsError && <p className="firebase-error" role="alert">{productDetailsError}</p>}
            </div>
          )}
        </section>
      )}
      {order && <Link className="track-order-new-search" to="/track-order" onClick={(event) => { event.preventDefault(); setOrder(null); setOrderCode(""); setPhone(""); setError(""); }}><ArrowLeft size={15} /> Track another order</Link>}
    </main>
  );
}
