import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarDays, Check, ChevronDown, Circle, Clock3, Info, LogOut, Package, RefreshCw, ShoppingBag, Tag, Trash2, Truck, UserRound } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, firebaseReady } from "../firebase";
import { logout } from "../services/auth";
import { deleteCustomerOrder, watchCustomerOrders } from "../services/orders";
import { getOrderHistoryCutoff, isWithinOrderHistory } from "../utils/orderRetention";
import { formatOrderDate, getOrderDeliveryDate } from "../utils/orderDate";
import OrderProductLink from "../components/OrderProductLink";
import CopyOrderId from "../components/CopyOrderId";
import { friendlyError } from "../utils/friendlyError";
import { formatOrderId } from "../utils/orderId";
import { useConfirmation } from "../context/ConfirmationContext";

const orderStages = [
  { key: "pending", label: "Order Placed", Icon: Check },
  { key: "processing", label: "Processing", Icon: Package },
  { key: "shipped", label: "Shipped", Icon: Truck },
  { key: "delivered", label: "Delivered", Icon: Check },
];
const orderStageIndex = { pending: 0, processing: 1, shipped: 2, delivered: 3 };

function orderStatusMessage(status) {
  if (status === "processing") return "Your order is being prepared. We’ll update you when it ships.";
  if (status === "shipped") return "Your order is on its way. You can check back for delivery updates.";
  if (status === "delivered") return "Your order has been delivered. Thank you for shopping with us.";
  if (status === "cancelled") return "This order has been cancelled. Please contact support if you need help.";
  return "Your order is currently under review. We’ll notify you once it’s shipped.";
}

function OrderTimeline({ order }) {
  const current = orderStageIndex[order.status] ?? 0;
  const progress = order.status === "cancelled" ? 0 : current / (orderStages.length - 1) * 100;
  return (
    <div className={`account-order-timeline${order.status === "cancelled" ? " is-cancelled" : ""}`}>
      <div className="account-order-timeline-rail"><span style={{ width: `${progress}%` }} /></div>
      {orderStages.map(({ key, label, Icon }, index) => {
        const done = order.status !== "cancelled" && index <= current;
        return <div className={`account-order-stage${done ? " is-done" : ""}${index === current && order.status !== "cancelled" ? " is-current" : ""}`} key={key}>
          <span className="account-order-stage-icon">{done ? <Icon size={19} /> : <Circle size={19} />}</span>
          <b>{label}</b>
          {index === 0 && <small>{formatOrderDate(order.createdAt)}</small>}
          {index === 3 && order.deliveredAt && <small>{formatOrderDate(order.deliveredAt)}</small>}
        </div>;
      })}
    </div>
  );
}

