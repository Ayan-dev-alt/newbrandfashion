import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

const SAFE_ERROR_MESSAGE = "Something went wrong. Please try again.";
const SUCCESS_MESSAGE_SELECTORS = [
  ".admin-story-message[role='status']",
  ".admin-password-success[role='status']",
  ".status[role='status']",
  ".newsletter-message[role='status']",
].join(",");

export default function GlobalErrorToast() {
  const [notice, setNotice] = useState(null);
  const timeoutRef = useRef(null);
  const lastNoticeRef = useRef({ key: "", at: 0 });

  useEffect(() => {
    const showNotice = (type, text) => {
      const now = Date.now();
      const key = `${type}:${text}`;
      if (key === lastNoticeRef.current.key && now - lastNoticeRef.current.at < 1200) return;
      lastNoticeRef.current = { key, at: now };
      setNotice({ type, text });
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setNotice(null), 5000);

      const sound = new Audio(type === "error" ? "/error-sound.mp3" : "/notification.mp3");
      sound.volume = 0.65;
      sound.play().catch(() => {});
    };

    const showError = (text = SAFE_ERROR_MESSAGE) => {
      const message = String(text || "").trim();
      showNotice("error", message && message.length <= 300 ? message : SAFE_ERROR_MESSAGE);
    };
    const scanMessages = () => {
      document.querySelectorAll(".firebase-error[role='alert']").forEach((element) => {
        const text = element.textContent?.trim();
        if (!text) {
          delete element.dataset.globalErrorNotice;
          return;
        }
        if (element.dataset.globalErrorNotice === text) return;
        element.dataset.globalErrorNotice = text;
        element.setAttribute("aria-hidden", "true");
        showError(text);
      });

      document.querySelectorAll(SUCCESS_MESSAGE_SELECTORS).forEach((element) => {
        const text = element.textContent?.trim();
        if (!text) {
          delete element.dataset.globalSuccessNotice;
          return;
        }
        if (element.dataset.globalSuccessNotice === text) return;
        element.dataset.globalSuccessNotice = text;
        element.setAttribute("aria-hidden", "true");
        showNotice("success", text);
      });
    };

    const observer = new MutationObserver(scanMessages);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    scanMessages();

    const handleUnexpectedError = (event) => {
      const reason = event?.reason;
      const message = reason?.message || (typeof reason === "string" ? reason : event?.message);
      showError(message || SAFE_ERROR_MESSAGE);
    };
    window.addEventListener("error", handleUnexpectedError);
    window.addEventListener("unhandledrejection", handleUnexpectedError);
    return () => {
      observer.disconnect();
      window.removeEventListener("error", handleUnexpectedError);
      window.removeEventListener("unhandledrejection", handleUnexpectedError);
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!notice) return null;
  const isError = notice.type === "error";
  return (
    <div className={`global-notice-toast${isError ? " is-error" : " is-success"}`} role={isError ? "alert" : "status"} aria-live={isError ? "assertive" : "polite"}>
      {isError ? <AlertCircle size={21} aria-hidden="true" /> : <CheckCircle2 size={21} aria-hidden="true" />}
      <span>{notice.text}</span>
      <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
