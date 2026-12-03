import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginWithEmail, loginWithGoogle, registerWithEmail } from "../services/auth";
import BrandLogo from "../components/BrandLogo";

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");

  const run = async (action) => {
    try {
      const result = await action();
      if (location.state?.returnTo === "/checkout") {
        navigate("/checkout", {
          replace: true,
          state: { checkoutForm: location.state.checkoutForm },
        });
        return;
      }
      setMessage(`Signed in as ${result.user.email}`);
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <main className="auth-wrap">
      <div className="auth-art">
        <BrandLogo className="auth-brand-logo" />
      </div>
      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => mode === "login"
            ? loginWithEmail(email, password)
            : registerWithEmail(email, password));
        }}
      >
        <span className="eyebrow">WELCOME BACK</span>
        <h1>{mode === "login" ? "Login" : "Create Account"}</h1>
        {location.state?.returnTo === "/checkout" && (
          <small className="status">Sign in to continue with your order.</small>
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
