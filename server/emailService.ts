import sgMail from '@sendgrid/mail';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=sendgrid',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key || !connectionSettings.settings.from_email)) {
    throw new Error('SendGrid not connected');
  }
  return {apiKey: connectionSettings.settings.api_key, email: connectionSettings.settings.from_email};
}

async function getUncachableSendGridClient() {
  const {apiKey, email} = await getCredentials();
  sgMail.setApiKey(apiKey);
  return {
    client: sgMail,
    fromEmail: email
  };
}

export async function sendVerificationEmail(toEmail: string, verificationCode: string, fullName: string) {
  const { client, fromEmail } = await getUncachableSendGridClient();

  const msg = {
    to: toEmail,
    from: fromEmail,
    subject: 'Verify Your Email - Elevate MRO Training Center',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
            line-height: 1.6;
            color: #1e293b;
            background-color: #f8fafc;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
          }
          .header {
            background: linear-gradient(135deg, #0066cc 0%, #004999 100%);
            color: #ffffff;
            padding: 32px 24px;
            text-align: center;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 500;
          }
          .content {
            padding: 40px 24px;
          }
          .greeting {
            font-size: 16px;
            margin-bottom: 24px;
            color: #334155;
          }
          .verification-box {
            background-color: #f1f5f9;
            border-radius: 8px;
            padding: 24px;
            text-align: center;
            margin: 32px 0;
          }
          .verification-label {
            font-size: 14px;
            color: #64748b;
            margin-bottom: 12px;
          }
          .verification-code {
            font-family: 'Roboto Mono', monospace;
            font-size: 32px;
            font-weight: 600;
            color: #0066cc;
            letter-spacing: 4px;
            margin: 8px 0;
          }
          .instruction {
            font-size: 14px;
            color: #64748b;
            margin-top: 12px;
          }
          .expiry-note {
            background-color: #fef3c7;
            border-left: 4px solid #f59e0b;
            padding: 16px;
            margin: 24px 0;
            font-size: 14px;
            color: #92400e;
          }
          .footer {
            background-color: #f8fafc;
            padding: 24px;
            text-align: center;
            font-size: 13px;
            color: #64748b;
            border-top: 1px solid #e2e8f0;
          }
          .footer p {
            margin: 4px 0;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Elevate MRO Training Center</h1>
          </div>
          <div class="content">
            <p class="greeting">Hello ${fullName},</p>
            <p>Thank you for registering with Elevate MRO Training Center. To complete your account setup, please verify your email address using the code below:</p>
            
            <div class="verification-box">
              <div class="verification-label">YOUR VERIFICATION CODE</div>
              <div class="verification-code">${verificationCode}</div>
              <div class="instruction">Enter this code on the verification page</div>
            </div>

            <div class="expiry-note">
              ⏰ This verification code will expire in <strong>15 minutes</strong>. If you didn't create an account, you can safely ignore this email.
            </div>

            <p>If you have any questions or need assistance, please contact our support team.</p>
          </div>
          <div class="footer">
            <p><strong>Elevate MRO Training Center</strong></p>
            <p>Aviation Maintenance Training & Certification Management</p>
            <p style="margin-top: 16px; font-size: 12px;">This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Hello ${fullName},

Thank you for registering with Elevate MRO Training Center. To complete your account setup, please verify your email address using the code below:

YOUR VERIFICATION CODE: ${verificationCode}

This code will expire in 15 minutes. Enter this code on the verification page to activate your account.

If you didn't create an account, you can safely ignore this email.

If you have any questions or need assistance, please contact our support team.

---
Elevate MRO Training Center
Aviation Maintenance Training & Certification Management

This is an automated message, please do not reply to this email.
    `
  };

  await client.send(msg);
}

export function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function sendPasswordResetEmail(toEmail: string, resetToken: string, fullName: string) {
  const { client, fromEmail } = await getUncachableSendGridClient();
  
  // Generate reset link
  const resetUrl = `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : 'http://localhost:5000'}/reset-password?token=${resetToken}`;

  const msg = {
    to: toEmail,
    from: fromEmail,
    subject: 'Password Reset Request - Elevate MRO Training Center',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
            line-height: 1.6;
            color: #1e293b;
            background-color: #f8fafc;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
          }
          .header {
            background: linear-gradient(135deg, #0066cc 0%, #004999 100%);
            color: #ffffff;
            padding: 32px 24px;
            text-align: center;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 500;
          }
          .content {
            padding: 40px 24px;
          }
          .greeting {
            font-size: 16px;
            margin-bottom: 24px;
            color: #334155;
          }
          .reset-button-container {
            text-align: center;
            margin: 32px 0;
          }
          .reset-button {
            display: inline-block;
            background-color: #0066cc;
            color: #ffffff !important;
            text-decoration: none;
            padding: 14px 32px;
            border-radius: 6px;
            font-weight: 500;
            font-size: 16px;
          }
          .reset-button:hover {
            background-color: #0052a3;
          }
          .alternative-link {
            background-color: #f1f5f9;
            border-radius: 8px;
            padding: 16px;
            margin: 24px 0;
            font-size: 13px;
            color: #64748b;
            word-break: break-all;
          }
          .alternative-link p {
            margin: 0 0 8px 0;
          }
          .alternative-link a {
            color: #0066cc;
            text-decoration: none;
          }
          .expiry-note {
            background-color: #fef3c7;
            border-left: 4px solid #f59e0b;
            padding: 16px;
            margin: 24px 0;
            font-size: 14px;
            color: #92400e;
          }
          .security-note {
            background-color: #fef2f2;
            border-left: 4px solid #ef4444;
            padding: 16px;
            margin: 24px 0;
            font-size: 14px;
            color: #991b1b;
          }
          .footer {
            background-color: #f8fafc;
            padding: 24px;
            text-align: center;
            font-size: 13px;
            color: #64748b;
            border-top: 1px solid #e2e8f0;
          }
          .footer p {
            margin: 4px 0;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Elevate MRO Training Center</h1>
          </div>
          <div class="content">
            <p class="greeting">Hello ${fullName},</p>
            <p>We received a request to reset the password for your account. Click the button below to create a new password:</p>
            
            <div class="reset-button-container">
              <a href="${resetUrl}" class="reset-button">Reset Your Password</a>
            </div>

            <div class="alternative-link">
              <p>Or copy and paste this link into your browser:</p>
              <a href="${resetUrl}">${resetUrl}</a>
            </div>

            <div class="expiry-note">
              ⏰ This password reset link will expire in <strong>1 hour</strong> for security purposes.
            </div>

            <div class="security-note">
              🔒 If you didn't request a password reset, please ignore this email. Your password will remain unchanged.
            </div>

            <p>If you continue to have problems, please contact our support team.</p>
          </div>
          <div class="footer">
            <p><strong>Elevate MRO Training Center</strong></p>
            <p>Aviation Maintenance Training & Certification Management</p>
            <p style="margin-top: 16px; font-size: 12px;">This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Hello ${fullName},

We received a request to reset the password for your account. Click the link below to create a new password:

${resetUrl}

This password reset link will expire in 1 hour for security purposes.

If you didn't request a password reset, please ignore this email. Your password will remain unchanged.

If you continue to have problems, please contact our support team.

---
Elevate MRO Training Center
Aviation Maintenance Training & Certification Management

This is an automated message, please do not reply to this email.
    `
  };

  await client.send(msg);
}

export function generateResetToken(): string {
  // Generate a secure random token
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}
