import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  Mail,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import "./Admin.css";
import { API_URL } from "../config/api";


function AdminLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState(Array(6).fill(""));
  const [challengeId, setChallengeId] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const otpInputRefs = useRef([]);

  useEffect(() => {
    if (otpStep) otpInputRefs.current[0]?.focus();
  }, [otpStep]);

  const updateOtpFromPaste = (text) => {
    const digits = text.replace(/\D/g, "").slice(0, 6);
    setOtp(Array.from({ length: 6 }, (_, index) => digits[index] || ""));
    otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
    setError("");
  };

  const handleOtpChange = (index, value) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      updateOtpFromPaste(digits);
      return;
    }

    const nextOtp = [...otp];
    nextOtp[index] = digits;
    setOtp(nextOtp);
    setError("");
    if (digits && index < 5) otpInputRefs.current[index + 1]?.focus();
  };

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

    const otpValue = otp.join("");
    if (!/^\d{6}$/.test(otpValue)) {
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
        body: JSON.stringify({ challengeId, otp: otpValue }),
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
    setOtp(Array(6).fill(""));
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

            <div className="admin-input password-input">
              <LockKeyhole size={18} />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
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
        ) : (
          <form onSubmit={handleVerifyOtp}>
            <label>Verification Code</label>

            <div className={`otp-input-group${error ? " has-error" : ""}`}>
              <ShieldCheck size={18} />
              <div className="otp-digit-fields" role="group" aria-label="Six-digit verification code">
                {Array.from({ length: 6 }, (_, index) => (
                  <input
                    key={index}
                    ref={(element) => { otpInputRefs.current[index] = element; }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={index === 0 ? 6 : 1}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Verification digit ${index + 1}`}
                    aria-invalid={Boolean(error)}
                    value={otp[index]}
                    onChange={(event) => handleOtpChange(index, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Backspace" && !otp[index] && index > 0) {
                        otpInputRefs.current[index - 1]?.focus();
                      } else if (event.key === "ArrowLeft" && index > 0) {
                        otpInputRefs.current[index - 1]?.focus();
                      } else if (event.key === "ArrowRight" && index < 5) {
                        otpInputRefs.current[index + 1]?.focus();
                      }
                    }}
                    onPaste={(event) => {
                      event.preventDefault();
                      updateOtpFromPaste(event.clipboardData.getData("text"));
                    }}
                    required={index === 0}
                  />
                ))}
              </div>
            </div>

            {message && <p className="admin-login-success" role="status">{message}</p>}

            {error && <p className="error-message" role="alert">{error}</p>}

            <button
              type="submit"
              className="checkout-button admin-login-button"
              disabled={loading || otp.join("").length !== 6}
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

        <p className="admin-login-footer">
          NexaCart Admin Panel · Secure Access
        </p>
      </div>
    </div>
  );
}

export default AdminLogin;
