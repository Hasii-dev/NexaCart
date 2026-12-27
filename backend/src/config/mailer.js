// OTP email delivery via fetch-based APIs only.
// Cloudflare Workers cannot run nodemailer/SMTP or the googleapis SDK
// reliably (no raw sockets / Node fs), so this uses plain HTTPS:
//   1. Resend, if RESEND_API_KEY is set, or
//   2. Gmail API with OAuth2 refresh token (GMAIL_CLIENT_ID,
//      GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_USER).
// The same code runs unchanged on Node (local/main) and Workers.

let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));

// Strip CR/LF so user-controlled values can never inject extra headers.
const headerSafe = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").trim();

const sanitizeDiagnostic = (value) => {
  if (value == null) return undefined;
  return String(value)
    .slice(0, 500)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/\b\d{6}\b/g, "[code]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(
      /\b(access[_ -]?token|refresh[_ -]?token|client[_ -]?secret|password|authorization|api[_ -]?key)\b\s*[:=]\s*[^\s,;]+/gi,
      "$1=[redacted]"
    )
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[credential]");
};

function getOtpEmailDiagnostics(error) {
  return {
    provider: sanitizeDiagnostic(error?.provider),
    name: sanitizeDiagnostic(error?.name || "Error"),
    message: sanitizeDiagnostic(error?.message || "Unknown email error"),
    code: sanitizeDiagnostic(error?.code || error?.cause?.code),
    status: Number.isInteger(error?.status) ? error.status : undefined,
    reason: sanitizeDiagnostic(error?.reason),
    // Variable NAMES only, never values, so logs show what to configure.
    missingEnv: Array.isArray(error?.missingEnv) ? error.missingEnv : undefined,
  };
}

export function logOtpEmailError(context, error) {
  const details = error?.otpEmailDiagnostics || getOtpEmailDiagnostics(error);
  console.error(`${context}:`, JSON.stringify(details));
}

function deliveryError(provider, message, extra = {}) {
  const error = new Error(message);
  error.provider = provider;
  Object.assign(error, extra);
  error.otpEmailDiagnostics = getOtpEmailDiagnostics(error);
  return error;
}

async function fetchJson(url, options, provider) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (cause) {
    throw deliveryError(provider, "Email provider request failed", {
      code: cause?.cause?.code || cause?.code,
      reason: cause?.message,
    });
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw deliveryError(provider, "Email provider rejected the request", {
      status: response.status,
      reason:
        body?.error?.errors?.[0]?.reason ||
        body?.error?.status ||
        body?.error_description ||
        body?.error ||
        body?.message ||
        body?.name,
    });
  }
  return body;
}

async function getGmailAccessToken() {
  if (cachedAccessToken && Date.now() < cachedAccessTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const missingEnv = [
    !clientId && "GMAIL_CLIENT_ID",
    !clientSecret && "GMAIL_CLIENT_SECRET",
    !refreshToken && "GMAIL_REFRESH_TOKEN",
  ].filter(Boolean);
  if (missingEnv.length) {
    throw deliveryError("gmail", "Gmail OAuth environment is incomplete", {
      missingEnv,
    });
  }
  const token = await fetchJson(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    },
    "gmail"
  );
  if (!token.access_token) {
    throw deliveryError("gmail", "Gmail token response had no access token");
  }
  cachedAccessToken = token.access_token;
  cachedAccessTokenExpiresAt = Date.now() + (token.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

function base64UrlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sendViaGmail({ from, to, subject, text, html }) {
  const accessToken = await getGmailAccessToken();
  const message = [
    `From: NexaCart <${headerSafe(from)}>`,
    `To: ${headerSafe(to)}`,
    `Subject: ${headerSafe(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="nexacart_boundary"',
    "",
    "--nexacart_boundary",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    text,
    "--nexacart_boundary",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    html,
    "--nexacart_boundary--",
  ].join("\r\n");
  const result = await fetchJson(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64UrlEncode(message) }),
    },
    "gmail"
  );
  return { id: result.id };
}

async function sendViaResend({ from, to, subject, text, html }) {
  const result = await fetchJson(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `NexaCart <${headerSafe(from)}>`,
        to: [headerSafe(to)],
        subject,
        text,
        html,
      }),
    },
    "resend"
  );
  return { id: result.id };
}

export async function sendOtpEmail(email, otp, name = "Customer") {
  const from = process.env.EMAIL_FROM || process.env.GMAIL_USER;
  if (!from) {
    throw deliveryError("gmail", "Sender email environment is missing", {
      missingEnv: ["GMAIL_USER"],
    });
  }
  const safeName = headerSafe(name) || "Customer";
  const subject = "Your NexaCart Verification Code";
  const text = `Hello ${safeName},\n\nYour NexaCart verification code is: ${otp}\n\nThis code expires in 5 minutes.\n\nIf you did not request this code, please ignore this email.\n\nNexaCart Team`;
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 25px;">
      <h2 style="color: #b18a54;">NEXACART</h2>
      <h3>Email Verification</h3>
      <p>Hello ${escapeHtml(safeName)},</p>
      <p>Your verification code is:</p>
      <h1 style="letter-spacing: 8px;">${escapeHtml(otp)}</h1>
      <p>This code expires in 5 minutes.</p>
      <p>If you did not request this code, please ignore this email.</p>
      <p>Thank you,<br/>NexaCart Team</p>
    </div>
  `;
  const payload = { from, to: email, subject, text, html };
  try {
    const result = process.env.RESEND_API_KEY
      ? await sendViaResend(payload)
      : await sendViaGmail(payload);
    console.log("OTP email sent:", result.id);
    return result;
  } catch (error) {
    logOtpEmailError("OTP email delivery failed", error);
    const safeError = new Error("OTP email delivery failed");
    safeError.otpEmailDiagnostics =
      error?.otpEmailDiagnostics || getOtpEmailDiagnostics(error);
    throw safeError;
  }
}
