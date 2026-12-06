import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  getGoogleCredentialFromError,
  linkGoogleAccount,
  clearAdminPasswordVerified,
  loginWithEmail,
  loginWithGoogle,
  markAdminPasswordVerified,
  registerWithEmail,
} from "../services/auth";
import PasswordInput from "../components/PasswordInput";

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");
  const [pendingGoogleCredential, setPendingGoogleCredential] = useState(null);

  const run = async (action) => {
    try {
      const result = await action();
      if (pendingGoogleCredential) {
        await linkGoogleAccount(result.user, pendingGoogleCredential);
        setPendingGoogleCredential(null);
      }
      if (location.state?.returnTo === "/checkout") {
        navigate("/checkout", {
          replace: true,
          state: {
            checkoutForm: location.state.checkoutForm,
            ...(location.state.checkoutItems ? { checkoutItems: location.state.checkoutItems } : {}),
          },
        });
        return;
      }
      const adminEmail = import.meta.env.VITE_ADMIN_EMAIL?.trim().toLowerCase();
      const shouldOpenAdmin = (
        location.state?.returnTo === "/admin"
        || result.user.email?.trim().toLowerCase() === adminEmail
      );
      if (shouldOpenAdmin) {
        if (result.providerId === "password") {
          markAdminPasswordVerified(result.user.uid);
        } else {
          clearAdminPasswordVerified(result.user.uid);
        }
        navigate("/admin", { replace: true });
        return;
      }
      setMessage(`Signed in as ${result.user.email}`);
    } catch (error) {
      if (error.code === "auth/account-exists-with-different-credential") {
        const credential = getGoogleCredentialFromError(error);
        if (credential) {
          setPendingGoogleCredential(credential);
          setEmail(error.customData?.email || "");
          setMode("login");
          setMessage("This email already has an account. Sign in with its password to link Google.");
          return;
        }
      }
      const invalidCredentials = [
        "auth/invalid-credential",
        "auth/invalid-login-credentials",
        "auth/wrong-password",
        "auth/user-not-found",
      ].includes(error.code);
      setMessage(invalidCredentials
        ? "Email ya password Firebase account se match nahi karte. Firebase Console me account aur Vercel ke Firebase project settings check karein."
        : error.message);
    }
  };

  return (
    <main className="auth-wrap">
      <div className="auth-art">
        <div className="auth-art-copy">
          <span className="auth-art-eyebrow">NEW BRAND FASHION</span>
          <h2>Style that<br />speaks.</h2>
          <p>Discover your next favorite look.</p>
        </div>
      </div>
      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => mode === "login"
            ? loginWithEmail(email, password)
            : registerWithEmail(email, password, name));
        }}
      >
        <span className="eyebrow">WELCOME BACK</span>
        <h1>{mode === "login" ? "Login" : "Create Account"}</h1>
        {location.state?.returnTo === "/checkout" && (
          <small className="status">Sign in to continue with your order.</small>
        )}
        {mode === "register" && (
          <label>
            Full Name
            <input
              type="text"
              autoComplete="name"
              required
              maxLength="100"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <label>
          Email Address
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <div className="password-field">
          <label htmlFor="login-password">Password</label>
          <PasswordInput
            id="login-password"
            required
            minLength="6"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <button className="gold-btn wide">{mode === "login" ? "Login" : "Register"}</button>
        <div className="or">OR</div>
        <button type="button" className="outline-btn wide" onClick={() => run(loginWithGoogle)}>
          Continue with Google
        </button>
        <p>
          {mode === "login" ? "Don't have an account?" : "Already registered?"}{" "}
          <button
            type="button"
            className="text-btn"
            disabled={Boolean(pendingGoogleCredential)}
            onClick={() => setMode(mode === "login" ? "register" : "login")}
          >
            {mode === "login" ? "Register" : "Login"}
          </button>
        </p>
        {message && <small className="status">{message}</small>}
        <Link to="/">Back to store</Link>
      </form>
    </main>
  );
}
