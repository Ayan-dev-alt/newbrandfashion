import { useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";

const SAFE_ERROR_MESSAGE = "Something went wrong. Please try again.";

export default function GlobalErrorToast() {
  const [message, setMessage] = useState("");
  const timeoutRef = useRef(null);
  const lastNoticeRef = useRef({ message: "", at: 0 });

  useEffect(() => {
    const showError = () => {
      const cleaned = SAFE_ERROR_MESSAGE;
      const now = Date.now();
      if (cleaned === lastNoticeRef.current.message && now - lastNoticeRef.current.at < 1200) return;
      lastNoticeRef.current = { message: cleaned, at: now };
      setMessage(cleaned);
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setMessage(""), 5000);

      const sound = new Audio("/error-sound.mp3");
      sound.volume = 0.65;
      sound.play().catch(() => {});
    };

    const scanErrorMessages = () => {
      document.querySelectorAll(".firebase-error[role='alert']").forEach((element) => {
        const text = element.textContent?.trim();
        if (!text) {
          delete element.dataset.globalErrorNotice;
          return;
        }
        if (element.dataset.globalErrorNotice === text) return;
        element.dataset.globalErrorNotice = text;
        element.setAttribute("aria-hidden", "true");
        showError();
      });
    };

    const observer = new MutationObserver(scanErrorMessages);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    scanErrorMessages();

    const handleUnexpectedError = () => showError();
    window.addEventListener("error", handleUnexpectedError);
    window.addEventListener("unhandledrejection", handleUnexpectedError);
    return () => {
      observer.disconnect();
      window.removeEventListener("error", handleUnexpectedError);
      window.removeEventListener("unhandledrejection", handleUnexpectedError);
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!message) return null;
  return (
    <div className="global-error-toast" role="alert" aria-live="assertive">
      <AlertCircle size={21} aria-hidden="true" />
      <span>{message}</span>
      <button type="button" onClick={() => setMessage("")} aria-label="Dismiss error">
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
