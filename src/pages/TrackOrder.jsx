import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Download } from "lucide-react";
import { auth, firebaseReady } from "../firebase";
import OrderDateBadge from "../components/OrderDateBadge";
import OrderPaymentSummary from "../components/OrderPaymentSummary";
import OrderProductLink from "../components/OrderProductLink";
import { watchCustomerOrders, watchOrderForCurrentUser } from "../services/orders";
import { formatOrderDate, getOrderDeliveryDate } from "../utils/orderDate";
import { downloadOrderReceipt } from "../utils/orderReceipt";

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
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [user, setUser] = useState(() => auth?.currentUser || null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      setOrdersError("");
    });
  }, []);

  useEffect(() => {
    if (documentId || !user || !firebaseReady) {
      setOrders([]);
      setOrdersLoading(false);
      return undefined;
    }

    setOrdersLoading(true);
    const unsubscribe = watchCustomerOrders(
      user.uid,
      (customerOrders) => {
        setOrders(customerOrders);
        setOrdersLoading(false);
      },
      (ordersLoadError) => {
        setOrdersError(ordersLoadError.message);
        setOrdersLoading(false);
      },
    );
    return unsubscribe;
  }, [documentId, user]);

  useEffect(() => {
    if (!documentId) return undefined;
    if (authLoading) return undefined;
    if (!user || user.isAnonymous) {
      setOrder(null);
      setLoading(false);
      setError("Sign in with the account used to place the order to view it.");
      return undefined;
    }

    let active = true;
    let unsubscribe = () => {};
    setOrder(null);
    setLoading(true);
    setError("");
    try {
      unsubscribe = watchOrderForCurrentUser(
        documentId,
        user.uid,
        (loadedOrder) => {
          if (!active) return;
          setOrder(loadedOrder);
          setLoading(false);
        },
        (loadError) => {
          if (!active) return;
          setError(loadError.message);
          setLoading(false);
        },
      );
    } catch (loadError) {
      setError(loadError.message);
      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authLoading, documentId, user]);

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
        <>
          <form className="track-order-form" onSubmit={findOrder}>
            <p>Enter the Order ID from your order confirmation.</p>
            <label>
              Order ID
              <input value={orderCode} onChange={(event) => setOrderCode(event.target.value)} placeholder="NBF-..." required />
            </label>
            <button className="gold-btn">View Order</button>
            {error && <small className="firebase-error" role="alert">{error}</small>}
          </form>
          <section className="track-order-history">
            <div className="track-order-history-heading">
              <h2>Your orders</h2>
              <span>Order date and Track ID</span>
            </div>
            {authLoading || ordersLoading ? (
              <p>Loading your orders…</p>
            ) : ordersError ? (
              <p className="firebase-error" role="alert">{ordersError}</p>
            ) : !user ? (
              <p><Link to="/login">Sign in</Link> to see your order dates and Track IDs here.</p>
            ) : !orders.length ? (
              <p>You have no orders yet.</p>
            ) : (
              <div className="track-order-history-list">
                {orders.map((customerOrder) => (
                  <article className="track-order-history-item" key={customerOrder.id}>
                    <OrderDateBadge date={customerOrder.createdAt} className="order-date-highlight--compact" />
                    <div className="track-order-history-id">
                      <small>TRACK ID</small>
                      <Link to={`/track-order/${customerOrder.id}`}>
                        {customerOrder.orderId || `NBF-${customerOrder.id}`}
                      </Link>
                    </div>
                    <Link className="outline-btn" to={`/track-order/${customerOrder.id}`}>Track</Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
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
                fallback="To be confirmed"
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
                      `Delivery ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "to be confirmed"}`,
                    ].filter(Boolean).join(" · ")}</small>
                    {item.productId && <small className="order-product-link-hint">View product with these options</small>}
                  </span>
                </OrderProductLink>
                <b>Rs. {(item.price * item.quantity).toLocaleString()}</b>
              </div>
            ))}
          </div>
          <OrderPaymentSummary order={order} className="track-order-payment-summary" />
          <p className="track-order-payment-note">Cash on Delivery; any remaining balance is payable when delivered.</p>
          <div className="track-order-receipt-action">
            <button
              type="button"
              className="outline-btn"
              onClick={downloadReceipt}
              disabled={downloadingReceipt}
            >
              <Download size={15} />
              {downloadingReceipt ? "Preparing receipt…" : "Download Receipt"}
            </button>
            {receiptError && <p className="firebase-error" role="alert">{receiptError}</p>}
            {order.advanceConfirmed !== true && Number(order.advancePaid) <= 0 && (
              <p className="track-order-payment-note">
                The receipt reflects any advance once the admin records it.
              </p>
            )}
          </div>
          <Link className="outline-btn" to="/shop">Continue Shopping</Link>
        </section>
      ) : null}
    </main>
  );
}
