import cron from 'node-cron';
import nodemailer from 'nodemailer';
import fetch from 'node-fetch';
import db from '../config/db.js';

/**
 * Creates nodemailer transporter if SMTP credentials are provided in .env
 * Defaults to Gmail SMTP (smtp.gmail.com:465, secure: true)
 */
export function getEmailTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 465;

  if (user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return null;
}

/**
 * Sends a WhatsApp message using Meta Cloud API if token & phone ID are provided
 */
export async function sendWhatsAppMessage(toPhone, messageText) {
  const token = process.env.WHATSAPP_TOKEN || process.env.META_WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.META_PHONE_NUMBER_ID;

  if (!token || !phoneId || !toPhone) {
    return false;
  }

  const cleanPhone = toPhone.replace(/[^0-9]/g, '');
  const url = `https://graph.facebook.com/v18.0/${phoneId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to: cleanPhone,
    type: 'text',
    text: { body: messageText },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  return response.ok;
}

/**
 * Generate rich email HTML and plain text for an alert
 */
export function buildAlertContent(subscription, type = 'PRICE_HIKE') {
  const currentCost = Number(subscription.cost || 0).toFixed(2);
  const previousCost =
    subscription.previous_cost != null
      ? Number(subscription.previous_cost).toFixed(2)
      : '0.00';
  const diffCost = (
    Number(subscription.cost || 0) - (Number(subscription.previous_cost) || 0)
  ).toFixed(2);
  const renewalDate = subscription.next_renewal_date || 'Upcoming';
  const cycle = subscription.billing_cycle || 'monthly';
  const method = subscription.payment_method || 'Primary Card';
  const cancelUrl = subscription.cancel_url || '';
  const cancelSteps = subscription.cancel_steps || '';

  let subject = '';
  let content = '';
  let emailBody = '';
  let emailHtml = '';
  let whatsappText = '';

  if (type === 'PRICE_HIKE') {
    subject = `🚨 [SubGuard ALERT] Price Hike Detected: ${subscription.name} increased to $${currentCost}`;
    content = `🔴 [PRICE HIKE DETECTED] "${subscription.name}" price increased by $${diffCost} (from $${previousCost} to $${currentCost}). Next renewal: ${renewalDate}.`;

    emailBody = `[SUBGUARD PRICE HIKE ALERT]

Your subscription "${subscription.name}" has increased in price:
• Previous Cost: $${previousCost}
• New Cost: $${currentCost} (${cycle})
• Price Increase: +$${diffCost}
• Next Renewal Date: ${renewalDate}
• Payment Method: ${method}
${cancelUrl ? `• Cancel URL: ${cancelUrl}\n` : ''}${
      cancelSteps ? `• Cancellation Steps:\n${cancelSteps}\n` : ''
    }
Review this subscription in SubGuard to confirm or cancel before next billing.`;

    emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #fee2e2; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.1);">
        <div style="background-color: #dc2626; color: #ffffff; padding: 20px 24px;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">🚨 SubGuard Price-Hike Alert</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.9;">Unscheduled subscription increase detected</p>
        </div>
        <div style="padding: 24px; color: #0f172a;">
          <p style="font-size: 15px; margin: 0 0 16px 0;">Your subscription <strong>${subscription.name}</strong> has increased in price:</p>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Previous Cost:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 600; color: #334155;">$${previousCost}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">New Cost:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 800; color: #dc2626; font-size: 16px;">$${currentCost} <span style="font-size: 12px; font-weight: normal; color: #64748b;">(${cycle})</span></td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Price Jump:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 700; color: #dc2626;">+$${diffCost}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Next Renewal:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 600;">${renewalDate}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #64748b;">Payment Method:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 600;">${method}</td>
            </tr>
          </table>
          ${
            cancelSteps
              ? `<div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 10px; padding: 12px; margin-bottom: 20px; font-size: 13px; color: #991b1b;">
                  <strong>Cancellation Playbook:</strong><br/>${cancelSteps}
                </div>`
              : ''
          }
          ${
            cancelUrl
              ? `<div style="text-align: center; margin-top: 24px;">
                  <a href="${cancelUrl}" target="_blank" style="background-color: #dc2626; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 700; font-size: 14px; display: inline-block;">Go to Cancel Page</a>
                </div>`
              : ''
          }
        </div>
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 24px; text-align: center; font-size: 11px; color: #94a3b8;">
          Sent by SubGuard Subscription Sentinel • Real-time expense guard
        </div>
      </div>
    `;

    whatsappText =
      `🚨 *SUBGUARD PRICE HIKE ALERT* 🚨\n\n` +
      `*${subscription.name}* price increased from $${previousCost} to *$${currentCost}* (${cycle})!\n` +
      `📅 Next renewal: *${renewalDate}*\n` +
      `💳 Payment: ${method}\n` +
      (cancelUrl ? `🔗 Cancel URL: ${cancelUrl}\n` : '') +
      (cancelSteps ? `📝 Cancellation Steps:\n${cancelSteps}\n` : '') +
      `Take action before the renewal date!`;
  } else {
    // Renewal warning
    subject = `⚠️ [SubGuard] Upcoming Renewal: ${subscription.name} on ${renewalDate}`;
    content = `⚠️ [UPCOMING RENEWAL] "${subscription.name}" will renew on ${renewalDate} for $${currentCost} (${cycle}).`;

    emailBody = `[SUBGUARD RENEWAL REMINDER]

Your subscription "${subscription.name}" is scheduled to renew soon:
• Amount: $${currentCost} (${cycle})
• Renewal Date: ${renewalDate}
• Payment Method: ${method}
${subscription.is_trial ? '• ⚠️ NOTICE: Free trial ending!\n' : ''}${
      cancelUrl ? `• Cancel URL: ${cancelUrl}\n` : ''
    }${cancelSteps ? `• Cancellation Steps:\n${cancelSteps}\n` : ''}
If you do not plan to use this service, cancel before the renewal date.`;

    emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border: 1px solid #fef3c7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(217, 119, 6, 0.1);">
        <div style="background-color: #d97706; color: #ffffff; padding: 20px 24px;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">⚠️ SubGuard Renewal Notice</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.9;">Upcoming renewal or trial conversion</p>
        </div>
        <div style="padding: 24px; color: #0f172a;">
          <p style="font-size: 15px; margin: 0 0 16px 0;">Your subscription <strong>${subscription.name}</strong> will renew on <strong>${renewalDate}</strong>:</p>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Scheduled Charge:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 800; color: #0f172a; font-size: 16px;">$${currentCost} <span style="font-size: 12px; font-weight: normal; color: #64748b;">(${cycle})</span></td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Renewal Date:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 600;">${renewalDate}</td>
            </tr>
            ${
              subscription.is_trial
                ? `<tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 10px 0; color: #d97706; font-weight: 700;">Status:</td>
                    <td style="padding: 10px 0; text-align: right; font-weight: 700; color: #d97706;">Free Trial Ending</td>
                  </tr>`
                : ''
            }
            <tr>
              <td style="padding: 10px 0; color: #64748b;">Payment Method:</td>
              <td style="padding: 10px 0; text-align: right; font-weight: 600;">${method}</td>
            </tr>
          </table>
          ${
            cancelSteps
              ? `<div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 12px; margin-bottom: 20px; font-size: 13px; color: #92400e;">
                  <strong>Cancellation Playbook:</strong><br/>${cancelSteps}
                </div>`
              : ''
          }
          ${
            cancelUrl
              ? `<div style="text-align: center; margin-top: 24px;">
                  <a href="${cancelUrl}" target="_blank" style="background-color: #d97706; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 700; font-size: 14px; display: inline-block;">Review / Cancel Subscription</a>
                </div>`
              : ''
          }
        </div>
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 24px; text-align: center; font-size: 11px; color: #94a3b8;">
          Sent by SubGuard Subscription Sentinel • Real-time expense guard
        </div>
      </div>
    `;

    whatsappText =
      `⚠️ *SUBGUARD RENEWAL REMINDER*\n\n` +
      `*${subscription.name}* will renew on *${renewalDate}* for *$${currentCost}* (${cycle}).\n` +
      (subscription.is_trial ? `⚠️ *Free trial ending soon!*\n` : '') +
      `💳 Payment Method: ${method}\n` +
      (cancelUrl ? `🔗 Cancel URL: ${cancelUrl}\n` : '') +
      `Manage your subscription in SubGuard.`;
  }

  return {
    subject,
    content,
    emailBody,
    emailHtml,
    whatsappText,
  };
}

/**
 * Send an alert directly or generate local fallback links, scoped to a specific user
 */
export async function sendDirectAlert({ subscription, type = 'PRICE_HIKE', channel = 'email' }) {
  const userId = subscription.user_id || 1;

  // Retrieve user-specific notification settings
  const settings = db
    .prepare('SELECT * FROM notification_settings WHERE user_id = ?')
    .get(userId) ||
    db.prepare('SELECT * FROM notification_settings LIMIT 1').get() || {
      email: '',
      whatsapp_number: '',
      enable_price_hike: 1,
      enable_7day: 1,
    };

  const { subject, content, emailBody, emailHtml, whatsappText } =
    buildAlertContent(subscription, type);

  const emailRecipient =
    settings.email || process.env.NOTIFICATION_EMAIL || process.env.SMTP_USER || '';
  const mailtoLink = `mailto:${encodeURIComponent(emailRecipient)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(emailBody)}`;

  const rawPhone =
    settings.whatsapp_number || process.env.NOTIFICATION_WHATSAPP || '';
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  const whatsappLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    whatsappText
  )}`;

  let mode = 'local';
  let message = '';
  let status = 'Ready (Local Mode)';

  if (channel === 'email') {
    const transporter = getEmailTransporter();
    if (transporter && emailRecipient) {
      try {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER || 'subguard@example.com',
          to: emailRecipient,
          subject,
          text: emailBody,
          html: emailHtml,
        });
        mode = 'direct';
        status = 'Sent (Direct Email)';
        message = `Direct HTML email sent to ${emailRecipient}!`;
      } catch (err) {
        console.error('[NotificationService] Direct email failed:', err.message);
        mode = 'local';
        status = 'Failed (Local Draft)';
        message = `Email error: ${err.message}. Set SMTP_USER and SMTP_PASS in server/.env.`;
      }
    } else {
      mode = 'local';
      message = 'Add SMTP_USER and SMTP_PASS to server/.env for direct sending.';
    }
  } else if (channel === 'whatsapp') {
    if (cleanPhone && (process.env.WHATSAPP_TOKEN || process.env.META_WHATSAPP_TOKEN)) {
      try {
        const waSent = await sendWhatsAppMessage(cleanPhone, whatsappText);
        if (waSent) {
          mode = 'direct';
          status = 'Sent (Direct WhatsApp)';
          message = `Direct WhatsApp message sent to ${cleanPhone}!`;
        } else {
          mode = 'local';
          status = 'Failed (Local Draft)';
          message = 'Meta WhatsApp API request failed. Check WHATSAPP_TOKEN in server/.env.';
        }
      } catch (err) {
        console.error('[NotificationService] WhatsApp failed:', err.message);
        mode = 'local';
        status = 'Failed (Local Draft)';
        message = `WhatsApp error: ${err.message}. Set WHATSAPP_TOKEN in server/.env.`;
      }
    } else {
      mode = 'local';
      message = 'Add WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID to server/.env for direct sending.';
    }
  }

  // Insert into alert_logs table scoped to user with explicit UTC ISO timestamp
  const nowIso = new Date().toISOString();
  const insertStmt = db.prepare(`
    INSERT INTO alert_logs (timestamp, type, content, status, subscription_id, mailto_link, whatsapp_link, user_id)
    VALUES (@timestamp, @type, @content, @status, @subscription_id, @mailto_link, @whatsapp_link, @user_id)
  `);

  insertStmt.run({
    timestamp: nowIso,
    type,
    content,
    status,
    subscription_id: subscription.id || null,
    mailto_link: mailtoLink,
    whatsapp_link: whatsappLink,
    user_id: userId,
  });

  return {
    sent: true,
    mode,
    message,
    mailto_link: mailtoLink,
    whatsapp_link: whatsappLink,
    status,
  };
}

