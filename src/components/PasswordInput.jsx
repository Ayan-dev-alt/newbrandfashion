import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput(inputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <span className="password-input-wrap">
      <input {...inputProps} type={visible ? "text" : "password"} />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={inputProps.id}
        aria-pressed={visible}
        disabled={inputProps.disabled}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon size={17} aria-hidden="true" />
      </button>
    </span>
  );
}
