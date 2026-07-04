import express from 'express';
import path from 'path';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Send OTP Email
  app.post('/api/send-otp', async (req, res) => {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    console.log(`Attempting to send OTP ${otp} to ${email}...`);

    // Check if custom SMTP is configured
    const useSmtp = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

    if (useSmtp) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587', 10),
          secure: process.env.SMTP_PORT === '465',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        const mailOptions = {
          from: process.env.SMTP_FROM || `"Cricket Scorer Security" <${process.env.SMTP_USER}>`,
          to: email,
          subject: 'Your Cricket Scorer OTP Code',
          text: `Your system password recovery OTP code is: ${otp}`,
          html: `
            <div style="font-family: sans-serif; padding: 20px; background-color: #0f172a; color: #f1f5f9; border-radius: 12px; max-width: 500px; margin: auto; border: 1px solid #1e293b;">
              <h2 style="color: #10b981; border-bottom: 1px solid #1e293b; padding-bottom: 10px;">Security Verification</h2>
              <p>We received a request to reset your system password for Cricket Scorer Live.</p>
              <p>Use the following secure, temporary verification code to proceed:</p>
              <div style="text-align: center; margin: 30px 0;">
                <span style="font-family: monospace; font-size: 32px; font-weight: bold; background-color: #020617; padding: 10px 30px; border-radius: 8px; letter-spacing: 5px; color: #ffffff; border: 1px solid #334155; display: inline-block;">${otp}</span>
              </div>
              <p style="font-size: 12px; color: #94a3b8;">This code is temporary and will expire shortly. If you did not request this, please ignore this email.</p>
            </div>
          `,
        };

        await transporter.sendMail(mailOptions);
        console.log(`OTP successfully sent via custom SMTP to ${email}`);
        return res.json({ success: true, method: 'smtp' });
      } catch (smtpError) {
        console.error('SMTP sending failed, falling back to public dispatcher:', smtpError);
      }
    }

    // Fallback: Send email via public formsubmit.co/ajax/
    try {
      const response = await fetch(`https://formsubmit.co/ajax/${email}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          _subject: 'Your Cricket Scorer Security Code',
          message: `Your Cricket Scorer system password recovery OTP verification code is: ${otp}. Please enter this 4-digit code in the app to reset your password.`,
        }),
      });

      if (response.ok) {
        console.log(`OTP successfully sent via public formsubmit dispatcher to ${email}`);
        return res.json({ success: true, method: 'public_dispatcher' });
      } else {
        const errorText = await response.text();
        console.error(`Public dispatcher returned status ${response.status}:`, errorText);
        throw new Error(`Public email dispatch failed: ${errorText}`);
      }
    } catch (fallbackError) {
      console.error('All email sending methods failed:', fallbackError);
      return res.status(500).json({
        error: 'Failed to send email verification code. Please check server logs or configure SMTP.',
        details: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