/**
 * Trigger an alert for a subscription, scoped to its user
 */
export async function triggerAlert(subscription, type = 'PRICE_HIKE') {
  const userId = subscription.user_id || 1;

  const settings = db
    .prepare('SELECT * FROM notification_settings WHERE user_id = ?')
    .get(userId) ||
    db.prepare('SELECT * FROM notification_settings LIMIT 1').get() || {
      email: '',
      whatsapp_number: '',
      enable_price_hike: 1,
      enable_7day: 1,
    };

  if (type === 'PRICE_HIKE' && !settings.enable_price_hike) {
    return { skipped: true, reason: 'Price hike alerts disabled in settings' };
  }
  if (type === 'RENEWAL_7DAY' && !settings.enable_7day) {
    return { skipped: true, reason: '7-day renewal alerts disabled in settings' };
  }

  const { subject, content, emailBody, emailHtml, whatsappText } =
    buildAlertContent(subscription, type);

  const emailRecipient =
    settings.email || process.env.NOTIFICATION_EMAIL || process.env.SMTP_USER || '';
  const mailtoLink = `mailto:${encodeURIComponent(emailRecipient)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(emailBody)}`;

  const rawPhone =
    settings.whatsapp_number || process.env.NOTIFICATION_WHATSAPP || '';
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  const whatsappLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    whatsappText
  )}`;

  let status = 'Ready (Local Mode)';
  let delivered = false;

  const transporter = getEmailTransporter();
  if (transporter && emailRecipient) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: emailRecipient,
        subject,
        text: emailBody,
        html: emailHtml,
      });
      status = 'Sent (Direct Email)';
      delivered = true;
    } catch (err) {
      console.error('[NotificationService] Email delivery error:', err.message);
    }
  }

  if (cleanPhone) {
    try {
      const waSent = await sendWhatsAppMessage(cleanPhone, whatsappText);
      if (waSent) {
        status = delivered ? 'Sent (Email & WhatsApp)' : 'Sent (Direct WhatsApp)';
        delivered = true;
      }
    } catch (err) {
      console.error('[NotificationService] WhatsApp delivery error:', err.message);
    }
  }

  // Insert into alert_logs with explicit UTC ISO timestamp
  const nowIso = new Date().toISOString();
  const insertStmt = db.prepare(`
    INSERT INTO alert_logs (timestamp, type, content, status, subscription_id, mailto_link, whatsapp_link, user_id)
    VALUES (@timestamp, @type, @content, @status, @subscription_id, @mailto_link, @whatsapp_link, @user_id)
  `);

  const result = insertStmt.run({
    timestamp: nowIso,
    type,
    content,
    status,
    subscription_id: subscription.id || null,
    mailto_link: mailtoLink,
    whatsapp_link: whatsappLink,
    user_id: userId,
  });

  return {
    id: result.lastInsertRowid,
    type,
    content,
    status,
    subscription_id: subscription.id || null,
    mailto_link: mailtoLink,
    whatsapp_link: whatsappLink,
    timestamp: nowIso,
  };
}

/**
 * Checks for upcoming renewals (3-7 days) and unalerted price hikes.
 */
export async function checkRenewalsAndAlerts() {
  console.log('[NotificationService] Checking 7-day upcoming renewals and price hikes across users...');

  // 1. Check subscriptions renewing in next 7 days that haven't been reviewed
  const upcomingSubs = db
    .prepare(
      `
    SELECT * FROM subscriptions
    WHERE date(next_renewal_date) BETWEEN date('now') AND date('now', '+7 days')
      AND (reviewed_cycle IS NULL OR reviewed_cycle = 0)
  `
    )
    .all();

  for (const sub of upcomingSubs) {
    const alreadyAlerted = db
      .prepare(
        `
      SELECT id FROM alert_logs
      WHERE subscription_id = ? AND type = 'RENEWAL_7DAY' AND date(timestamp) = date('now')
    `
      )
      .get(sub.id);

    if (!alreadyAlerted) {
      console.log(`[NotificationService] Triggering 7-day renewal alert for: ${sub.name} (user ${sub.user_id})`);
      await triggerAlert(sub, 'RENEWAL_7DAY');
    }
  }

  // 2. Check price hikes (cost > previous_cost)
  const priceHikeSubs = db
    .prepare(
      `
    SELECT * FROM subscriptions
    WHERE previous_cost IS NOT NULL AND cost > previous_cost
  `
    )
    .all();

  for (const sub of priceHikeSubs) {
    const alreadyAlerted = db
      .prepare(
        `
      SELECT id FROM alert_logs
      WHERE subscription_id = ? AND type = 'PRICE_HIKE' AND date(timestamp) = date('now')
    `
      )
      .get(sub.id);

    if (!alreadyAlerted) {
      console.log(`[NotificationService] Triggering price-hike alert for: ${sub.name} (user ${sub.user_id})`);
      await triggerAlert(sub, 'PRICE_HIKE');
    }
  }
}

/**
 * Starts the daily 9:00 AM cron schedule
 */
export function startNotificationCron() {
  cron.schedule('0 9 * * *', async () => {
    console.log('[NotificationService] Daily 9:00 AM scheduled check starting...');
    try {
      await checkRenewalsAndAlerts();
    } catch (err) {
      console.error('[NotificationService] Cron check failed:', err);
    }
  });

  console.log('[NotificationService] Daily cron registered (0 9 * * *).');
}
