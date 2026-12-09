const DEFAULT_ERROR = "Something went wrong. Please try again.";

export function friendlyError(error, fallback = DEFAULT_ERROR) {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").trim();

  if (["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials", "auth/user-not-found"].includes(code)) {
    return "Email or password is incorrect.";
  }
  if (code === "auth/weak-password") return "Choose a stronger password.";
  if (code === "auth/email-already-in-use") return "This email is already in use.";
  if (code === "auth/invalid-email") return "Enter a valid email address.";
  if (code === "permission-denied" || code.includes("permission-denied")) return "You do not have access to do that.";
  if (code.includes("network") || code.includes("unavailable")) return "Check your connection and try again.";
  if (code.includes("not-found")) return "We could not find that item.";

  const technical = /firebase|cloudinary|firestore|storage\/|auth\/|\.env|api key|upload preset|permission|internal|http\s*\d|stack|undefined|null/i;
  if (!message || message.length > 110 || technical.test(message)) return fallback;
  return message;
}
