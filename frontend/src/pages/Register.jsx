
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { User, Mail, LockKeyhole, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { customerFetch, getSafeReturnPath } from "../utils/customerAuth";


function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = getSafeReturnPath(location.state?.from);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await customerFetch("/customer/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Registration failed.");
      }

      navigate("/verify-otp", {
  state: {
    challengeId: data.challengeId,
    email,
    purpose: "register",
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
          <span className="eyebrow">CREATE ACCOUNT</span>
          <h1>Join NexaCart</h1>
          <p>Create your account and discover your signature scent.</p>
        </div>

        <form onSubmit={handleRegister}>
          <label>Full Name</label>
          <div className="admin-input">
            <User size={18} />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              maxLength={100}
              required
            />
          </div>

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
              placeholder="Minimum 8 characters"
              minLength={8}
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

          <label>Confirm Password</label>
          <div className="admin-input password-input">
            <LockKeyhole size={18} />
            <input
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              required
            />
            <button
              type="button"
              className="password-visibility-toggle"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              aria-pressed={showConfirmPassword}
              onClick={() => setShowConfirmPassword((visible) => !visible)}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <p className="error-message">{error}</p>}

          <button
            type="submit"
            className="checkout-button admin-login-button"
            disabled={loading}
          >
            {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "20px" }}>
          Already have an account?{" "}
          <Link to="/login" state={{ from: returnTo }}>Sign In</Link>
        </p>

        <p className="admin-login-footer">
          NexaCart · Find Your Signature Scent
        </p>
      </div>
    </div>
  );
}

export default Register;
