import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Package, Trash2, UserRound } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, firebaseReady } from "../firebase";
import { logout } from "../services/auth";
import { deleteCustomerOrder, watchCustomerOrders } from "../services/orders";
import { getOrderHistoryCutoff, isWithinOrderHistory } from "../utils/orderRetention";
import { formatOrderDate, getOrderDeliveryDate } from "../utils/orderDate";
import OrderDateBadge from "../components/OrderDateBadge";
import OrderPaymentSummary from "../components/OrderPaymentSummary";
import OrderProductLink from "../components/OrderProductLink";
import CopyOrderId from "../components/CopyOrderId";
import { friendlyError } from "../utils/friendlyError";
import { useConfirmation } from "../context/ConfirmationContext";

export default function Account() {
  const navigate = useNavigate();
  const confirm = useConfirmation();
  const [user, setUser] = useState(() => auth?.currentUser || null);
  const [authLoading, setAuthLoading] = useState(firebaseReady);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [deletingOrderId, setDeletingOrderId] = useState("");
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
      message: `Are you sure you want to permanently delete order ${order.orderId || order.id}? This will also remove it from the seller's records.`,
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

  const displayName = user.displayName || user.email?.split("@")[0] || "Fashion lover";

  return (
    <main className="section account-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>My Profile</b></div>
      <section className="account-profile">
        <div className="account-avatar"><UserRound size={22} /></div>
        <div className="account-profile-copy">
          <span className="eyebrow">MY PROFILE</span>
          <h1>Welcome, {displayName}</h1>
          <p>{user.email}</p>
        </div>
        <button type="button" className="outline-btn account-signout" onClick={signOut}>
          <LogOut size={14} /> Sign out
        </button>
      </section>

      <section className="account-orders">
        <div className="account-orders-heading">
          <div>
            <span className="eyebrow">MY ORDERS</span>
            <h2><Package size={19} /> Order History</h2>
          </div>
          <span>{retainedOrders.length} {retainedOrders.length === 1 ? "order" : "orders"} · Last 6 months</span>
        </div>
        {error && <p className="firebase-error" role="alert">{error}</p>}
        {ordersLoading ? (
          <p className="account-empty-message">Loading your orders…</p>
        ) : !retainedOrders.length ? (
          <div className="account-empty-message">
            <p>You have no previous orders yet.</p>
            <Link className="gold-btn" to="/shop">Order Now</Link>
          </div>
        ) : (
          <div className="account-order-list">
            {retainedOrders.map((order) => (
              <article className="account-order-card" key={order.id}>
                <div className="account-order-header">
                  <div>
                    <small>Tracking / Order ID</small>
                    <span className="account-order-id-line">
                      <strong>{order.orderId || `NBF-${order.id}`}</strong>
                      <CopyOrderId value={order.orderId || `NBF-${order.id}`} />
                    </span>
                  </div>
                  <div className="account-order-header-side">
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
                <OrderPaymentSummary order={order} className="account-order-payment-summary" />
                <div className="account-order-items">
                  {(order.items || []).map((item, index) => (
                    <div className="account-order-item" key={`${item.productId || item.name}-${index}`}>
                      <OrderProductLink item={item} className="account-order-item-link">
                        {item.image
                          ? <img src={item.image} alt={item.name} />
                          : <div className="account-order-item-placeholder">No image</div>}
                        <span>
                          <strong>{item.name}</strong>
                          <small>{[
                            item.size && `Size ${item.size}`,
                            item.color,
                            `Qty ${item.quantity}`,
                            `Delivery ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "to be confirmed"}`,
                          ].filter(Boolean).join(" · ")}</small>
                          {item.productId && <small className="order-product-link-hint">View ordered option</small>}
                        </span>
                      </OrderProductLink>
                      <b>Rs. {(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString()}</b>
                    </div>
                  ))}
                </div>
                <div className="account-order-footer">
                  <span>Cash on Delivery</span>
                  <div className="account-order-actions">
                    <Link className="outline-btn" to={`/track-order/${order.id}`}>Track Order</Link>
                    <button
                      type="button"
                      className="icon-btn account-order-delete"
                      aria-label={`Delete order ${order.orderId || order.id}`}
                      disabled={deletingOrderId === order.id}
                      onClick={() => deleteOrder(order)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
