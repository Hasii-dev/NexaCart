
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, LockKeyhole, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { customerFetch, getSafeReturnPath } from "../utils/customerAuth";


function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = getSafeReturnPath(location.state?.from);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await customerFetch("/customer/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      navigate("/verify-otp", {
        state: {
  challengeId: data.challengeId,
  email,
  purpose: "login",
  returnTo,
},
      });
    } catch (err) {
      setError(err.message || "Unable to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <Link to="/" className="admin-back-link">
          <ArrowLeft size={17} /> Back to Store
        </Link>

        <div className="admin-login-heading">
          <span className="admin-brand">NEXACART.</span>
          <span className="eyebrow">CUSTOMER LOGIN</span>
          <h1>Welcome Back</h1>
          <p>Sign in to discover your signature scent.</p>
        </div>

        <form onSubmit={handleLogin}>
          <label>Email Address</label>

          <div className="admin-input">
            <Mail size={18} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
            />
          </div>

          <label>Password</label>

          <div className="admin-input password-input">
            <LockKeyhole size={18} />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              className="password-visibility-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <p className="error-message">{error}</p>}

          <button
            type="submit"
            className="checkout-button admin-login-button"
            disabled={loading}
          >
            {loading ? "SENDING CODE..." : "CONTINUE"}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "20px" }}>
          Don't have an account?{" "}
          <Link to="/register" state={{ from: returnTo }}>Create Account</Link>
        </p>

        <p className="admin-login-footer">
          NexaCart · Secure Customer Access
        </p>
      </div>
    </div>
  );
}

export default Login;
