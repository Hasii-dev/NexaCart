
import "dotenv/config";
import { sendOtpEmail } from "./src/config/mailer.js";
import nodemailer from "nodemailer";

async function testEmail() {
  try {
    const info = await sendOtpEmail(
      "customer@example.com",
      "123456",
      "NexaCart Test"
    );

    console.log("Email sent successfully!");

    const previewUrl = nodemailer.getTestMessageUrl(info);

    console.log("Email Preview:", previewUrl);
  } catch (error) {
    console.error("Email test failed:", error.message);
  }
}

testEmail();
