import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Eye,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Tags,
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "../firebase";
import { products, categories } from "../data/products";
import BrandLogo from "../components/BrandLogo";
import { logout } from "../services/auth";
import { listAdminOrders, updateOrderStatus } from "../services/orders";

const orderStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
const nav = [
  ["Dashboard", LayoutDashboard],
  ["Products", Package],
  ["Categories", Tags],
  ["Orders", ShoppingBag],
  ["Settings", Settings],
];

export default function Admin() {
  const [active, setActive] = useState("Dashboard");
  const [access, setAccess] = useState(firebaseReady ? "loading" : "unconfigured");
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [savingOrderId, setSavingOrderId] = useState("");
  const [error, setError] = useState("");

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
          setAccess(adminDocument.exists() && adminDocument.data().enabled === true
            ? "authorized"
            : "not-admin");
        }
      } catch (authError) {
        if (activeEffect) {
          setError(authError.message);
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

    listAdminOrders()
      .then((loadedOrders) => {
        if (activeEffect) setOrders(loadedOrders);
      })
      .catch((ordersError) => {
        if (activeEffect) setError(ordersError.message);
      })
      .finally(() => {
        if (activeEffect) setOrdersLoading(false);
      });

    return () => {
      activeEffect = false;
    };
  }, [access]);

  const handleLogout = async () => {
    setError("");
    try {
      await logout();
    } catch (logoutError) {
      setError(logoutError.message);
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
      setError(statusError.message);
    } finally {
      setSavingOrderId("");
    }
  };

  if (access !== "authorized") {
    const message = {
      loading: "Checking Firebase configuration…",
      unconfigured: "Add your Firebase web app settings to .env, then restart the app.",
      checking: "Checking admin access…",
      "signed-out": "Sign in with your admin account to open the dashboard.",
      "not-admin": "This account is not enabled as an admin yet.",
      error: error || "Could not verify Firebase admin access.",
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
        {access === "not-admin" && user && (
          <>
            <p className="admin-uid-label">Add this UID to the Firestore admins collection:</p>
            <code>{user.uid}</code>
            <p>Create document <code>admins/{user.uid}</code> with <code>enabled: true</code>.</p>
            <button className="outline-btn" onClick={handleLogout}>Sign out</button>
          </>
        )}
        {error && access !== "error" && <p className="firebase-error" role="alert">{error}</p>}
      </main>
    );
  }

  const totalRevenue = orders.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const customerCount = new Set(orders.map((order) => order.customer?.phone).filter(Boolean)).size;
  const filteredOrders = orders.filter((order) => {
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
            className={active === name ? "selected" : ""}
            onClick={() => setActive(name)}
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
        <h1>{active}</h1>
        {error && <p className="firebase-error" role="alert">{error}</p>}
        {active === "Dashboard" ? (
          <>
            <div className="stats">
              <div><small>Orders Loaded</small><strong>{ordersLoading ? "…" : orders.length}</strong></div>
              <div><small>Loaded Order Revenue</small><strong>Rs. {totalRevenue.toLocaleString()}</strong></div>
              <div><small>Customers Loaded</small><strong>{customerCount}</strong></div>
            </div>
            <div className="admin-panel">
              <h3>Recent Orders</h3>
              {ordersLoading ? (
                <p>Loading orders…</p>
              ) : (
                <table>
                  <thead>
                    <tr><th>Order ID</th><th>Customer</th><th>Total</th><th>Status</th><th>Date</th></tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 10).map((order) => (
                      <tr key={order.id}>
                        <td>{order.id.slice(0, 8)}</td>
                        <td>{order.customer?.name || "Guest"}</td>
                        <td>Rs. {(Number(order.total) || 0).toLocaleString()}</td>
                        <td><span className="pill">{order.status}</span></td>
                        <td>{order.createdAt?.toDate?.().toLocaleDateString() || "—"}</td>
                      </tr>
                    ))}
                    {!orders.length && <tr><td colSpan="5">No orders yet.</td></tr>}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : active === "Products" ? (
          <div className="admin-panel">
            <button className="gold-btn"><Plus size={15} /> Add Product</button>
            <table>
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Action</th></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category}</td>
                    <td>Rs. {product.price}</td>
                    <td><button className="outline-btn"><Eye size={14} /> View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : active === "Categories" ? (
          <div className="admin-panel">
            {categories.map((category) => (
              <p className="category-admin" key={category}>
                {category}<span>Active</span>
              </p>
            ))}
          </div>
        ) : active === "Orders" ? (
          <div className="admin-panel">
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
              <table>
                <thead>
                  <tr><th>Order ID</th><th>Customer</th><th>Products</th><th>Total</th><th>Payment</th><th>Date</th><th>Status</th><th>Details</th></tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <Fragment key={order.id}>
                      <tr>
                        <td>{order.orderId || order.id}</td>
                        <td>{order.customer?.name || "Guest"}<small className="admin-cell-subtitle">{order.customer?.phone}</small></td>
                        <td>{(order.items || []).reduce((count, item) => count + item.quantity, 0)}</td>
                        <td>Rs. {(Number(order.total) || 0).toLocaleString()}</td>
                        <td>COD</td>
                        <td>{order.createdAt?.toDate?.().toLocaleDateString() || "—"}</td>
                        <td>
                          <select
                            className={`order-status-select status-${order.status}`}
                            aria-label={`Status for ${order.orderId || order.id}`}
                            value={order.status}
                            disabled={savingOrderId === order.id}
                            onChange={(event) => changeOrderStatus(order, event.target.value)}
                          >
                            {orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                        </td>
                        <td>
                          <button
                            className="outline-btn order-detail-toggle"
                            onClick={() => setSelectedOrderId(selectedOrderId === order.id ? "" : order.id)}
                          >
                            {selectedOrderId === order.id ? "Hide" : "View"}
                          </button>
                        </td>
                      </tr>
                      {selectedOrderId === order.id && (
                        <tr className="order-detail-row">
                          <td colSpan="8">
                            <b>Delivery address:</b>{" "}
                            {[order.customer?.address, order.customer?.area, order.customer?.city, order.customer?.landmark]
                              .filter(Boolean).join(", ")}
                            {order.customer?.email && <><br /><b>Email:</b> {order.customer.email}</>}
                            <br /><b>Items:</b>{" "}
                            {(order.items || []).map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {!filteredOrders.length && <tr><td colSpan="8">No matching orders.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="admin-panel">
            <h3>Store Settings</h3>
            <p>Store name: New Brand Fashion</p>
            <p>Admin email: {import.meta.env.VITE_ADMIN_EMAIL || "Not configured"}</p>
            <p>Configure contact details and WhatsApp number in .env.</p>
          </div>
        )}
      </main>
    </div>
  );
}
