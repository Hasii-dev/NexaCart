import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  Mail,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import "./Admin.css";
import { API_URL } from "../config/api";


function AdminLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok && !data.message) {
        throw new Error("Server se jawab nahi mila. Page refresh karke dobara try karein.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      setChallengeId(data.challengeId);
      setOtpStep(true);
      setMessage("Verification code sent to your admin email.");
    } catch (err) {
      setError(err.message || "Unable to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/admin/verify-otp`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ challengeId, otp }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok && !data.message) {
        throw new Error("Server se jawab nahi mila. Page refresh karke dobara try karein.");
      }

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

      sessionStorage.removeItem("adminToken"); // legacy cleanup; session is an HttpOnly cookie now
      sessionStorage.setItem("adminInfo", JSON.stringify(data.admin));

      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  const goBackToLogin = () => {
    setOtpStep(false);
    setOtp("");
    setChallengeId("");
    setError("");
    setMessage("");
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <Link to="/" className="admin-back-link">
          <ArrowLeft size={17} /> Back to Store
        </Link>

        <div className="admin-login-heading">
          <span className="admin-brand">NEXACART.</span>
          <span className="eyebrow">ADMINISTRATION</span>

          <h1>{otpStep ? "Verify Your Email" : "Welcome Back"}</h1>

          <p>
            {otpStep
              ? `Enter the six-digit verification code sent to ${email}.`
              : "Sign in to manage your fragrance store."}
          </p>
        </div>

        {!otpStep ? (
          <form onSubmit={handleLogin}>
            <label>Email Address</label>

            <div className="admin-input">
              <Mail size={18} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter admin email"
                required
              />
            </div>

            <label>Password</label>

            <div className="admin-input">
              <LockKeyhole size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
              />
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
        ) : (
          <form onSubmit={handleVerifyOtp}>
            <label>Email Verification Code</label>

            <div className="admin-input">
              <ShieldCheck size={18} />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, ""))
                }
                placeholder="Enter 6-digit OTP"
                required
              />
            </div>

            {message && (
              <p style={{ color: "green", marginBottom: "12px" }}>
                {message}
              </p>
            )}

            {error && <p className="error-message">{error}</p>}

            <button
              type="submit"
              className="checkout-button admin-login-button"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "VERIFYING..." : "VERIFY & SIGN IN"}
            </button>

            <button
              type="button"
              onClick={goBackToLogin}
              disabled={loading}
              className="admin-back-link"
              style={{
                background: "none",
                border: "none",
                marginTop: "18px",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={16} /> Back to Login
            </button>
          </form>
        )}

        {!otpStep && error && (
          <p className="error-message">{error}</p>
        )}

        <p className="admin-login-footer">
          NexaCart Admin Panel · Secure Access
        </p>
      </div>
    </div>
  );
}

export default AdminLogin;
