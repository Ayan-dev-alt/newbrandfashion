import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Copy is unavailable. Try again.");
}

export default function CopyOrderId({ value }) {
  const [notice, setNotice] = useState("");
  const timeout = useRef(null);

  useEffect(() => () => window.clearTimeout(timeout.current), []);

  const handleCopy = async () => {
    try {
      await copyText(value);
      setNotice({ text: "Order ID copied", success: true });
    } catch {
      setNotice({ text: "Could not copy Order ID", success: false });
    }
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setNotice(""), 2000);
  };

  return (
    <>
      <button type="button" className="copy-order-id" aria-label={`Copy order ID ${value}`} title="Copy order ID" onClick={(event) => { event.stopPropagation(); handleCopy(); }}>
        <Copy size={15} />
      </button>
      {notice && (
        <div className="copy-order-toast-wrap" role="status" aria-live="polite">
          <div className={`copy-order-toast${notice.success ? " is-success" : " is-error"}`}>
            {notice.success ? <Check size={18} /> : <Copy size={16} />} {notice.text}
          </div>
        </div>
      )}
    </>
  );
}
