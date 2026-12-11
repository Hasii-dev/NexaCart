
import { useContext, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { CustomerContext, customerFetch, getCustomerProfile, getSafeReturnPath } from "../utils/customerAuth";


function VerifyOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setCustomer } = useContext(CustomerContext);

  const { challengeId, email, purpose, returnTo: rawReturnTo } = location.state || {};
  const returnTo = getSafeReturnPath(rawReturnTo);

  const [otp, setOtp] = useState(Array(6).fill(""));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const otpInputRefs = useRef([]);

  const updateOtpFromPaste = (text) => {
    const digits = text.replace(/\D/g, "").slice(0, 6);
    setOtp(Array.from({ length: 6 }, (_, index) => digits[index] || ""));
    otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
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
    if (digits && index < 5) otpInputRefs.current[index + 1]?.focus();
  };

  if (!challengeId || !email) {
    return (
      <div className="admin-login-page">
        <div className="admin-login-card">
          <h2>Verification session not found</h2>
          <p>Please start the process again.</p>
          <Link to="/register">Go to Registration</Link>
        </div>
      </div>
    );
  }

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");

    const otpValue = otp.join("");
    if (!/^\d{6}$/.test(otpValue)) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const response = await customerFetch("/customer/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          challengeId,
          otp: otpValue,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

      const profile = await getCustomerProfile().catch(() => null);
      if (!profile) {
        throw new Error("Could not verify your customer session. Please try again.");
      }

      setCustomer(profile);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <Link to={purpose === "register" ? "/register" : "/login"} state={{ from: returnTo }} className="admin-back-link">
          <ArrowLeft size={17} /> Back
        </Link>

        <div className="admin-login-heading">
          <span className="admin-brand">NEXACART.</span>
          <span className="eyebrow">EMAIL VERIFICATION</span>
          <h1>Verify Your Email</h1>
          <p>
            Enter the six-digit verification code sent to {email}.
          </p>
        </div>

        <form onSubmit={handleVerify}>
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

          {error && <p className="error-message" role="alert">{error}</p>}

          <button
            type="submit"
            className="checkout-button admin-login-button"
            disabled={loading || otp.join("").length !== 6}
          >
            {loading ? "VERIFYING..." : "VERIFY EMAIL"}
          </button>
        </form>

        <p className="admin-login-footer">
          NexaCart · Secure Email Verification
        </p>
      </div>
    </div>
  );
}

export default VerifyOtp;