export default function Account() {
  const navigate = useNavigate();
  const confirm = useConfirmation();
  const [user, setUser] = useState(() => auth?.currentUser || null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [deletingOrderId, setDeletingOrderId] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      setError("");
    });
  }, []);

  useEffect(() => {
    if (!user || !firebaseReady) {
      setOrders([]);
      return undefined;
    }

    setOrdersLoading(true);
    const unsubscribe = watchCustomerOrders(
      user.uid,
      (customerOrders) => {
        setOrders(customerOrders);
        setOrdersLoading(false);
      },
      (ordersError) => {
        setError(friendlyError(ordersError, "Could not load orders."));
        setOrdersLoading(false);
      },
    );
    return unsubscribe;
  }, [user]);

  const signOut = async () => {
    setError("");
    try {
      await logout();
      navigate("/login");
    } catch (logoutError) {
      setError(friendlyError(logoutError, "Could not sign out."));
    }
  };

  const deleteOrder = async (order) => {
    const shouldDelete = await confirm({
      title: "Delete order?",
      message: `Are you sure you want to permanently delete order ${formatOrderId(order.orderId || order.id)}? This will also remove it from the seller's records.`,
      confirmLabel: "Delete order",
    });
    if (!shouldDelete) return;
    setDeletingOrderId(order.id);
    setError("");
    try {
      await deleteCustomerOrder(order.id);
      setOrders((current) => current.filter((item) => item.id !== order.id));
    } catch (deleteError) {
      setError(friendlyError(deleteError, "Could not delete order."));
    } finally {
      setDeletingOrderId("");
    }
  };

  const orderHistoryCutoff = getOrderHistoryCutoff();
  const retainedOrders = orders.filter((order) => isWithinOrderHistory(order, orderHistoryCutoff));

  if (authLoading) {
    return <main className="section account-page"><p>Loading your account…</p></main>;
  }

  if (!user) {
    return (
      <main className="section account-page">
        <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Account</b></div>
        <section className="account-empty">
          <UserRound size={30} />
          <h1>Sign in to your account</h1>
          <p>View your profile, previous orders, and tracking details.</p>
          <Link className="gold-btn" to="/login" state={{ returnTo: "/account" }}>Sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="account-page account-history-page">
      <section className="account-orders">
        <div className="account-orders-heading">
          <div className="account-orders-title">
            <ShoppingBag size={43} aria-hidden="true" />
            <span><h2>Order <strong>History</strong></h2><small>View your previous orders and their status</small></span>
          </div>
          <div className="account-history-heading-actions">
            <button type="button" className="account-history-signout" onClick={signOut}><LogOut size={14} /> Sign out</button>
            <Link className="account-orders-home" to="/"><span>‹</span> Back to Home</Link>
          </div>
        </div>
        <div className="account-orders-count">{retainedOrders.length} {retainedOrders.length === 1 ? "order" : "orders"} · Last 6 months</div>
        {error && <p className="firebase-error" role="alert">{error}</p>}
        {ordersLoading ? (
          <p className="account-empty-message">Loading your orders…</p>
        ) : !retainedOrders.length ? (
          <div className="account-empty-message"><p>You have no previous orders yet.</p><Link className="gold-btn" to="/shop">Order Now</Link></div>
        ) : (
          <div className="account-order-list">
            {retainedOrders.map((order) => (
              <article className={`account-order-card${expandedOrderId === order.id ? " is-expanded" : ""}`} key={order.id}>
                <div className="account-order-header">
                  <div className={`account-order-summary${expandedOrderId === order.id ? " is-expanded" : ""}`} role="button" tabIndex={0} aria-expanded={expandedOrderId === order.id} onClick={() => setExpandedOrderId((current) => current === order.id ? "" : order.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setExpandedOrderId((current) => current === order.id ? "" : order.id); } }}>
                    {expandedOrderId === order.id ? <Package size={28} className="account-order-summary-package" /> : order.items?.[0]?.image ? <img src={order.items[0].image} alt="" /> : <span className="account-order-summary-placeholder"><Package size={22} /></span>}
                    <span className="account-order-summary-copy">{expandedOrderId === order.id ? <span className="account-order-summary-id"><strong>Order ID:</strong><span className="account-order-summary-id-value">{formatOrderId(order.orderId || order.id)}<CopyOrderId value={formatOrderId(order.orderId || order.id)} /></span></span> : <><strong>{formatOrderId(order.orderId || order.id)}</strong><small>{order.items?.[0]?.name || "Order"}{order.items?.length > 1 ? ` +${order.items.length - 1} more` : ""} · {formatOrderDate(order.createdAt)}</small></>}</span>
                    <span className={`account-history-status status-${order.status}`}><Clock3 size={15} /> {order.status}</span>
                    <ChevronDown className="account-order-expand-icon" size={20} />
                  </div>
                  <div className="account-order-header-actions">
                    <button type="button" className="icon-btn account-order-delete" aria-label={`Delete order ${formatOrderId(order.orderId || order.id)}`} disabled={deletingOrderId === order.id} onClick={() => deleteOrder(order)}><Trash2 size={15} /></button>
                  </div>
                </div>
                {expandedOrderId === order.id && <div className="account-order-expanded-content">
                <div className="account-history-body">
                  <div className="account-order-items">
                    {(order.items || []).map((item, index) => (
                      <div className="account-order-item" key={`${item.productId || item.name}-${index}`}>
                        <OrderProductLink item={item} className="account-order-item-link">
                          {item.image ? <img src={item.image} alt={item.name} /> : <div className="account-order-item-placeholder">No image</div>}
                          <span><strong>{item.name}</strong><small>{[item.size && `Size: ${item.size}`, item.color, `Qty: ${item.quantity}`].filter(Boolean).join(" · ")}</small></span>
                        </OrderProductLink>
                        <b className="account-history-item-total">Rs. {(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString()}</b>
                      </div>
                    ))}
                  </div>
                  <div className="account-history-facts">
                    <div><CalendarDays size={29} /><span>Order Date<b>{formatOrderDate(order.createdAt)}</b></span></div>
                    <div><Truck size={31} /><span>Shipping Date<b>{getOrderDeliveryDate(order) ? formatOrderDate(getOrderDeliveryDate(order)) : "Not confirmed"}</b></span></div>
                    <div><RefreshCw size={29} /><span>Quantity<b>{(order.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)}</b></span></div>
                    <div><Tag size={29} /><span>Order Status<b className={`account-history-status-text status-${order.status}`}>{order.status}</b></span></div>
                  </div>
                </div>
                <OrderTimeline order={order} />
                <div className="account-order-status-note"><Info size={23} /><span><b>Order Status</b><small>{orderStatusMessage(order.status)}</small></span></div>
                <Link className="account-history-track-link" to={order.orderId ? `/track-order/${encodeURIComponent(order.orderId)}` : "/track-order"}>View Tracking Details <Truck size={15} /></Link>
                </div>}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
