import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { recordVisitorHeartbeat, recordVisitorPage } from "../services/visitorAnalytics";

export default function VisitorTracker() {
  const { pathname } = useLocation();
  const lastTrackedPath = useRef("");

  useEffect(() => {
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    if (pathname.startsWith("/admin")) return;
    recordVisitorPage(pathname).catch((error) => {
      console.error("Could not record anonymous visitor activity.", error);
    });
  }, [pathname]);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return undefined;
    const heartbeat = () => {
      if (document.visibilityState !== "visible") return;
      recordVisitorHeartbeat().catch((error) => {
        console.error("Could not update anonymous visitor activity.", error);
      });
    };
    const intervalId = window.setInterval(heartbeat, 60_000);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, [pathname]);

  return null;
}
