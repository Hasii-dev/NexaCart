
import fs from "fs";
import http from "http";
import { google } from "googleapis";

const credentials = JSON.parse(
  fs.readFileSync("./gmail-oauth-client.json", "utf8")
);

const config = credentials.installed || credentials.web;

const redirectUri = "http://localhost:3000/oauth2callback";

const oauth2Client = new google.auth.OAuth2(
  config.client_id,
  config.client_secret,
  redirectUri
);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/gmail.send"],
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost:3000");

    if (url.pathname !== "/oauth2callback") {
      res.end("Waiting for Google authorization...");
      return;
    }

    const code = url.searchParams.get("code");

    if (!code) {
      res.end("Authorization failed. No code received.");
      server.close();
      return;
    }

    const { tokens } = await oauth2Client.getToken(code);

    fs.writeFileSync("gmail-token.json", JSON.stringify(tokens, null, 2));

    res.end("NexaCart Gmail authorization successful! You can close this page.");
    console.log("Gmail authorization successful!");
    console.log("Token saved to gmail-token.json");

    server.close();
  } catch (error) {
    console.error("Authorization error:", error.message);
    res.end("Authorization failed. Check your backend terminal.");
    server.close();
  }
});

server.listen(3000, () => {
  console.log("Open this URL in your browser:");
  console.log(authUrl);
});
