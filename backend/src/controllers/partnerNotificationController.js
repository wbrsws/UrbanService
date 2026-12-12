
import { query } from '../config/db.js';

/**
 * Resolve the authenticated user's partner profile.
 */
async function getAuthenticatedPartnerId(userId) {
  const { rows } = await query(
    `
      SELECT id
      FROM partner_profiles
      WHERE user_id = $1
      LIMIT 1;
    `,
    [userId]
  );

  return rows[0]?.id ?? null;
}

/**
 * GET /api/partner/notifications
 *
 * Returns unread notifications for the authenticated partner.
 * Optional query parameter: limit (maximum 100).
 */
export async function getPartnerNotifications(req, res, next) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const partnerId = await getAuthenticatedPartnerId(userId);

    if (!partnerId) {
      return res.status(403).json({
        success: false,
        message: 'Partner profile not found.',
      });
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 100)
      : 50;

    const [notificationResult, countResult] = await Promise.all([
      query(
        `
          SELECT
            id,
            partner_id,
            booking_id,
            type,
            title,
            message,
            is_read,
            created_at
          FROM partner_notifications
          WHERE partner_id = $1
            AND is_read = FALSE
          ORDER BY created_at DESC, id DESC
          LIMIT $2;
        `,
        [partnerId, limit]
      ),

      query(
        `
          SELECT COUNT(*)::int AS unread_count
          FROM partner_notifications
          WHERE partner_id = $1
            AND is_read = FALSE;
        `,
        [partnerId]
      ),
    ]);

    return res.status(200).json({
      success: true,
      unread_count: countResult.rows[0].unread_count,
      notifications: notificationResult.rows,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/partner/notifications/:notificationId/read
 *
 * Marks one notification as read.
 * The notification must belong to the authenticated partner.
 */
export async function markPartnerNotificationRead(req, res, next) {
  try {
    const userId = req.user?.id;
    const notificationId = Number.parseInt(
      req.params.notificationId,
      10
    );

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID.',
      });
    }

    const partnerId = await getAuthenticatedPartnerId(userId);

    if (!partnerId) {
      return res.status(403).json({
        success: false,
        message: 'Partner profile not found.',
      });
    }

    const { rows } = await query(
      `
        UPDATE partner_notifications
        SET is_read = TRUE
        WHERE id = $1
          AND partner_id = $2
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
      [notificationId, partnerId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      notification: rows[0],
    });
  } catch (error) {
    next(error);
  }
}
