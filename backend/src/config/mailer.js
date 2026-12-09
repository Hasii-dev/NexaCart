
import fs from "fs";
import { google } from "googleapis";
import { fileURLToPath } from "url";

const credentialsPath = fileURLToPath(
  new URL("../../gmail-oauth-client.json", import.meta.url)
);

const tokenPath = fileURLToPath(
  new URL("../../gmail-token.json", import.meta.url)
);

let gmailClient;

function getGmailClient() {
  if (gmailClient) return gmailClient;

  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

  const hasAnyEnvironmentCredentials =
    clientId || clientSecret || refreshToken;

  let oauth2Client;

  if (clientId && clientSecret && refreshToken) {
    oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      "http://localhost:3000/oauth2callback"
    );

    oauth2Client.setCredentials({
      refresh_token: refreshToken,
    });
  } else if (hasAnyEnvironmentCredentials) {
    throw new Error(
      "Gmail environment configuration is incomplete. Check GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN."
    );
  } else {
    const credentials = JSON.parse(
      fs.readFileSync(credentialsPath, "utf8")
    );

    const tokens = JSON.parse(
      fs.readFileSync(tokenPath, "utf8")
    );

    const config = credentials.installed || credentials.web;

    if (!config) {
      throw new Error("Invalid Gmail OAuth client configuration.");
    }

    oauth2Client = new google.auth.OAuth2(
      config.client_id,
      config.client_secret,
      "http://localhost:3000/oauth2callback"
    );

    oauth2Client.setCredentials(tokens);
  }

  gmailClient = google.gmail({
    version: "v1",
    auth: oauth2Client,
  });

  return gmailClient;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));

const sanitizeDiagnostic = (value) => {
  if (value == null) return undefined;

  return String(value)
    .slice(0, 500)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/\b\d{6}\b/g, "[code]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(access[_ -]?token|refresh[_ -]?token|client[_ -]?secret|password|authorization)\b\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[credential]");
};

function getOtpEmailDiagnostics(error) {
  const responseBody = error?.response?.data;

  const googleReason = responseBody?.error?.errors?.[0]?.reason
    || responseBody?.error
    || responseBody?.errors?.[0]?.reason;

  return {
    name: sanitizeDiagnostic(error?.name || "Error"),
    message: sanitizeDiagnostic(error?.message || "Unknown Gmail API error"),
    code: sanitizeDiagnostic(error?.code || error?.cause?.code),
    status: Number.isInteger(error?.response?.status)
      ? error.response.status
      : undefined,
    googleReason: sanitizeDiagnostic(googleReason),
  };
}

export function logOtpEmailError(context, error) {
  const details = error?.otpEmailDiagnostics || getOtpEmailDiagnostics(error);
  console.error(`${context}:`, JSON.stringify(details));
}

export async function sendOtpEmail(email, otp, name = "Customer") {
  const from = process.env.GMAIL_USER;

  if (!from) {
    throw new Error("GMAIL_USER is missing from backend environment.");
  }

  const subject = "Your NexaCart Verification Code";

  const text = `Hello ${name},

Your NexaCart verification code is: ${otp}

This code expires in 5 minutes.

If you did not request this code, please ignore this email.

NexaCart Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; padding: 25px;">
      <h2 style="color: #b18a54;">NEXACART</h2>
      <h3>Email Verification</h3>
      <p>Hello ${escapeHtml(name)},</p>
      <p>Your verification code is:</p>
      <h1 style="letter-spacing: 8px;">${otp}</h1>
      <p>This code expires in 5 minutes.</p>
      <p>If you did not request this code, please ignore this email.</p>
      <p>Thank you,<br/>NexaCart Team</p>
    </div>
  `;

  const message = [
    `From: NexaCart <${from}>`,
    `To: ${email}`,
    `Subject: ${subject}`,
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

  const raw = Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  let result;

  try {
    const gmail = getGmailClient();

    result = await gmail.users.messages.send({
      userId: "me",
      requestBody: { raw },
    });
  } catch (error) {
    const diagnostics = getOtpEmailDiagnostics(error);

    logOtpEmailError("Gmail API OTP delivery failed", error);

    const safeError = new Error("OTP email delivery failed");
    safeError.otpEmailDiagnostics = diagnostics;

    throw safeError;
  }

  console.log("Gmail OTP email sent:", result.data.id);

  return result.data;
}
