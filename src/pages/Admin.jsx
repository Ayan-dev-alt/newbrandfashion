import { Fragment, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  Clock3,
  Download,
  ImagePlus,
  Printer,
  Trash2,
  LayoutDashboard,
  LogOut,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Tags,
  Users,
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "../firebase";
import BrandLogo from "../components/BrandLogo";
import OrderDateBadge from "../components/OrderDateBadge";
import OrderPaymentSummary from "../components/OrderPaymentSummary";
import OrderProductLink from "../components/OrderProductLink";
import PasswordInput from "../components/PasswordInput";
import AdminProducts from "../components/AdminProducts";
import AdminCategories from "../components/AdminCategories";
import AdminStories from "../components/AdminStories";
import AdminVisitorAnalytics from "../components/AdminVisitorAnalytics";
import {
  clearAdminPasswordVerified,
  changeCurrentUserPassword,
  isAdminPasswordVerified,
  logout,
  markAdminPasswordVerified,
  reauthenticateCurrentUser,
} from "../services/auth";
import {
  deleteAdminOrder,
  updateOrderAdvancePaid,
  updateOrderDeliveryDate,
  updateOrderStatus,
  watchAdminOrders,
} from "../services/orders";
import { getOrderHistoryCutoff, isWithinOrderHistory } from "../utils/orderRetention";
import { formatOrderDate, getOrderDeliveryDate } from "../utils/orderDate";
import { downloadOrderReceipt, printOrderReceipt } from "../utils/orderReceipt";
import { useConfirmation } from "../context/ConfirmationContext";
import { useDeliveryCharge } from "../context/DeliveryChargeContext";
import { saveDeliveryCharge } from "../services/deliveryCharges";
import { friendlyError } from "../utils/friendlyError";

const orderStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
const nav = [
  ["Dashboard", LayoutDashboard],
  ["Products", Package],
  ["Categories", Tags],
  ["Stories", ImagePlus],
  ["Orders", ShoppingBag],
  ["Visitors", Users],
  ["Settings", Settings],
];

function OrderStatusSelect({ order, saving, onChange }) {
  return (
    <select
      className={`order-status-select status-${order.status}`}
      aria-label={`Status for ${order.orderId || order.id}`}
      value={order.status}
      disabled={saving}
      onChange={(event) => onChange(event.target.value)}
    >
      {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
    </select>
  );
}

function getLocalDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getDateInputValue(timestamp) {
  if (typeof timestamp === "string" && /^\d{4}-\d{2}-\d{2}$/.test(timestamp)) return timestamp;
  const date = timestamp?.toDate?.() || (timestamp instanceof Date ? timestamp : null);
  if (!date || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function Admin() {
  const location = useLocation();
  const navigate = useNavigate();
  const confirm = useConfirmation();
  const { deliveryCharge } = useDeliveryCharge();
  const orderDetailId = location.pathname.match(/^\/admin\/orders\/([^/]+)\/?$/)?.[1] || "";
  const [active, setActive] = useState("Dashboard");
  const [access, setAccess] = useState(firebaseReady ? "loading" : "unconfigured");
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [savingOrderId, setSavingOrderId] = useState("");
  const [deletingOrderId, setDeletingOrderId] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminPasswordError, setAdminPasswordError] = useState("");
  const [verifyingAdminPassword, setVerifyingAdminPassword] = useState(false);
  const [deliveryDateDrafts, setDeliveryDateDrafts] = useState({});
  const [advanceDrafts, setAdvanceDrafts] = useState({});
  const [savingAdvanceOrderId, setSavingAdvanceOrderId] = useState("");
  const [slipAction, setSlipAction] = useState("");
  const [slipError, setSlipError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [deliveryChargeDraft, setDeliveryChargeDraft] = useState(String(deliveryCharge));
  const [savingDeliveryCharge, setSavingDeliveryCharge] = useState(false);
  const [deliveryChargeMessage, setDeliveryChargeMessage] = useState("");
  const [deliveryChargeError, setDeliveryChargeError] = useState("");

  useEffect(() => setDeliveryChargeDraft(String(deliveryCharge)), [deliveryCharge]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (access === "authorized" && active === "Settings") return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setPasswordSuccess("");
  }, [access, active]);

  useEffect(() => {
    if (access === "password-required") return;
    setAdminPassword("");
    setAdminPasswordError("");
  }, [access]);

  useEffect(() => {
    if (orderDetailId) {
      setActive("Orders");
      setSelectedOrderId("");
    }
  }, [orderDetailId]);

  useEffect(() => {
    if (!firebaseReady) return undefined;
    let activeEffect = true;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setError("");

      if (!currentUser) {
        setAccess("signed-out");
        return;
      }

      setAccess("checking");
      try {
        const adminDocument = await getDoc(doc(db, "admins", currentUser.uid));
        if (activeEffect) {
          if (!adminDocument.exists() || adminDocument.data().enabled !== true) {
            setAccess("not-admin");
            return;
          }
          setAccess(isAdminPasswordVerified(currentUser.uid) ? "authorized" : "password-required");
        }
      } catch (authError) {
        if (activeEffect) {
          setError(friendlyError(authError, "Could not check access."));
          setAccess("error");
        }
      }
    });

    return () => {
      activeEffect = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (access !== "authorized") return undefined;
    let activeEffect = true;
    setOrdersLoading(true);
    setError("");

    const unsubscribe = watchAdminOrders(
      (loadedOrders) => {
        if (activeEffect) {
          setOrders(loadedOrders);
          setOrdersLoading(false);
        }
      },
      (ordersError) => {
        if (activeEffect) {
          setError(friendlyError(ordersError, "Could not load orders."));
          setOrdersLoading(false);
        }
      },
    );

    return () => {
      activeEffect = false;
      unsubscribe();
    };
  }, [access]);

  const handleLogout = async () => {
    setError("");
    try {
      if (user?.uid) clearAdminPasswordVerified(user.uid);
      await logout();
    } catch (logoutError) {
      setError(friendlyError(logoutError, "Could not sign out."));
    }
  };

  const handleAdminPasswordSubmit = async (event) => {
    event.preventDefault();
    setAdminPasswordError("");
    setVerifyingAdminPassword(true);
    try {
      const verifiedUser = await reauthenticateCurrentUser(adminPassword);
      markAdminPasswordVerified(verifiedUser.uid);
      setAdminPassword("");
      setAccess("authorized");
    } catch (verificationError) {
      const message = verificationError.code === "auth/wrong-password"
        || verificationError.code === "auth/invalid-credential"
        || verificationError.code === "auth/invalid-login-credentials"
        ? "Password is incorrect."
        : friendlyError(verificationError, "Could not verify password.");
      setAdminPasswordError(message);
    } finally {
      setVerifyingAdminPassword(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Choose a new password different from your current password.");
      return;
    }

    setChangingPassword(true);
    try {
      await changeCurrentUserPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password changed.");
    } catch (passwordChangeError) {
      const message = passwordChangeError.code === "auth/wrong-password"
        || passwordChangeError.code === "auth/invalid-credential"
        || passwordChangeError.code === "auth/invalid-login-credentials"
        ? "Current password is incorrect."
        : passwordChangeError.code === "auth/weak-password"
          ? "New password must be at least 6 characters."
          : friendlyError(passwordChangeError, "Could not change password.");
      setPasswordError(message);
    } finally {
      setChangingPassword(false);
    }
  };

  const saveDeliveryChargeSetting = async (event) => {
    event.preventDefault();
    setSavingDeliveryCharge(true);
    setDeliveryChargeMessage("");
    setDeliveryChargeError("");
    try {
      await saveDeliveryCharge(deliveryChargeDraft);
      setDeliveryChargeMessage("Delivery charges saved and applied to checkout.");
    } catch (saveError) {
      setDeliveryChargeError(friendlyError(saveError, "Could not save delivery charges."));
    } finally {
      setSavingDeliveryCharge(false);
    }
  };

  const changeOrderStatus = async (order, status) => {
    setSavingOrderId(order.id);
    setError("");
    try {
      await updateOrderStatus(order.id, status);
      setOrders((currentOrders) => currentOrders.map((currentOrder) => (
        currentOrder.id === order.id ? { ...currentOrder, status } : currentOrder
      )));
    } catch (statusError) {
      setError(friendlyError(statusError, "Could not update order."));
    } finally {
      setSavingOrderId("");
    }
  };

  const saveDeliveryDate = async (order) => {
    const deliveryDate = deliveryDateDrafts[order.id]
      ?? getDateInputValue(order.promisedDeliveryAt || order.deliveryDate);
    if (!deliveryDate) {
      setError("Choose a delivery date before saving.");
      return;
    }

    setSavingOrderId(order.id);
    setError("");
    try {
      const promisedDeliveryAt = await updateOrderDeliveryDate(order.id, deliveryDate);
      setOrders((currentOrders) => currentOrders.map((currentOrder) => (
        currentOrder.id === order.id ? { ...currentOrder, promisedDeliveryAt } : currentOrder
      )));
      setDeliveryDateDrafts((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    } catch (dateError) {
      setError(friendlyError(dateError, "Could not save delivery date."));
    } finally {
      setSavingOrderId("");
    }
  };

  const saveOrderAdvance = async (event, order) => {
    event.preventDefault();
    const amountText = advanceDrafts[order.id] ?? String(order.advancePaid ?? 0);
    const advancePaid = Number(amountText);
    const total = Number(order.total) || 0;
    if (
      amountText.trim() === ""
      || !Number.isInteger(advancePaid)
      || advancePaid < 0
      || advancePaid > total
    ) {
      setError(`Enter an advance amount from Rs. 0 to Rs. ${total.toLocaleString()} in whole rupees.`);
      return;
    }

    setSavingAdvanceOrderId(order.id);
    setError("");
    try {
      await updateOrderAdvancePaid(order.id, advancePaid);
      setOrders((currentOrders) => currentOrders.map((currentOrder) => (
        currentOrder.id === order.id
          ? { ...currentOrder, advancePaid, advanceConfirmed: true }
          : currentOrder
      )));
      setAdvanceDrafts((currentDrafts) => {
        const nextDrafts = { ...currentDrafts };
        delete nextDrafts[order.id];
        return nextDrafts;
      });
    } catch (advanceError) {
      setError(friendlyError(advanceError, "Could not save payment."));
    } finally {
      setSavingAdvanceOrderId("");
    }
  };

  const runOrderSlipAction = async (order, action) => {
    setSlipError("");
    setSlipAction(action);
    try {
      await (action === "print" ? printOrderReceipt(order) : downloadOrderReceipt(order));
    } catch (actionError) {
      setSlipError(friendlyError(actionError, "Could not prepare order slip."));
    } finally {
      setSlipAction("");
    }
  };

  const deleteOrder = async (order) => {
    const shouldDelete = await confirm({
      title: "Delete order?",
      message: `Are you sure you want to permanently delete order ${order.orderId || order.id}? This cannot be undone.`,
      confirmLabel: "Delete order",
    });
    if (!shouldDelete) return;
    setDeletingOrderId(order.id);
    setError("");
    try {
      await deleteAdminOrder(order.id);
      setOrders((currentOrders) => currentOrders.filter((item) => item.id !== order.id));
      if (selectedOrderId === order.id) setSelectedOrderId("");
      if (orderDetailId === order.id) navigate("/admin");
    } catch (deleteError) {
      setError(friendlyError(deleteError, "Could not delete order."));
    } finally {
      setDeletingOrderId("");
    }
  };

  if (access !== "authorized") {
    const message = {
      loading: "Loading…",
      unconfigured: "Setup is incomplete. Contact support.",
      checking: "Checking admin access…",
      "signed-out": "Sign in to continue.",
      "not-admin": "This account has no admin access.",
      "password-required": "Enter your admin password to continue.",
      error: error || "Could not check access.",
    }[access];

    return (
      <main className="admin-access">
        <BrandLogo className="admin-access-logo" />
        <h1>Admin Dashboard</h1>
        <p>{message}</p>
        {access === "signed-out" && (
          <Link className="gold-btn" to="/login" state={{ returnTo: "/admin" }}>
            Sign in
          </Link>
        )}
        {access === "password-required" && (
          <form className="admin-password-form" onSubmit={handleAdminPasswordSubmit}>
            <div className="password-field">
              <label htmlFor="admin-access-password">Admin password</label>
              <PasswordInput
                id="admin-access-password"
                autoComplete="current-password"
                required
                value={adminPassword}
                disabled={verifyingAdminPassword}
                onChange={(event) => setAdminPassword(event.target.value)}
              />
            </div>
            {adminPasswordError && <p className="firebase-error" role="alert">{adminPasswordError}</p>}
            <button type="submit" className="gold-btn" disabled={verifyingAdminPassword}>
              {verifyingAdminPassword ? "Verifying…" : "Continue to admin"}
            </button>
          </form>
        )}
        {access === "not-admin" && user && (
          <>
            <p className="admin-uid-label">Ask the store owner to grant admin access.</p>
            <button className="outline-btn" onClick={handleLogout}>Sign out</button>
          </>
        )}
        {error && access !== "error" && <p className="firebase-error" role="alert">{error}</p>}
      </main>
    );
  }

  const orderHistoryCutoff = getOrderHistoryCutoff();
  const retainedOrders = orders.filter((order) => isWithinOrderHistory(order, orderHistoryCutoff));
  const orderDetail = orderDetailId
    ? retainedOrders.find((order) => order.id === orderDetailId)
    : null;
  const totalRevenue = retainedOrders
    .filter((order) => order.status === "delivered")
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const customerCount = new Set(retainedOrders.map((order) => order.customer?.phone).filter(Boolean)).size;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const salesDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 6 + index);
    const key = getLocalDateKey(date);
    return { date, key, total: 0, orderCount: 0 };
  });
  const salesDaysByKey = new Map(salesDays.map((day) => [day.key, day]));
  retainedOrders.forEach((order) => {
    if (order.status !== "delivered") return;
    const saleDate = order.deliveredAt?.toDate?.() || order.createdAt?.toDate?.();
    if (!(saleDate instanceof Date) || Number.isNaN(saleDate.getTime())) return;
    const key = getLocalDateKey(saleDate);
    const day = salesDaysByKey.get(key);
    if (!day) return;
    day.total += Number(order.total) || 0;
    day.orderCount += 1;
  });
  const weeklySales = salesDays.reduce((sum, day) => sum + day.total, 0);
  const maxDailySales = Math.max(1, ...salesDays.map((day) => day.total));
  const recentDayKeys = new Set(salesDays.map((day) => day.key));
  const cancelledOrderCount = retainedOrders.filter((order) => {
    if (order.status !== "cancelled") return false;
    const cancelledDate = order.cancelledAt?.toDate?.() || order.createdAt?.toDate?.();
    return cancelledDate instanceof Date && recentDayKeys.has(getLocalDateKey(cancelledDate));
  }).length;
  const lateOrders = retainedOrders.filter((order) => {
    if (["delivered", "cancelled"].includes(order.status)) return false;
    const promisedDate = getOrderDeliveryDate(order);
    return promisedDate instanceof Date && promisedDate.getTime() < now;
  });
  const maxStatusCount = Math.max(1, cancelledOrderCount, lateOrders.length);
  const filteredOrders = retainedOrders.filter((order) => {
    const searchText = [
      order.orderId,
      order.id,
      order.customer?.name,
      order.customer?.phone,
      ...((order.items || []).map((item) => item.name)),
    ].join(" ").toLowerCase();
    return searchText.includes(orderSearch.trim().toLowerCase())
      && (statusFilter === "all" || order.status === statusFilter);
  });

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <div className="brand admin-brand">
          <BrandLogo className="admin-brand-logo" />
          <small>ADMIN PANEL</small>
        </div>
        {nav.map(([name, Icon]) => (
          <button
            className={(orderDetailId
              ? name === "Orders"
              : active === name || (active === "Visitor History" && name === "Settings")) ? "selected" : ""}
            onClick={() => {
              setActive(name);
              if (orderDetailId) navigate("/admin");
            }}
            key={name}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
        <button className="logout" onClick={handleLogout}>
          <LogOut size={17} />
          Logout
        </button>
      </aside>
      <main className="admin-main">
        <div className="admin-top">
          {user?.email || "Admin"} <span>●</span>
        </div>
        <h1>{orderDetailId ? "Order Details" : active === "Visitor History" ? "Visitor History" : active}</h1>
        {error && <p className="firebase-error" role="alert">{error}</p>}
        {orderDetailId ? (
          <div className="admin-panel admin-order-detail-page">
            <Link className="outline-btn" to="/admin" onClick={() => setActive("Orders")}>
              ← Back to Orders
            </Link>
            {ordersLoading ? (
              <p>Loading order details…</p>
            ) : !orderDetail ? (
              <p>Order not found in the last 6 months.</p>
            ) : (
              <>
                <div className="admin-order-detail-heading">
                  <div>
                    <small>Order ID</small>
                    <h2>{orderDetail.orderId || orderDetail.id}</h2>
                  </div>
                  <div className="admin-order-detail-heading-side">
                    <OrderDateBadge date={orderDetail.createdAt} className="order-date-highlight--compact" />
                    <span className={`order-status status-${orderDetail.status}`}>{orderDetail.status}</span>
                  </div>
                </div>
                <div className="admin-order-detail-grid">
                  <section>
                    <h3>Customer & Delivery</h3>
                    <p><b>{orderDetail.customer?.name || "Customer"}</b></p>
                    <p>{orderDetail.customer?.phone}</p>
                    {orderDetail.customer?.email && <p>{orderDetail.customer.email}</p>}
                    <p>{[
                      orderDetail.customer?.address,
                      orderDetail.customer?.area,
                      orderDetail.customer?.city,
                      orderDetail.customer?.landmark && `Landmark: ${orderDetail.customer.landmark}`,
                    ].filter(Boolean).join(", ")}</p>
                    <p>Payment: {orderDetail.paymentMethod === "cod" ? "Cash on Delivery" : orderDetail.paymentMethod || "Cash on Delivery"}</p>
                    <OrderDateBadge
                      date={getOrderDeliveryDate(orderDetail)}
                      label="DELIVERY DATE"
                      fallback="To be confirmed"
                      className="order-date-highlight--compact"
                    />
                  </section>
                  <section>
                    <h3>Order Status</h3>
                    <select
                      className={`order-status-select status-${orderDetail.status}`}
                      aria-label={`Status for ${orderDetail.orderId || orderDetail.id}`}
                      value={orderDetail.status}
                      disabled={savingOrderId === orderDetail.id}
                      onChange={(event) => changeOrderStatus(orderDetail, event.target.value)}
                    >
                      {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                    {orderDetail.status !== "delivered" && orderDetail.status !== "cancelled" && (
                      <div className="promised-delivery-control">
                        <label>
                          <CalendarDays size={14} />
                          Delivery date
                          <input
                            type="date"
                            value={deliveryDateDrafts[orderDetail.id] ?? getDateInputValue(orderDetail.promisedDeliveryAt || orderDetail.deliveryDate)}
                            onChange={(event) => setDeliveryDateDrafts((current) => ({
                              ...current,
                              [orderDetail.id]: event.target.value,
                            }))}
                          />
                        </label>
                        <button
                          type="button"
                          className="outline-btn"
                          disabled={savingOrderId === orderDetail.id}
                          onClick={() => saveDeliveryDate(orderDetail)}
                        >
                          {savingOrderId === orderDetail.id ? "Saving..." : "Save date"}
                        </button>
                      </div>
                    )}
                    <form
                      className="admin-advance-form"
                      onSubmit={(event) => saveOrderAdvance(event, orderDetail)}
                    >
                      <h3>Advance payment</h3>
                      <p>After confirming an advance on WhatsApp, enter the total amount received so far.</p>
                      <label>
                        Advance received (Rs.)
                        <input
                          type="number"
                          min="0"
                          max={Number(orderDetail.total) || 0}
                          step="1"
                          required
                          value={advanceDrafts[orderDetail.id] ?? String(orderDetail.advancePaid ?? 0)}
                          disabled={savingAdvanceOrderId === orderDetail.id}
                          onChange={(event) => setAdvanceDrafts((current) => ({
                            ...current,
                            [orderDetail.id]: event.target.value,
                          }))}
                        />
                      </label>
                      <button
                        type="submit"
                        className="outline-btn"
                        disabled={savingAdvanceOrderId === orderDetail.id}
                      >
                        {savingAdvanceOrderId === orderDetail.id ? "Saving advance…" : "Save advance"}
                      </button>
                    </form>
                  </section>
                </div>
                <section className="admin-order-products">
                  <h3>Items</h3>
                  {(orderDetail.items || []).map((item, index) => (
                    <article className="admin-order-product" key={`${item.productId}-${index}`}>
                      <OrderProductLink item={item} className="admin-order-product-link">
                        {item.image
                          ? <img src={item.image} alt={item.name} />
                          : <div className="admin-order-product-placeholder">No image</div>}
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
                      <b>Rs. {(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString()}</b>
                    </article>
                  ))}
                  <div className="admin-order-detail-total">
                    <span>Total Amount · Cash on Delivery</span>
                    <strong>Rs. {Number(orderDetail.total || 0).toLocaleString()}</strong>
                  </div>
                </section>
                <OrderPaymentSummary order={orderDetail} className="admin-order-payment-summary" />
                <div className="admin-order-slip-actions">
                  <button
                    type="button"
                    className="outline-btn"
                    disabled={Boolean(slipAction)}
                    onClick={() => runOrderSlipAction(orderDetail, "print")}
                  >
                    <Printer size={15} />
                    {slipAction === "print" ? "Preparing slip…" : "Print Slip"}
                  </button>
                  <button
                    type="button"
                    className="gold-btn"
                    disabled={Boolean(slipAction)}
                    onClick={() => runOrderSlipAction(orderDetail, "download")}
                  >
                    <Download size={15} />
                    {slipAction === "download" ? "Preparing PDF…" : "Download Slip"}
                  </button>
                  {slipError && <p className="firebase-error" role="alert">{slipError}</p>}
                </div>
                <button
                  type="button"
                  className="outline-btn admin-order-delete"
                  disabled={deletingOrderId === orderDetail.id}
                  onClick={() => deleteOrder(orderDetail)}
                >
                  <Trash2 size={15} /> Delete Order
                </button>
              </>
            )}
          </div>
        ) : active === "Dashboard" ? (
          <>
            <div className="stats">
              <div><small>Orders · Last 6 Months</small><strong>{ordersLoading ? "…" : retainedOrders.length}</strong></div>
              <div><small>Delivered Revenue · Last 6 Months</small><strong>Rs. {totalRevenue.toLocaleString()}</strong></div>
              <div><small>Customers Loaded</small><strong>{customerCount}</strong></div>
            </div>
            <div className="admin-charts-grid">
              <section className="admin-panel sales-chart-panel" aria-labelledby="sales-chart-title">
                <div className="sales-chart-heading">
                  <div>
                    <h3 id="sales-chart-title">Delivered Sales — Last 7 Days</h3>
                    <small>Updates live when order statuses change</small>
                  </div>
                  <strong>Rs. {weeklySales.toLocaleString()}</strong>
                </div>
                {ordersLoading ? <p>Loading sales…</p> : (
                  <div className="sales-chart" role="img" aria-label={`Delivered sales for the last seven days: Rs. ${weeklySales.toLocaleString()}`}>
                    {salesDays.map((day) => (
                      <div className="sales-chart-day" key={day.key} title={`${day.date.toLocaleDateString()}: Rs. ${day.total.toLocaleString()}, ${day.orderCount} orders`}>
                        <strong>{day.total ? `Rs. ${day.total.toLocaleString()}` : "—"}</strong>
                        <div className="sales-chart-bar-track">
                          <span style={{ height: `${Math.max(4, (day.total / maxDailySales) * 100)}%` }} />
                        </div>
                        <small>{day.date.toLocaleDateString(undefined, { weekday: "short" })}</small>
                        <small>{day.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <section className="admin-panel order-status-chart" aria-labelledby="order-status-chart-title">
                <div className="sales-chart-heading">
                  <div>
                    <h3 id="order-status-chart-title">Order Alerts</h3>
                    <small>Cancelled: last 7 days · Late: overdue open orders</small>
                  </div>
                </div>
                {ordersLoading ? <p>Loading orders…</p> : (
                  <div className="order-alert-list">
                    <div className="order-alert-item">
                      <div><span><AlertTriangle size={14} /> Cancelled</span><strong>{cancelledOrderCount}</strong></div>
                      <div className="order-alert-track"><span className="cancelled-bar" style={{ width: `${(cancelledOrderCount / maxStatusCount) * 100}%` }} /></div>
                    </div>
                    <div className="order-alert-item">
                      <div><span><Clock3 size={14} /> Late</span><strong>{lateOrders.length}</strong></div>
                      <div className="order-alert-track"><span className="late-bar" style={{ width: `${(lateOrders.length / maxStatusCount) * 100}%` }} /></div>
                    </div>
                  </div>
                )}
              </section>
            </div>
            <div className="admin-panel admin-recent-orders-panel">
              <h3>Recent Orders</h3>
              {ordersLoading ? (
                <p>Loading orders…</p>
              ) : (
                <table className="admin-mobile-orders-table admin-recent-orders-table">
                  <thead>
                    <tr><th>Order ID</th><th>Customer</th><th>Total</th><th>Status</th><th>Date</th><th>Delete</th></tr>
                  </thead>
                  <tbody>
                    {retainedOrders.slice(0, 10).map((order) => (
                      <tr key={order.id}>
                        <td data-label="Order ID">
                          <div className="admin-order-id-cell">
                            <Link className="admin-order-thumbnail-link" to={`/admin/orders/${order.id}`} aria-label={`Open order ${order.orderId || order.id}`}>
                              {order.items?.[0]?.image
                                ? <img src={order.items[0].image} alt="" />
                                : <span className="admin-order-thumbnail-placeholder">No photo</span>}
                              <span>{order.orderId || order.id.slice(0, 8)}</span>
                            </Link>
                          </div>
                        </td>
                        <td data-label="Name">{order.customer?.name || "Guest"}</td>
                        <td data-label="Total">
                          <span>Rs. {(Number(order.total) || 0).toLocaleString()}</span>
                          <small className="admin-cell-subtitle">Delivery: Rs. {(Number(order.deliveryCharge) || 0).toLocaleString()}</small>
                        </td>
                        <td data-label="Status"><span className="pill">{order.status}</span></td>
                        <td className="admin-order-date-cell" data-label="Date"><OrderDateBadge date={order.createdAt} className="order-date-highlight--compact" /></td>
                        <td data-label="Delete">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete order ${order.orderId || order.id}`}
                            disabled={deletingOrderId === order.id}
                            onClick={() => deleteOrder(order)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!retainedOrders.length && <tr className="admin-table-empty-row"><td colSpan="6">No orders from the last 6 months.</td></tr>}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : active === "Products" ? (
          <div className="admin-panel">
            <AdminProducts />
          </div>
        ) : active === "Categories" ? (
          <div className="admin-panel"><AdminCategories /></div>
        ) : active === "Stories" ? (
          <div className="admin-panel"><AdminStories /></div>
        ) : active === "Visitors" ? (
          <AdminVisitorAnalytics
            mode="recent"
            orders={retainedOrders}
            ordersLoading={ordersLoading}
            onOpenHistory={() => setActive("Visitor History")}
          />
        ) : active === "Visitor History" ? (
          <AdminVisitorAnalytics
            mode="history"
            orders={retainedOrders}
            ordersLoading={ordersLoading}
            onBackToSettings={() => setActive("Settings")}
          />
        ) : active === "Orders" ? (
          <div className="admin-panel admin-orders-panel">
            <h3>Orders</h3>
            <div className="orders-toolbar">
              <label className="admin-search">
                <Search size={15} />
                <input
                  aria-label="Search orders"
                  placeholder="Search by Order ID or customer..."
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                />
              </label>
              <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="all">All statuses</option>
                {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </div>
            {ordersLoading ? (
              <p>Loading orders…</p>
            ) : (
              <table className="admin-mobile-orders-table admin-orders-table">
                <thead>
                  <tr><th>Order ID</th><th>Customer</th><th>Products</th><th>Total</th><th>Payment</th><th>Date</th><th>Status</th><th>Details</th><th>Delete</th></tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <Fragment key={order.id}>
                      <tr>
                        <td data-label="Order ID">
                          <div className="admin-order-id-cell">
                            <Link className="admin-order-thumbnail-link" to={`/admin/orders/${order.id}`} aria-label={`Open order ${order.orderId || order.id}`}>
                              {order.items?.[0]?.image
                                ? <img src={order.items[0].image} alt="" />
                                : <span className="admin-order-thumbnail-placeholder">No photo</span>}
                              <span>{order.orderId || order.id}</span>
                            </Link>
                          </div>
                        </td>
                        <td data-label="Name">
                          {order.customer?.name || "Guest"}
                          <small className="admin-cell-subtitle">{order.customer?.phone}</small>
                          <small className="admin-cell-mobile-meta">
                            {(order.items || []).reduce((count, item) => count + item.quantity, 0)} items · COD
                          </small>
                        </td>
                        <td data-label="Products">{(order.items || []).reduce((count, item) => count + item.quantity, 0)}</td>
                        <td data-label="Total">
                          <span>Rs. {(Number(order.total) || 0).toLocaleString()}</span>
                          <small className="admin-cell-subtitle">Delivery: Rs. {(Number(order.deliveryCharge) || 0).toLocaleString()}</small>
                          <div className="admin-mobile-total-status">
                            <span>Status</span>
                            <OrderStatusSelect
                              order={order}
                              saving={savingOrderId === order.id}
                              onChange={(status) => changeOrderStatus(order, status)}
                            />
                          </div>
                        </td>
                        <td data-label="Payment">COD</td>
                        <td className="admin-order-date-cell" data-label="Date"><OrderDateBadge date={order.createdAt} className="order-date-highlight--compact" /></td>
                        <td data-label="Status" className="admin-desktop-order-status">
                          <OrderStatusSelect
                            order={order}
                            saving={savingOrderId === order.id}
                            onChange={(status) => changeOrderStatus(order, status)}
                          />
                        </td>
                        <td data-label="Details">
                          <button
                            type="button"
                            className="outline-btn order-detail-toggle"
                            onClick={() => setSelectedOrderId(selectedOrderId === order.id ? "" : order.id)}
                          >
                            {selectedOrderId === order.id ? "Hide" : "View"}
                          </button>
                        </td>
                        <td data-label="Delete">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete order ${order.orderId || order.id}`}
                            disabled={deletingOrderId === order.id}
                            onClick={() => deleteOrder(order)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                      {selectedOrderId === order.id && (
                        <tr className="order-detail-row">
                          <td colSpan="9">
                            {order.status !== "delivered" && order.status !== "cancelled" && (
                              <div className="promised-delivery-control">
                                <label>
                                  <CalendarDays size={14} />
                                  Delivery date
                                  <input
                                    type="date"
                                    value={deliveryDateDrafts[order.id] ?? getDateInputValue(order.promisedDeliveryAt || order.deliveryDate)}
                                    onChange={(event) => setDeliveryDateDrafts((current) => ({
                                      ...current,
                                      [order.id]: event.target.value,
                                    }))}
                                  />
                                </label>
                                <button
                                  type="button"
                                  className="outline-btn"
                                  disabled={savingOrderId === order.id}
                                  onClick={() => saveDeliveryDate(order)}
                                >
                                  {savingOrderId === order.id ? "Saving..." : "Save date"}
                                </button>
                              </div>
                            )}
                            <b>Delivery address:</b>{" "}
                            {[order.customer?.address, order.customer?.area, order.customer?.city, order.customer?.landmark]
                              .filter(Boolean).join(", ")}
                            {order.customer?.email && <><br /><b>Email:</b> {order.customer.email}</>}
                            <br /><b>Items:</b>{" "}
                            {(order.items || []).map((item) => (
                              `${item.name}${item.size ? ` (Size ${item.size})` : ""}${item.color ? ` (Color ${item.color})` : ""} × ${item.quantity} · Delivery ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "to be confirmed"}`
                            )).join(", ")}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {!filteredOrders.length && <tr className="admin-table-empty-row"><td colSpan="9">No matching orders from the last 6 months.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="admin-panel admin-settings-panel">
            <h3>Store Settings</h3>
            <form className="admin-delivery-charge-form" onSubmit={saveDeliveryChargeSetting}>
              <h3>Delivery Charges</h3>
              <p>This amount is added to each checkout and included in the final order total.</p>
              <label htmlFor="admin-delivery-charge">Delivery charge (Rs.)</label>
              <div className="admin-delivery-charge-control">
                <input
                  id="admin-delivery-charge"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  required
                  value={deliveryChargeDraft}
                  disabled={savingDeliveryCharge}
                  onChange={(event) => setDeliveryChargeDraft(event.target.value)}
                />
                <button className="gold-btn" type="submit" disabled={savingDeliveryCharge}>
                  {savingDeliveryCharge ? "Saving…" : "Save charges"}
                </button>
              </div>
              {deliveryChargeError && <p className="firebase-error" role="alert">{deliveryChargeError}</p>}
              {deliveryChargeMessage && <p className="admin-password-success" role="status">{deliveryChargeMessage}</p>}
            </form>
            <p>Store name: New Brand Fashion</p>
            <p>Admin email: {import.meta.env.VITE_ADMIN_EMAIL || "Unavailable"}</p>
            <p>Order history retention: 6 months for buyers and sellers.</p>
            <p>Orders older than 6 months are permanently deleted daily.</p>
            <p>Anonymous visitor activity is shown for 7 days and retained for 90 days.</p>
            <button type="button" className="outline-btn" onClick={() => setActive("Visitor History")}>
              Open 90-day visitor history
            </button>
            <p>Contact support to update store details.</p>
            <form className="admin-password-form" onSubmit={handlePasswordChange}>
              <h3>Change admin password</h3>
              <p>Verify your current password, then enter and confirm your new password.</p>
              <div className="password-field">
                <label htmlFor="admin-current-password">Current password</label>
                <PasswordInput
                  id="admin-current-password"
                  autoComplete="current-password"
                  disabled={changingPassword}
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </div>
              <div className="password-field">
                <label htmlFor="admin-new-password">New password</label>
                <PasswordInput
                  id="admin-new-password"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={changingPassword}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </div>
              <div className="password-field">
                <label htmlFor="admin-confirm-password">Confirm new password</label>
                <PasswordInput
                  id="admin-confirm-password"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={changingPassword}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>
              {passwordError && <p className="firebase-error" role="alert">{passwordError}</p>}
              {passwordSuccess && <p className="admin-password-success" role="status">{passwordSuccess}</p>}
              <button type="submit" className="gold-btn" disabled={changingPassword}>
                {changingPassword ? "Changing password…" : "Change password"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
