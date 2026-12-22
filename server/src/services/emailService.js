const nodemailer = require('nodemailer');

let cachedTransporter = null;
let transporterMode = 'uninitialized';

async function getTransporter() {
  if (cachedTransporter) return { transporter: cachedTransporter, mode: transporterMode };

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    transporterMode = 'smtp';
    return { transporter: cachedTransporter, mode: transporterMode };
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    transporterMode = 'ethereal';
    console.log(`Email service using Ethereal test account: ${testAccount.user}`);
    return { transporter: cachedTransporter, mode: transporterMode };
  } catch (err) {
    transporterMode = 'console';
    console.warn(`SMTP/Ethereal unavailable (${err.message}); emails will be logged to console.`);
    return { transporter: null, mode: transporterMode };
  }
}

async function sendEmailSafe({ to, subject, html, text, type }) {
  const from = process.env.SMTP_FROM || '"Round Store" <no-reply@roundstore.com>';
  try {
    const { transporter, mode } = await getTransporter();
    if (!transporter) {
      console.log(`[EMAIL:${type}] To: ${to} | Subject: ${subject}\n${text}`);
      return { type, to, status: 'Sent', messageId: `console-${Date.now()}`, previewUrl: null };
    }

    const info = await transporter.sendMail({ from, to, subject, html, text });
    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`[EMAIL:${type}] Sent to ${to} | Preview: ${previewUrl}`);
    } else {
      console.log(`[EMAIL:${type}] Sent to ${to} | MessageId: ${info.messageId}`);
    }
    return {
      type,
      to,
      status: 'Sent',
      messageId: info.messageId,
      previewUrl: previewUrl || null,
    };
  } catch (err) {
    console.error(`[EMAIL:${type}] Failed sending to ${to}:`, err.message);
    return {
      type,
      to,
      status: 'Failed',
      error: err.message,
    };
  }
}

function formatCurrency(amount) {
  return `Rs. ${Number(amount || 0).toFixed(2)}`;
}

function formatOrderItemsHtml(items) {
  return items
    .map(
      (i) =>
        `<li><strong>${i.name}</strong> (${i.colour} / ${i.size}) x ${i.quantity} — ${formatCurrency(
          i.itemTotal
        )}</li>`
    )
    .join('');
}

async function sendOtpEmail({ to, otp, expiryMinutes }) {
  const subject = `Your Login OTP: ${otp} (Valid for ${expiryMinutes} minutes)`;
  const text = `Your Round Store verification OTP is ${otp}. It expires in ${expiryMinutes} minutes. Do not share this code with anyone.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h2 style="margin-top:0; color:#111827;">Round Store Login Verification</h2>
      <p>Use the one-time password below to sign in to your account:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px 20px; background: #f3f4f6; border-radius: 6px; text-align: center; color: #111827;">
        ${otp}
      </div>
      <p style="margin-top: 16px; color: #4b5563;">This OTP is valid for <strong>${expiryMinutes} minutes</strong>.</p>
      <p style="font-size: 12px; color: #9ca3af;">If you did not request this login, please ignore this email.</p>
    </div>
  `;
  return sendEmailSafe({ to, subject, html, text, type: 'OTP' });
}

