import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import OrderDateBadge from "../components/OrderDateBadge";
import OrderProductLink from "../components/OrderProductLink";
import { getOrderForCurrentUser } from "../services/orders";
import { formatOrderDate, getOrderDeliveryDate } from "../utils/orderDate";

function formatAddress(customer) {
  return [
    customer?.address,
    customer?.area,
    customer?.city,
    customer?.landmark && `Landmark: ${customer.landmark}`,
  ].filter(Boolean).join(", ");
}

export default function TrackOrder() {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [orderCode, setOrderCode] = useState("");
  const [loading, setLoading] = useState(Boolean(documentId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!documentId) return undefined;
    let active = true;
    setLoading(true);
    setError("");

    getOrderForCurrentUser(documentId)
      .then((loadedOrder) => {
        if (active) setOrder(loadedOrder);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentId]);

  const findOrder = (event) => {
    event.preventDefault();
    const match = orderCode.trim().match(/^NBF-([A-Za-z0-9]+)$/i);
    if (!match) {
      setError("Enter the Order ID shown after checkout (for example, NBF-...).");
      return;
    }
    navigate(`/track-order/${match[1]}`);
  };

  return (
    <main className="section track-order-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Track Order</b></div>
      <h1 className="page-title">Track Your Order</h1>
      {!documentId ? (
        <form className="track-order-form" onSubmit={findOrder}>
          <p>Enter the Order ID from your order confirmation.</p>
          <label>
            Order ID
            <input value={orderCode} onChange={(event) => setOrderCode(event.target.value)} placeholder="NBF-..." required />
          </label>
          <button className="gold-btn">View Order</button>
          {error && <small className="firebase-error" role="alert">{error}</small>}
        </form>
      ) : loading ? (
        <div className="track-order-card"><p>Loading order details…</p></div>
      ) : error ? (
        <div className="track-order-card">
          <p className="firebase-error" role="alert">{error}</p>
          <Link className="outline-btn" to="/track-order">Try another Order ID</Link>
        </div>
      ) : order ? (
        <section className="track-order-card">
          <div className="track-order-header">
            <div><small>Order ID</small><h2>{order.orderId}</h2></div>
            <div className="track-order-header-side">
              <OrderDateBadge date={order.createdAt} className="order-date-highlight--compact" />
              <OrderDateBadge
                date={getOrderDeliveryDate(order)}
                label="DELIVERY DATE"
                fallback="Not set yet"
                className="order-date-highlight--compact"
              />
              <span className={`order-status status-${order.status}`}>{order.status}</span>
            </div>
          </div>
          <div className="track-customer">
            <b>{order.customer?.name}</b>
            <span>{order.customer?.phone}</span>
            {order.customer?.email && <span>{order.customer.email}</span>}
            <span>{formatAddress(order.customer)}</span>
          </div>
          <div className="track-order-items">
            {order.items?.map((item, index) => (
              <div className="track-order-item" key={`${item.productId}-${index}`}>
                <OrderProductLink item={item} className="track-order-product-link">
                  {item.image
                    ? <img src={item.image} alt={item.name} />
                    : <div className="track-order-item-placeholder">No image</div>}
                  <span>
                    <strong>{item.name}</strong>
                    <small>{[
                      item.size && `Size ${item.size}`,
                      item.color,
                      `Qty ${item.quantity}`,
                      item.deliveryDate && `Delivery ${formatOrderDate(item.deliveryDate)}`,
                    ].filter(Boolean).join(" · ")}</small>
                    {item.productId && <small className="order-product-link-hint">View product with these options</small>}
                  </span>
                </OrderProductLink>
                <b>Rs. {(item.price * item.quantity).toLocaleString()}</b>
              </div>
            ))}
          </div>
          <div className="track-order-total">
            <span>Cash on Delivery</span>
            <b>Rs. {Number(order.total || 0).toLocaleString()}</b>
          </div>
          <Link className="outline-btn" to="/shop">Continue Shopping</Link>
        </section>
      ) : null}
    </main>
  );
}
