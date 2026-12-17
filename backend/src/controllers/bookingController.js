import crypto from 'crypto';
import Razorpay from 'razorpay';
import { query, getClient } from '../config/db.js';
import {
  findAvailablePartner,
  getAvailableSlots,
  isSlotPastForDate,
  exceedsWorkCutoff,
} from '../services/dispatchService.js';
import { notifyPartnerBookingAssigned } from '../services/notificationService.js';

const round2 = (value) => Number((Number(value) || 0).toFixed(2));

/**
 * Calculates service tax (Section 9(5) 8% for Housekeeping; 0% for unregistered
 * AC Servicing, Skincare, and Make-up), 10% platform commission, and 18% GST on commission.
 * Assumes `grossAmount` is tax-inclusive when `isSec95` is true.
 */
function calculateBookingFinancials({
  grossAmount,
  isSec95 = false,
  serviceGstRate = 5,
  commissionRate = 10,
  commissionGstRate = 18,
}) {
  const gross = round2(grossAmount);
  const effectiveServiceTaxRate = isSec95 ? Number(serviceGstRate ?? 5) : 0;
  const effectiveCommissionRate = Number(commissionRate ?? 10);
  const effectiveCommissionGstRate = Number(commissionGstRate ?? 18);

  let taxableServiceAmount = gross;
  let serviceGstAmount = 0;

  if (isSec95 && effectiveServiceTaxRate > 0) {
    taxableServiceAmount = round2(gross / (1 + effectiveServiceTaxRate / 100));
    serviceGstAmount = round2(gross - taxableServiceAmount);
  }

  const commissionAmount = round2((taxableServiceAmount * effectiveCommissionRate) / 100);
  const commissionGstAmount = round2((commissionAmount * effectiveCommissionGstRate) / 100);

  // Platform fee = 10% commission + 18% GST on commission
  const platformFee = round2(commissionAmount + commissionGstAmount);

  // Total collected from partner on completion = platform fee + Sec 9(5) tax (if applicable)
  const totalPartnerDeduction = round2(platformFee + serviceGstAmount);
  const partnerEarning = round2(gross - totalPartnerDeduction);

  return {
    is_sec_9_5: Boolean(isSec95),
    gross_amount: gross,
    taxable_service_amount: taxableServiceAmount,
    service_gst_rate: effectiveServiceTaxRate,
    service_gst_amount: serviceGstAmount,
    commission_rate: effectiveCommissionRate,
    commission_amount: commissionAmount,
    commission_gst_rate: effectiveCommissionGstRate,
    commission_gst_amount: commissionGstAmount,
    platform_fee: platformFee,
    total_partner_deduction: totalPartnerDeduction,
    partner_earning: partnerEarning,
  };
}

function isHousekeepingCategory(category) {
  const normalized = String(category || '').toLowerCase();
  return normalized.includes('housekeep') || normalized.includes('clean');
}

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured');
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export async function getBookingAvailability(req, res, next) {
  try {
    const serviceId = Number.parseInt(req.query.service_id, 10);
    const requestedZoneId = req.query.zone_id ? Number.parseInt(req.query.zone_id, 10) : Number.NaN;
    const lat = Number.parseFloat(req.query.lat);
    const lng = Number.parseFloat(req.query.lng);
    const scheduledDate = String(req.query.date || '').trim();
    const rawQty = req.query.quantity === undefined ? 1 : Number.parseInt(req.query.quantity, 10);

    if (Number.isNaN(serviceId) || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      return res.status(400).json({
        error: 'Valid service_id and date (YYYY-MM-DD) are required.',
      });
    }

    if (Number.isNaN(rawQty) || rawQty < 1 || rawQty > 10) {
      return res.status(400).json({
        error: 'quantity must be an integer between 1 and 10.',
      });
    }

    let resolvedZoneId = requestedZoneId;

    if (req.query.zone_id !== undefined && Number.isNaN(requestedZoneId)) {
      return res.status(400).json({ error: 'zone_id must be a valid integer.' });
    }

    if ((!Number.isNaN(lat) && Number.isNaN(lng)) || (Number.isNaN(lat) && !Number.isNaN(lng))) {
      return res.status(400).json({ error: 'Both lat and lng must be supplied together.' });
    }

    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return res.status(400).json({ error: 'Invalid latitude or longitude.' });
      }
      const zoneRes = await query(
        `
        SELECT id
        FROM service_zones
        WHERE is_active = TRUE
          AND ST_Contains(boundary, ST_SetSRID(ST_MakePoint($1, $2), 4326))
        LIMIT 1;
        `,
        [lng, lat]
      );
      if (zoneRes.rows.length === 0) {
        return res.status(400).json({ error: 'Coordinates are outside active service zones.' });
      }
      resolvedZoneId = zoneRes.rows[0].id;
    }

    if (Number.isNaN(resolvedZoneId)) {
      return res.status(400).json({ error: 'Either zone_id or valid lat/lng is required.' });
    }

    const serviceRes = await query(
      `
      SELECT id, category, duration_mins
      FROM services
      WHERE id = $1 AND zone_id = $2 AND is_active = TRUE;
      `,
      [serviceId, resolvedZoneId]
    );

    if (serviceRes.rows.length === 0) {
      return res.status(404).json({ error: 'Service not found in this zone.' });
    }

    const service = serviceRes.rows[0];
    
