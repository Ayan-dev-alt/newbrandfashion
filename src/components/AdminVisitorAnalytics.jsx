import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatOrderDate } from "../utils/orderDate";
import { friendlyError } from "../utils/friendlyError";
import { formatOrderId } from "../utils/orderId";
import { HISTORY_DAYS, watchVisitorSessions } from "../services/visitorAnalytics";

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_WINDOW_MS = 3 * 60 * 1000;

function getTimestampDate(timestamp) {
  const date = timestamp?.toDate?.();
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

function formatLastActive(timestamp) {
  const date = getTimestampDate(timestamp);
  return date ? date.toLocaleString() : "Date unavailable";
}

function getVisitorPageLabel(page) {
  if (!page) return "Unknown";
  if (page === "product") return "Product page";
  if (page === "track-order") return "Track Order";
  return page.charAt(0).toUpperCase() + page.slice(1);
}

export default function AdminVisitorAnalytics({
  mode,
  orders,
  ordersLoading,
  onOpenHistory,
  onBackToSettings,
}) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isHistory = mode === "history";
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const unsubscribe = watchVisitorSessions(
      (visitorSessions) => {
        if (active) {
          setSessions(visitorSessions);
          setLoading(false);
          setError("");
        }
      },
      (loadError) => {
        if (active) {
          setError(friendlyError(loadError, "Could not load visitor data."));
          setLoading(false);
        }
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const sevenDaysAgo = now - 7 * DAY_MS;
  const activeWindowStart = now - ACTIVE_WINDOW_MS;
  const conversionWindowStart = now - (isHistory ? HISTORY_DAYS : 7) * DAY_MS;
  const ordersByVisitor = new Map();
  orders.forEach((order) => {
    const createdAt = getTimestampDate(order.createdAt);
    if (
      order.visitorAnalyticsId
      && createdAt
      && createdAt.getTime() >= conversionWindowStart
      && !ordersByVisitor.has(order.visitorAnalyticsId)
    ) {
      ordersByVisitor.set(order.visitorAnalyticsId, order);
    }
  });
  const recentSessions = sessions.filter((session) => {
    const lastSeenAt = getTimestampDate(session.lastSeenAt);
    return lastSeenAt && lastSeenAt.getTime() >= sevenDaysAgo;
  });
  const recentOrders = orders.filter((order) => {
    const createdAt = getTimestampDate(order.createdAt);
    return createdAt && createdAt.getTime() >= sevenDaysAgo;
  });
  const browsingCount = recentSessions.filter((session) => !ordersByVisitor.has(session.id)).length;
  const cartActiveCount = recentSessions.filter((session) => Number(session.cartAdds) > 0).length;
  const activeNowCount = recentSessions.filter((session) => {
    const lastSeenAt = getTimestampDate(session.lastSeenAt);
    return lastSeenAt && lastSeenAt.getTime() >= activeWindowStart;
  }).length;
  const recentOrderVisitors = recentOrders.slice(0, 10);
  const listedSessions = isHistory ? sessions : recentSessions;

  return (
    <div className="admin-visitor-analytics">
      {isHistory ? (
        <div className="admin-visitor-heading">
          <div>
            <h2>Visitor Activity History</h2>
            <p>Anonymous browsing records retained for {HISTORY_DAYS} days.</p>
          </div>
          <button type="button" className="outline-btn" onClick={onBackToSettings}>Back to Settings</button>
        </div>
      ) : (
        <>
          <div className="admin-visitor-heading">
            <div>
              <h2>Store Visitors</h2>
              <p>Anonymous visitor activity and orders from the last 7 days.</p>
            </div>
            <button type="button" className="outline-btn" onClick={onOpenHistory}>
              View {HISTORY_DAYS}-day history
            </button>
          </div>
          <div className="stats admin-visitor-stats">
            <div><small>Active Now · 3 Min</small><strong>{loading ? "…" : activeNowCount}</strong></div>
            <div><small>Visitors · 7 Days</small><strong>{loading ? "…" : recentSessions.length}</strong></div>
            <div><small>Browsing · No Order</small><strong>{loading ? "…" : browsingCount}</strong></div>
            <div><small>Orders · 7 Days</small><strong>{ordersLoading ? "…" : recentOrders.length}</strong></div>
            <div><small>Visitors Who Added to Cart</small><strong>{loading ? "…" : cartActiveCount}</strong></div>
          </div>
        </>
      )}

      {error && <p className="firebase-error" role="alert">{error}</p>}

      {!isHistory && (
        <section className="admin-panel admin-visitor-orders">
          <h3>Recent Buyers · 7 Days</h3>
          {ordersLoading ? (
            <p>Loading recent orders…</p>
          ) : !recentOrderVisitors.length ? (
            <p>No orders in the last 7 days.</p>
          ) : (
            <div className="admin-visitor-orders-list">
              {recentOrderVisitors.map((order) => (
                <article className="admin-visitor-order" key={order.id}>
                  <span>
                    <Link to={`/admin/orders/${order.id}`}><strong>{order.customer?.name || "Customer"}</strong></Link>
                    <span className="admin-visitor-order-id"><small>{formatOrderId(order.orderId || order.id)}</small></span>
                  </span>
                  <OrderDateBadgeText date={order.createdAt} />
                  <b>Rs. {(Number(order.total) || 0).toLocaleString()}</b>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="admin-panel admin-visitor-session-panel">
        <h3>{isHistory ? `All Activity · ${HISTORY_DAYS} Days` : "Browsing Sessions · 7 Days"}</h3>
        {loading ? (
          <p>Loading visitor activity…</p>
        ) : !listedSessions.length ? (
          <p>No anonymous visitor activity recorded yet.</p>
        ) : (
          <div className="admin-visitor-session-list">
            {listedSessions.map((session) => {
              const placedOrder = ordersByVisitor.get(session.id);
              const lastSeenAt = getTimestampDate(session.lastSeenAt);
              const activeNow = lastSeenAt && lastSeenAt.getTime() >= activeWindowStart;
              return (
                <article className="admin-visitor-session" key={session.id}>
                  <div className="admin-visitor-session-id">
                    <strong>Visitor · {session.id.slice(0, 8)}</strong>
                    <small className={`admin-visitor-live-status${activeNow ? " is-active" : ""}`}>
                      {activeNow ? "● Active now" : "Inactive"}
                    </small>
                    <small>Last active · {formatLastActive(session.lastSeenAt)}</small>
                  </div>
                  <div className="admin-visitor-session-page">
                    <small>Last page</small>
                    <strong>{getVisitorPageLabel(session.lastPage)}</strong>
                  </div>
                  <div className="admin-visitor-session-metrics">
                    <span>{Number(session.pageViews) || 0} pages</span>
                    <span>{Number(session.productViews) || 0} products</span>
                    <span>{Number(session.cartAdds) || 0} cart adds</span>
                  </div>
                  <div className={`admin-visitor-session-status${placedOrder ? " has-order" : ""}`}>
                    {placedOrder ? (
                      <span className="admin-visitor-session-order-id">
                      <Link to={`/admin/orders/${placedOrder.id}`}>
                        Ordered · {formatOrderId(placedOrder.orderId || placedOrder.id)}
                      </Link>
                      </span>
                    ) : "Browsing · No order"}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function OrderDateBadgeText({ date }) {
  return <small className="admin-visitor-order-date">{formatOrderDate(date)}</small>;
}
