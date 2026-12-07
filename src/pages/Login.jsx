import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Diamond, Headphones, LockKeyhole, LogIn, Mail, ShieldCheck } from "lucide-react";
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
    <main className="auth-wrap auth-screen">
      <div className="auth-art" aria-hidden="true">
        <div className="auth-benefits">
          <div><Diamond /><span>Premium<br />Quality</span></div>
          <div><ShieldCheck /><span>Secure<br />Shopping</span></div>
          <div><Headphones /><span>24/7<br />Support</span></div>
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
        <span className="auth-welcome"><i />WELCOME BACK<i /></span>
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
          <span className="auth-input-wrap">
            <Mail aria-hidden="true" />
            <input
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </span>
        </label>
        <div className="password-field">
          <label htmlFor="login-password">Password</label>
          <span className="auth-input-wrap auth-password-wrap">
            <LockKeyhole aria-hidden="true" />
            <PasswordInput
              id="login-password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="Enter your password"
              required
              minLength="6"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </span>
        </div>
        <button className="gold-btn wide auth-submit"><LogIn aria-hidden="true" />{mode === "login" ? "Login" : "Register"}</button>
        <div className="or auth-or"><i />OR<i /></div>
        <button type="button" className="outline-btn wide" onClick={() => run(loginWithGoogle)}>
          <span className="google-mark" aria-hidden="true">G</span>Continue with Google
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
        <Link className="auth-back" to="/"><ArrowLeft aria-hidden="true" />Back to store</Link>
      </form>
    </main>
  );
}