const slots = await getAvailableSlots({
  zoneId: resolvedZoneId,
  serviceId: service.id,
  category: service.category,
  scheduledDate,
  durationMins: service.duration_mins,
  quantity: rawQty,
});

    return res.json({
      zone_id: resolvedZoneId,
      service_id: serviceId,
      date: scheduledDate,
      quantity: rawQty,
      duration_mins: service.duration_mins,
      slots,
    });
  } catch (err) {
    next(err);
  }
}

function generateBookingCode() {
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BK-${Date.now().toString().slice(-6)}-${randomPart}`;
}

function generateCompletionOtp() {
  return String(crypto.randomInt(1000, 10000));
}

/**
 * POST /api/bookings
 * Protected (CUSTOMER)
 * Body: { service_id, zone_id, lat, lng, address_line, scheduled_date, scheduled_slot, payment_method, quantity }
 */
export async function createBooking(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const customerId = req.user.id;
    const serviceId = Number.parseInt(req.body.service_id, 10);
    const requestedZoneId = req.body.zone_id ? Number.parseInt(req.body.zone_id, 10) : Number.NaN;
    const lat = Number.parseFloat(req.body.lat);
    const lng = Number.parseFloat(req.body.lng);
    const addressLine = String(req.body.address_line || '').trim();
    const scheduledDate = String(req.body.scheduled_date || '').trim();
    const scheduledSlot = String(req.body.scheduled_slot || '').trim();
    const paymentMethod = String(req.body.payment_method || 'COD').toUpperCase();
    const rawQty = req.body.quantity === undefined ? 1 : Number.parseInt(req.body.quantity, 10);

    if (
      Number.isNaN(serviceId) ||
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      !addressLine ||
      !scheduledDate ||
      !scheduledSlot
    ) {
      return res.status(400).json({
        error:
          'service_id, valid lat/lng, address_line, scheduled_date, and scheduled_slot are required',
      });
    }

    if (Number.isNaN(rawQty) || rawQty < 1 || rawQty > 10) {
      return res.status(400).json({ error: 'quantity must be an integer between 1 and 10' });
    }

    if (!['COD', 'ONLINE'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'payment_method must be COD or ONLINE' });
    }

    if (req.body.zone_id !== undefined && Number.isNaN(requestedZoneId)) {
      return res.status(400).json({ error: 'zone_id must be a valid integer.' });
    }

    const quantity = rawQty;

    await client.query('BEGIN');
    transactionStarted = true;

    // 1. Verify customer coordinates lie inside an active PostGIS service zone
    const zoneRes = await client.query(
      `
      SELECT id, zone_name, city
      FROM service_zones
      WHERE is_active = TRUE
        AND ST_Contains(boundary, ST_SetSRID(ST_MakePoint($1, $2), 4326))
      LIMIT 1;
      `,
      [lng, lat]
    );

    if (zoneRes.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        error: 'Selected coordinates are outside all active service zones.',
      });
    }

    const verifiedZone = zoneRes.rows[0];
    if (!Number.isNaN(requestedZoneId) && requestedZoneId !== verifiedZone.id) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        error: 'Coordinates do not match the requested service zone.',
      });
    }

    // 2. Fetch and validate the service within this verified zone
    const serviceRes = await client.query(
      `
      SELECT
        id,
        zone_id,
        category,
        title,
        base_price,
        duration_mins,
        COALESCE(is_sec_9_5, FALSE) AS is_sec_9_5,
        COALESCE(service_gst_rate, 0) AS service_gst_rate
      FROM services
      WHERE id = $1 AND zone_id = $2 AND is_active = TRUE;
      `,
      [serviceId, verifiedZone.id]
    );

    if (serviceRes.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({
        error: 'Service is not available in this service zone.',
      });
    }

    const service = serviceRes.rows[0];
    const unitPrice = Number(service.base_price);
    const grossAmount = round2(unitPrice * quantity);

    if (isSlotPastForDate(scheduledDate, scheduledSlot, 0)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        error: 'Selected time slot has already passed. Please choose an upcoming slot.',
      });
    }

    if (exceedsWorkCutoff(scheduledSlot, service.duration_mins, quantity)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        error: 'Selected slot and quantity exceed the 9:00 PM IST working cutoff.',
      });
    }

    // 3. Auto-dispatch an available, unregistered verified partner in this zone & category

    
const matchedPartner = await findAvailablePartner(
  {
    serviceId: service.id, // Required by dispatchService
    zoneId: verifiedZone.id,
    category: service.category,
    scheduledDate,
    scheduledSlot,
    durationMins: service.duration_mins,
    quantity,
  },
  client
);

    if (!matchedPartner) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({
        error:
          'No service partner is available for the selected date and time slot. Please choose another available slot.',
      });
    }

    const partnerId = matchedPartner.partner_id;
    const bookingStatus = 'ASSIGNED';

    // Default platform commission is 10% (+ 18% GST on commission); Housekeeping also carries 18% Sec 9(5) tax
    const isSec95 = Boolean(service.is_sec_9_5) || isHousekeepingCategory(service.category);
    const serviceGstRate = isSec95
      ? Number(service.service_gst_rate) > 0
        ? Number(service.service_gst_rate)
        : 5
      : 0;
    const commissionRate =
      matchedPartner.commission_rate !== undefined && matchedPartner.commission_rate !== null
        ? Number(matchedPartner.commission_rate)
        : 10;

    const financials = calculateBookingFinancials({
      grossAmount,
      isSec95,
      serviceGstRate,
      commissionRate,
      commissionGstRate: 18,
    });

    const bookingCode = generateBookingCode();
    const completionOtp = generateCompletionOtp();

    // 4. Insert booking record with PostGIS customer_location point and full tax/commission split
    const bookingInsertRes = await client.query(
      `
      INSERT INTO bookings (
        booking_code,
        customer_id,
        partner_id,
        zone_id,
        service_id,
        quantity,
        address_line,
        customer_location,
        scheduled_date,
        scheduled_slot,
        gross_amount,
        is_sec_9_5,
        taxable_service_amount,
        service_gst_rate,
        service_gst_amount,
        commission_rate,
        commission_amount,
        commission_gst_rate,
        commission_gst_amount,
        platform_fee,
        total_partner_deduction,
        partner_earning,
        completion_otp,
        status
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        ST_SetSRID(ST_MakePoint($8, $9), 4326),
        $10::date, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25
      )
      RETURNING
        id,
        booking_code,
        customer_id,
        partner_id,
        zone_id,
        service_id,
        quantity,
        address_line,
        TO_CHAR(scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
        scheduled_slot,
        gross_amount,
        is_sec_9_5,
        taxable_service_amount,
        service_gst_rate,
        service_gst_amount,
        commission_rate,
        commission_amount,
        commission_gst_rate,
        commission_gst_amount,
        platform_fee,
        total_partner_deduction,
        partner_earning,
        completion_otp,
        status,
        created_at;
      `,
      [
        bookingCode,
        customerId,
        partnerId,
        verifiedZone.id,
        service.id,
        quantity,
        addressLine,
        lng,
        lat,
        scheduledDate,
        scheduledSlot,
        financials.gross_amount,
        financials.is_sec_9_5,
        financials.taxable_service_amount,
        financials.service_gst_rate,
        financials.service_gst_amount,
        financials.commission_rate,
        financials.commission_amount,
        financials.commission_gst_rate,
        financials.commission_gst_amount,
        financials.platform_fee,
        financials.total_partner_deduction,
        financials.partner_earning,
        completionOtp,
        bookingStatus,
      ]
    );

    const createdBooking = bookingInsertRes.rows[0];

    // 5. Create initial payment record (and Razorpay order if ONLINE)
    const provider = paymentMethod === 'ONLINE' ? 'RAZORPAY' : 'CASH';
    let razorpayOrderPayload = null;
    let gatewayOrderId = null;

    if (paymentMethod === 'ONLINE') {
      const razorpay = getRazorpayClient();
      const amountInPaise = Math.round(grossAmount * 100);

      const rpOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: createdBooking.booking_code,
        notes: {
          booking_id: String(createdBooking.id),
          booking_code: createdBooking.booking_code,
          customer_id: String(customerId),
        },
      });

      gatewayOrderId = rpOrder.id;
      razorpayOrderPayload = {
        id: rpOrder.id,
        amount: rpOrder.amount,
        currency: rpOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      };
    }

    await client.query(
      `
      INSERT INTO payments (booking_id, payment_method, provider, amount, status, gateway_order_id)
      VALUES ($1, $2, $3, $4, 'PENDING', $5);
      `,
      [createdBooking.id, paymentMethod, provider, grossAmount, gatewayOrderId]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    // Notify the assigned partner after the booking transaction is committed.
    // A notification failure must not reverse or fail an already-created booking.
    try {
      await notifyPartnerBookingAssigned({
        partnerId,
        partnerPhone: matchedPartner.partner_phone,
        partnerName: matchedPartner.partner_name,
        booking: {
          id: createdBooking.id,
          booking_code: createdBooking.booking_code,
          service_title: service.title,
          scheduled_date: createdBooking.scheduled_date,
          scheduled_slot: createdBooking.scheduled_slot,
          address_line: addressLine,
          gross_amount: financials.gross_amount,
          payment_method: paymentMethod,
        },
      });
    } catch (notificationError) {
      console.error(
        '[BOOKING NOTIFICATION] Failed to notify assigned partner:',
        notificationError
      );
    }

    return res.status(201).json({
      booking: {
        ...createdBooking,
        service_title: service.title,
        service_category: service.category,
        zone_name: verifiedZone.zone_name,
        payment_method: paymentMethod,
        payment_status: 'PENDING',
        partner_name: matchedPartner.partner_name,
        partner_phone: matchedPartner.partner_phone,
      },
      ...(razorpayOrderPayload ? { razorpayOrder: razorpayOrderPayload } : {}),
    });
  } catch (err) {
    if (transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/payments/razorpay/verify
 * Protected (CUSTOMER)
 * Body: { booking_id, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 */
export async function verifyRazorpayPayment(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const customerId = req.user.id;
    const bookingId = Number.parseInt(req.body.booking_id, 10);
    const orderId = String(req.body.razorpay_order_id || '').trim();
    const paymentId = String(req.body.razorpay_payment_id || '').trim();
    const signature = String(req.body.razorpay_signature || '').trim();

    if (Number.isNaN(bookingId) || !orderId || !paymentId || !signature) {
      return res.status(400).json({
        error:
          'booking_id, razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'Razorpay key secret is not configured' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'utf8');
    const expBuffer = Buffer.from(expectedSignature, 'utf8');

    if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
      return res.status(400).json({ error: 'Invalid Razorpay payment signature' });
    }

    await client.query('BEGIN');
    transactionStarted = true;

    const bookingRes = await client.query(
      `
      SELECT
        b.*,
        s.title AS service_title,
        s.category AS service_category,
        sz.zone_name,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,
        pay.id AS payment_id,
        pay.status AS payment_status,
        pay.gateway_order_id
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN service_zones sz ON sz.id = b.zone_id
      LEFT JOIN partner_profiles pp ON pp.id = b.partner_id
      LEFT JOIN users pu ON pu.id = pp.user_id
      LEFT JOIN payments pay ON pay.booking_id = b.id
      WHERE b.id = $1 AND b.customer_id = $2
      FOR UPDATE OF b;
      `,
      [bookingId, customerId]
    );

    if (bookingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = bookingRes.rows[0];
    if (booking.gateway_order_id && booking.gateway_order_id !== orderId) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ error: 'Razorpay order ID does not match this booking' });
    }

    await client.query(
      `
      UPDATE payments
      SET
        status = 'PAID',
        gateway_order_id = $1,
        gateway_payment_id = $2,
        paid_at = CURRENT_TIMESTAMP
      WHERE booking_id = $3;
      `,
      [orderId, paymentId, bookingId]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(200).json({
      verified: true,
      booking: {
        ...booking,
        payment_method: 'ONLINE',
        payment_status: 'PAID',
      },
    });
  } catch (err) {
    if (transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * GET /api/bookings/my
 * Protected (CUSTOMER)
 * Returns the authenticated customer's bookings with partner info and completion_otp.
 */
export async function getMyBookings(req, res, next) {
  try {
    const customerId = req.user.id;

    const { rows } = await query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.quantity,
        b.status,
        b.address_line,
        TO_CHAR(b.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
        ST_Y(b.customer_location::geometry) AS customer_lat,
        ST_X(b.customer_location::geometry) AS customer_lng,
        ST_Y(pp.current_location::geometry) AS partner_lat,
        ST_X(pp.current_location::geometry) AS partner_lng,
        pp.location_updated_at AS partner_location_updated_at,
        b.scheduled_slot,
        b.gross_amount,
        b.is_sec_9_5,
        b.taxable_service_amount,
        b.service_gst_rate,
        b.service_gst_amount,
        b.commission_rate,
        b.commission_amount,
        b.commission_gst_rate,
        b.commission_gst_amount,
        b.platform_fee,
        b.total_partner_deduction,
        b.partner_earning,
        b.completion_otp,
        b.created_at,
        b.completed_at,
        s.title AS service_title,
        s.category AS service_category,
        s.duration_mins,
        sz.zone_name,
        sz.city,
        pay.payment_method,
        pay.status AS payment_status,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,
        pp.average_rating AS partner_rating,
        r.id AS review_id,
        r.rating AS review_rating,
        r.comment AS review_comment
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN service_zones sz ON sz.id = b.zone_id
      LEFT JOIN payments pay ON pay.booking_id = b.id
      LEFT JOIN partner_profiles pp ON pp.id = b.partner_id
      LEFT JOIN users pu ON pu.id = pp.user_id
      LEFT JOIN reviews r ON r.booking_id = b.id
      WHERE b.customer_id = $1
      ORDER BY b.created_at DESC, b.id DESC;
      `,
      [customerId]
    );

    return res.status(200).json({ bookings: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/bookings/:id/cancel
 * Customer cancels their own booking while status is PENDING_ASSIGNMENT or ASSIGNED
 */
export async function cancelBooking(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const bookingId = Number.parseInt(req.params.id, 10);
    const customerId = req.user.id;

    if (Number.isNaN(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking id' });
    }

    await client.query('BEGIN');
    transactionStarted = true;

    const bookingRes = await client.query(
      `
      SELECT id, status, partner_id
      FROM bookings
      WHERE id = $1 AND customer_id = $2
      FOR UPDATE;
      `,
      [bookingId, customerId]
    );

    if (bookingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = bookingRes.rows[0];
    if (!['PENDING_ASSIGNMENT', 'ASSIGNED'].includes(booking.status)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({
        error: `Cannot cancel booking once status is ${booking.status}`,
      });
    }

    const updatedRes = await client.query(
      `
      UPDATE bookings
      SET status = 'CANCELLED'
      WHERE id = $1
      RETURNING id, booking_code, status;
      `,
      [bookingId]
    );

    await client.query(
      `
      UPDATE payments
      SET status = 'FAILED'
      WHERE booking_id = $1 AND status = 'PENDING';
      `,
      [bookingId]
    );

    await client.query('COMMIT');
    transactionStarted = false;
    return res.status(200).json({ booking: updatedRes.rows[0] });
  } catch (err) {
    if (transactionStarted) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}