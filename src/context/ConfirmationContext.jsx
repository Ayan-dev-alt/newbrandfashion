import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

const ConfirmationContext = createContext(null);

export function ConfirmationProvider({ children }) {
  const [confirmation, setConfirmation] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolverRef.current?.(false);
    resolverRef.current = resolve;
    setConfirmation({
      title: options.title || "Are you sure?",
      message: options.message,
      confirmLabel: options.confirmLabel || "Yes, continue",
      cancelLabel: options.cancelLabel || "Cancel",
    });
  }), []);

  const settle = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmation(null);
    resolve?.(result);
  }, []);

  useEffect(() => {
    if (!confirmation) return undefined;
    const sound = new Audio("/notification.mp3");
    sound.volume = 0.65;
    sound.play().catch(() => {});
    const closeOnEscape = (event) => {
      if (event.key === "Escape") settle(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [confirmation, settle]);

  return (
    <ConfirmationContext.Provider value={confirm}>
      {children}
      {confirmation && (
        <div
          className="confirm-prompt-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) settle(false);
          }}
        >
          <section
            className="confirm-prompt"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-prompt-title"
            aria-describedby="confirm-prompt-description"
          >
            <span className="confirm-prompt-icon" aria-hidden="true"><AlertTriangle size={22} /></span>
            <h2 id="confirm-prompt-title">{confirmation.title}</h2>
            <p id="confirm-prompt-description">{confirmation.message}</p>
            <div className="confirm-prompt-actions">
              <button type="button" className="outline-btn" onClick={() => settle(false)} autoFocus>
                {confirmation.cancelLabel}
              </button>
              <button type="button" className="gold-btn" onClick={() => settle(true)}>
                {confirmation.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </ConfirmationContext.Provider>
  );
}

export function useConfirmation() {
  const confirm = useContext(ConfirmationContext);
  if (!confirm) throw new Error("useConfirmation must be used within ConfirmationProvider.");
  return confirm;
}
