import { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useProducts } from "../context/ProductContext";
import { useDeliveryCharge } from "../context/DeliveryChargeContext";
import { getCurrentUser } from "../services/auth";
import { createOrder } from "../services/orders";
import { getVisitorAnalyticsId } from "../services/visitorAnalytics";
import OrderDateBadge from "../components/OrderDateBadge";
import CopyOrderId from "../components/CopyOrderId";
import {
  formatOrderDate,
  getProductDeliveryDays,
} from "../utils/orderDate";
import { getProductVariantUrl } from "../utils/productVariantUrl";
import { downloadOrderProductDetails } from "../utils/orderReceipt";
import { friendlyError } from "../utils/friendlyError";
import { formatOrderId } from "../utils/orderId";

const initialForm = {
  name: "",
  phone: "",
  email: "",
  city: "",
  area: "",
  address: "",
  landmark: "",
};

function openWhatsApp(url, tab) {
  if (tab && !tab.closed) {
    tab.opener = null;
    tab.location.href = url;
    return;
  }
  window.location.assign(url);
}

export default function Checkout() {
  const { items: cartItems, clear } = useCart();
  const { products, loading: productsLoading } = useProducts();
  const { deliveryCharge, loading: deliveryChargeLoading } = useDeliveryCharge();
  const location = useLocation();
  const navigate = useNavigate();
  const isBuyNowCheckout = Array.isArray(location.state?.checkoutItems)
    && location.state.checkoutItems.length > 0;
  const requestedItems = isBuyNowCheckout ? location.state.checkoutItems : cartItems;
  const items = requestedItems.map((item) => {
    const product = products.find((candidate) => candidate.id === item.id);
    if (!product) return item;
    const selectedColor = (product.colors || []).find((color) => color.name === (item.color || ""));
    return {
      ...item,
      name: product.name,
      price: Number(product.price),
      oldPrice: Number(product.oldPrice) || 0,
      image: selectedColor?.image || product.image,
      deliveryDays: product.deliveryDays,
    };
  });
  const unavailableOptions = requestedItems.some((item) => {
    const product = products.find((candidate) => candidate.id === item.id);
    if (!product) return true;
    const validSize = !product.sizes?.length || product.sizes.includes(item.size);
    const colors = product.colors || [];
    const validColor = colors.length
      ? colors.some((color) => color.name === (item.color || ""))
      : !(item.color || "");
    return !validSize || !validColor;
  });
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
  const total = subtotal + deliveryCharge;
  const [form, setForm] = useState(() => ({
    ...initialForm,
    ...location.state?.checkoutForm,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [downloadingProducts, setDownloadingProducts] = useState(false);
  const [productDetailsError, setProductDetailsError] = useState("");
  const [error, setError] = useState("");

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const downloadProductDetails = async () => {
    if (!order) return;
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

  const submit = async (event) => {
    event.preventDefault();
    if (!items.length) return;
    if (productsLoading) {
      setError("Products are still loading. Please wait a moment and try again.");
      return;
    }
    if (unavailableOptions) {
      setError("A product or its selected size/color is no longer available. Update your cart and try again.");
      return;
    }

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
        subtotal,
        deliveryCharge,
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
        `Order ID: ${formatOrderId(savedOrder.orderId)}`,
        `Order date: ${formatOrderDate(placedAt)}`,
        `Delivery date: ${savedOrder.deliveryDate ? formatOrderDate(savedOrder.deliveryDate) : "To be confirmed"}`,
        `Customer: ${savedCustomer.name}`,
        `Phone: ${savedCustomer.phone}`,
        savedCustomer.email && `Email: ${savedCustomer.email}`,
        `Address: ${address}`,
        `Your Order: Rs. ${savedOrder.subtotal.toLocaleString()}`,
        `Delivery Charges: Rs. ${savedOrder.deliveryCharge.toLocaleString()}`,
        `Total Amount: Rs. ${placedTotal.toLocaleString()}`,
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
      if (whatsappTab && !whatsappTab.closed) whatsappTab.close();
      setError(friendlyError(submitError, "Could not place order. Please try again."));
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
          <p>
            <strong>Please share your order on WhatsApp.</strong>{" "}
            Your order is saved and WhatsApp is opening with its details. Send the message there, or view your order here.
          </p>
          <div className="order-success-order-meta">
            <div className="order-success-id">
              <span>Order ID</span>
              <div className="order-id-copy-line">
                <strong>{formatOrderId(order.orderId)}</strong>
                <CopyOrderId value={formatOrderId(order.orderId)} />
              </div>
            </div>
            <div className="order-success-date-stack">
              <OrderDateBadge date={order.placedAt} className="order-date-highlight--compact" />
              <OrderDateBadge
                date={order.deliveryDate}
                label="DELIVERY DATE"
                fallback="To be confirmed"
                className="order-date-highlight--compact"
              />
            </div>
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
          <div className="order-success-breakdown">
            <div><span>Your Order</span><b>Rs. {Number(order.subtotal || 0).toLocaleString()}</b></div>
            <div><span>Delivery Charges</span><b>Rs. {Number(order.deliveryCharge || 0).toLocaleString()}</b></div>
            <div className="order-success-grand-total"><span>Total Amount</span><b>Rs. {Number(order.total || 0).toLocaleString()}</b></div>
          </div>
          <div className="order-success-actions">
            <a className="gold-btn" href={order.whatsappUrl} target="_blank" rel="noreferrer">
              Go to WhatsApp
            </a>
            <button
              type="button"
              className="outline-btn"
              onClick={downloadProductDetails}
              disabled={downloadingProducts}
            >
              <Download size={15} />
              {downloadingProducts ? "Preparing details…" : "Download Product Details"}
            </button>
            <Link className="outline-btn" to={`/track-order/${encodeURIComponent(order.orderId)}`}>
              View Order Details
            </Link>
            <Link className="outline-btn" to="/shop">
              Continue Shopping
            </Link>
          </div>
          {error && <p className="firebase-error" role="alert">{error}</p>}
          {productDetailsError && <p className="firebase-error" role="alert">{productDetailsError}</p>}
          <Link className="track-link" to={`/track-order/${encodeURIComponent(order.orderId)}`}>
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
          <button className="gold-btn wide" disabled={submitting || productsLoading || deliveryChargeLoading || unavailableOptions || !items.length}>
            {submitting ? "Saving order..." : productsLoading ? "Loading products..." : deliveryChargeLoading ? "Loading delivery charges..." : "Place Order"}
          </button>
          {error && <small className="firebase-error" role="alert">{error}</small>}
          {!error && unavailableOptions && <small className="firebase-error" role="alert">A product or its selected size/color is no longer available. Update your cart before placing the order.</small>}
          {!items.length && <small className="muted">Your cart is empty. <Link to="/shop">Browse products</Link></small>}
        </form>
        <aside className="checkout-summary">
          <div className="checkout-summary-title">
            <h2>Your Order</h2>
            <strong>Rs. {subtotal.toLocaleString()}</strong>
          </div>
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
          <div className="checkout-total"><span>Delivery Charges</span><b>{deliveryChargeLoading ? "Loading…" : `Rs. ${deliveryCharge.toLocaleString()}`}</b></div>
          <div className="checkout-total checkout-grand-total"><span>Total Amount</span><b>Rs. {total.toLocaleString()}</b></div>
        </aside>
      </div>
    </main>
  );
}
