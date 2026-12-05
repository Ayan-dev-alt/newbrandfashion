import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  getGoogleCredentialFromError,
  linkGoogleAccount,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
} from "../services/auth";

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
          state: { checkoutForm: location.state.checkoutForm },
        });
        return;
      }
      const adminEmail = import.meta.env.VITE_ADMIN_EMAIL?.trim().toLowerCase();
      if (
        location.state?.returnTo === "/admin"
        || result.user.email?.trim().toLowerCase() === adminEmail
      ) {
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
      setMessage(error.message);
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
        <label>
          Password
          <input
            type="password"
            required
            minLength="6"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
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
