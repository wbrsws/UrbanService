
import { query } from '../config/db.js';

const WEBHOOK_TIMEOUT_MS = 5000;

function buildBookingNotification(booking) {
  const title = `New Job Assigned: ${booking.service_title}`;

  const message =
    `${booking.booking_code} • ` +
    `${booking.scheduled_date} (${booking.scheduled_slot}) • ` +
    `₹${Number(booking.gross_amount || 0).toFixed(2)} ` +
    `(${booking.payment_method})`;

  return { title, message };
}

async function saveInAppNotification(partnerId, booking, title, message) {
  const { rows } = await query(
    `
      INSERT INTO partner_notifications (
        partner_id,
        booking_id,
        type,
        title,
        message
      )
      VALUES ($1, $2, 'BOOKING_ASSIGNED', $3, $4)
      RETURNING
        id,
        partner_id,
        booking_id,
        type,
        title,
        message,
        is_read,
        created_at;
    `,
    [partnerId, booking.id, title, message]
  );

  return rows[0];
}

function emitSocketNotification(partnerId, notification, booking) {
  if (!global.io) {
    return false;
  }

  global.io.to(`partner_${partnerId}`).emit('booking:assigned', {
    notification,
    booking,
  });

  return true;
}

async function sendExternalNotification({
  partnerPhone,
  title,
  message,
  booking,
}) {
  const webhookUrl = process.env.NOTIFY_WEBHOOK_URL;

  if (!partnerPhone || !webhookUrl) {
    return false;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      body: JSON.stringify({
        phone: partnerPhone,
        title,
        message,
        booking,
      }),
    });

    if (!response.ok) {
      throw new Error(`Webhook returned HTTP ${response.status}`);
    }

    return true;
  } catch (error) {
    console.error(
      '[NOTIFICATION] External notification failed:',
      error.message
    );

    return false;
  }
}

export async function notifyPartnerBookingAssigned({
  partnerId,
  partnerPhone,
  booking,
}) {
  if (!partnerId || !booking?.id) {
    console.error(
      '[NOTIFICATION] Partner ID and booking ID are required.'
    );

    return {
      success: false,
      reason: 'INVALID_NOTIFICATION_DATA',
    };
  }

  const { title, message } = buildBookingNotification(booking);

  let notification = {
    partner_id: partnerId,
    booking_id: booking.id,
    type: 'BOOKING_ASSIGNED',
    title,
    message,
    is_read: false,
    created_at: new Date(),
  };

  const result = {
    success: true,
    inApp: false,
    socket: false,
    external: false,
  };

  // 1. Save in-app notification
  try {
    notification = await saveInAppNotification(
      partnerId,
      booking,
      title,
      message
    );

    result.inApp = true;
  } catch (error) {
    console.error(
      '[NOTIFICATION] Database notification failed:',
      error.message
    );
  }

  // 2. Emit Socket.IO notification
  try {
    result.socket = emitSocketNotification(
      partnerId,
      notification,
      booking
    );
  } catch (error) {
    console.error(
      '[NOTIFICATION] Socket.IO notification failed:',
      error.message
    );
  }

  // 3. Send external notification, if configured
  result.external = await sendExternalNotification({
    partnerPhone,
    title,
    message,
    booking,
  });

  return result;
}
