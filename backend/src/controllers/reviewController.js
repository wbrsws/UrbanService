import { query, getClient } from '../config/db.js';

/**
 * POST /api/reviews
 * Protected (CUSTOMER)
 * Body: { booking_id, rating (1-5), comment? }
 */
export async function submitReview(req, res, next) {
  const client = await getClient();
  try {
    const customerId = req.user.id;
    const bookingId = Number.parseInt(req.body.booking_id, 10);
    const rating = Number.parseInt(req.body.rating, 10);
    const comment = req.body.comment ? String(req.body.comment).trim() : null;

    if (Number.isNaN(bookingId) || Number.isNaN(rating) || rating < 1 || rating > 5) {
      client.release();
      return res.status(400).json({ error: 'booking_id and rating (integer 1 to 5) are required' });
    }

    await client.query('BEGIN');

    // 1. Verify booking belongs to customer, is COMPLETED, and has an assigned partner
    const bookingRes = await client.query(
      `
      SELECT id, customer_id, partner_id, status
      FROM bookings
      WHERE id = $1
      FOR UPDATE;
      `,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = bookingRes.rows[0];

    if (booking.customer_id !== customerId) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(403).json({ error: 'You can only review your own bookings' });
    }

    if (booking.status !== 'COMPLETED') {
      await client.query('ROLLBACK');
      client.release();
      return res.status(400).json({ error: 'Only completed bookings can be reviewed' });
    }

    if (!booking.partner_id) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(400).json({ error: 'No partner was assigned to this booking' });
    }

    // 2. Prevent duplicate reviews for the same booking
    const existingRes = await client.query(
      `SELECT id FROM reviews WHERE booking_id = $1 LIMIT 1;`,
      [bookingId]
    );
    if (existingRes.rows.length > 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(409).json({ error: 'You have already submitted a review for this booking' });
    }

    // 3. Insert review record
    const reviewRes = await client.query(
      `
      INSERT INTO reviews (booking_id, customer_id, partner_id, rating, comment)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, booking_id, partner_id, rating, comment, created_at;
      `,
      [bookingId, customerId, booking.partner_id, rating, comment]
    );

    // 4. Recompute partner average_rating & total_reviews directly from reviews table
    const statsRes = await client.query(
      `
      UPDATE partner_profiles pp
      SET
        total_reviews = agg.cnt,
        average_rating = agg.avg_rating
      FROM (
        SELECT
          COUNT(*)::int AS cnt,
          ROUND(AVG(rating)::numeric, 2) AS avg_rating
        FROM reviews
        WHERE partner_id = $1
      ) agg
      WHERE pp.id = $1
      RETURNING pp.id, pp.average_rating, pp.total_reviews;
      `,
      [booking.partner_id]
    );

    await client.query('COMMIT');
    client.release();

    return res.status(201).json({
      review: reviewRes.rows[0],
      partner_rating: statsRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    next(err);
  }
}

/**
 * GET /api/reviews/partner/:partnerId
 * Public: lists recent reviews for a partner
 */
export async function getPartnerReviews(req, res, next) {
  try {
    const partnerId = Number.parseInt(req.params.partnerId, 10);
    if (Number.isNaN(partnerId)) {
      return res.status(400).json({ error: 'Valid partnerId is required' });
    }

    const { rows } = await query(
      `
      SELECT
        r.id,
        r.rating,
        r.comment,
        r.created_at,
        u.full_name AS customer_name,
        s.title AS service_title
      FROM reviews r
      JOIN users u ON u.id = r.customer_id
      JOIN bookings b ON b.id = r.booking_id
      JOIN services s ON s.id = b.service_id
      WHERE r.partner_id = $1
      ORDER BY r.created_at DESC
      LIMIT 25;
      `,
      [partnerId]
    );

    return res.status(200).json({ reviews: rows });
  } catch (err) {
    next(err);
  }
}