async function sendOrderSuccessEmails(order) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL || 'admin@roundstore.com';
  const itemsHtml = formatOrderItemsHtml(order.items);

  const customerLog = await sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Order Confirmed — ${order.orderId}`,
    text: `Thank you for your order ${order.orderId}! Status: ${order.orderStatus}. Total Paid: ${formatCurrency(
      order.pricing.finalPayable
    )}.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #065f46; margin-top: 0;">Order Confirmed & Processing</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Your payment was successful and your order <strong>${order.orderId}</strong> is now <strong>${order.orderStatus}</strong>.</p>
        <h3>Order Summary</h3>
        <ul>${itemsHtml}</ul>
        <p><strong>Total Amount Paid:</strong> ${formatCurrency(order.pricing.finalPayable)}</p>
        <p>You can view your order details and download your PDF invoice from your User Dashboard.</p>
      </div>
    `,
    type: 'Order confirmation',
  });

  const adminLog = await sendEmailSafe({
    to: adminEmail,
    subject: `New Order Received — ${order.orderId} (${formatCurrency(order.pricing.finalPayable)})`,
    text: `New successful order ${order.orderId} from ${order.customerDetails.name} (${order.customerDetails.email}). Total: ${formatCurrency(
      order.pricing.finalPayable
    )}.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="margin-top:0;">New Order Notification</h2>
        <p><strong>Order ID:</strong> ${order.orderId}</p>
        <p><strong>Customer:</strong> ${order.customerDetails.name} (${order.customerDetails.email})</p>
        <p><strong>Payment Status:</strong> ${order.paymentStatus} | <strong>Order Status:</strong> ${order.orderStatus}</p>
        <ul>${itemsHtml}</ul>
        <p><strong>Final Payable:</strong> ${formatCurrency(order.pricing.finalPayable)}</p>
      </div>
    `,
    type: 'Admin new order',
  });

  return [customerLog, adminLog];
}

async function sendOrderFailedEmails(order) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL || 'admin@roundstore.com';

  const customerLog = await sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Payment Failed — Order ${order.orderId}`,
    text: `Your payment for order ${order.orderId} (${formatCurrency(
      order.pricing.finalPayable
    )}) failed. No stock was deducted. If amount was debited, our team will review and update you.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #fee2e2; border-radius: 8px;">
        <h2 style="color: #991b1b; margin-top: 0;">Payment Failure Notification</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Unfortunately, the payment for your order <strong>${order.orderId}</strong> (${formatCurrency(
      order.pricing.finalPayable
    )}) could not be completed.</p>
        <p>No inventory was deducted. You may retry placing your order or contact support if you need assistance.</p>
      </div>
    `,
    type: 'Payment failure',
  });

  const adminLog = await sendEmailSafe({
    to: adminEmail,
    subject: `Failed Order Alert — ${order.orderId}`,
    text: `Order ${order.orderId} by ${order.customerDetails.name} (${order.customerDetails.email}) failed payment. Review in Admin Dashboard.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #fee2e2; border-radius: 8px;">
        <h2 style="color: #991b1b; margin-top: 0;">Failed Order Notification</h2>
        <p><strong>Order ID:</strong> ${order.orderId}</p>
        <p><strong>Customer:</strong> ${order.customerDetails.name} (${order.customerDetails.email})</p>
        <p><strong>Amount:</strong> ${formatCurrency(order.pricing.finalPayable)}</p>
        <p>Log in to the Admin Dashboard to approve as Success or mark as Cancelled.</p>
      </div>
    `,
    type: 'Admin failed order',
  });

  return [customerLog, adminLog];
}

async function sendFailedOrderApprovedEmail(order) {
  const itemsHtml = formatOrderItemsHtml(order.items);
  return sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Order Approved & Confirmed — ${order.orderId}`,
    text: `Good news! Your order ${order.orderId} has been approved as Successful and is now On Process. Total: ${formatCurrency(
      order.pricing.finalPayable
    )}.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #d1fae5; border-radius: 8px;">
        <h2 style="color: #065f46; margin-top: 0;">Order Payment Verified & Confirmed</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Your order <strong>${order.orderId}</strong> has been verified by our team and is now <strong>${order.orderStatus}</strong>.</p>
        <ul>${itemsHtml}</ul>
        <p><strong>Total Amount:</strong> ${formatCurrency(order.pricing.finalPayable)}</p>
        <p>Your order and PDF invoice are now available in your User Dashboard.</p>
      </div>
    `,
    type: 'Failed order approved',
  });
}

async function sendOrderCancelledEmail(order) {
  return sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Order Cancelled — ${order.orderId}`,
    text: `Your order ${order.orderId} has been marked as Cancelled.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #991b1b; margin-top: 0;">Order Cancelled</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Your order <strong>${order.orderId}</strong> has been cancelled.</p>
        <p>If you have any questions, please reach out to our support team.</p>
      </div>
    `,
    type: 'Cancellation',
  });
}

async function sendOrderShippedEmail(order) {
  return sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Order Shipped — ${order.orderId}`,
    text: `Your order ${order.orderId} has been shipped! Tracking ID: ${order.shipment.trackingId}. Track here: ${order.shipment.trackingLink}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #dbeafe; border-radius: 8px;">
        <h2 style="color: #1e40af; margin-top: 0;">Your Order Has Shipped!</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Your order <strong>${order.orderId}</strong> is on its way.</p>
        <p><strong>Tracking ID:</strong> ${order.shipment.trackingId}</p>
        <p><strong>Tracking Link:</strong> <a href="${order.shipment.trackingLink}">${order.shipment.trackingLink}</a></p>
      </div>
    `,
    type: 'Shipment',
  });
}

async function sendOrderDeliveredEmail(order) {
  return sendEmailSafe({
    to: order.customerDetails.email,
    subject: `Order Delivered — ${order.orderId}`,
    text: `Your order ${order.orderId} has been delivered! Thank you for shopping with Round Store.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #d1fae5; border-radius: 8px;">
        <h2 style="color: #065f46; margin-top: 0;">Order Delivered</h2>
        <p>Hi ${order.customerDetails.name},</p>
        <p>Your order <strong>${order.orderId}</strong> has been marked as <strong>Delivered</strong>.</p>
        <p>Thank you for shopping with Round Store!</p>
      </div>
    `,
    type: 'Delivery',
  });
}

module.exports = {
  sendOtpEmail,
  sendOrderSuccessEmails,
  sendOrderFailedEmails,
  sendFailedOrderApprovedEmail,
  sendOrderCancelledEmail,
  sendOrderShippedEmail,
  sendOrderDeliveredEmail,
};
