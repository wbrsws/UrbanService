import { query, getClient } from '../config/db.js';

const round2 = (value) => Number((Number(value) || 0).toFixed(2));

function isHousekeepingCategory(category) {
  const normalized = String(category || '').toLowerCase();
  return normalized.includes('housekeep') || normalized.includes('clean');
}

function computeCompletionFinancials({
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
  const platformFee = round2(commissionAmount + commissionGstAmount);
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

function getIndianFinancialYear(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

async function generateNextInvoiceNumber(client, seriesCode = 'CUST', date = new Date()) {
  const fy = getIndianFinancialYear(date);
  const fyCompact = fy.replace('-', '').slice(2); // e.g. "2627"

  const seqRes = await client.query(
    `
    INSERT INTO invoice_sequences (series_code, financial_year, last_number, updated_at)
    VALUES ($1, $2, 1, NOW())
    ON CONFLICT (series_code, financial_year)
    DO UPDATE SET
      last_number = invoice_sequences.last_number + 1,
      updated_at = NOW()
    RETURNING last_number;
    `,
    [seriesCode, fy]
  );

  const nextSeq = seqRes.rows[0].last_number;
  const prefix = seriesCode === 'COMM' ? 'CM' : 'US';
  const invoiceNumber = `${prefix}${fyCompact}-${String(nextSeq).padStart(6, '0')}`;

  return { invoiceNumber, financialYear: fy, sequenceNumber: nextSeq };
}



const ALLOWED_STATUS_TRANSITIONS = {
  ASSIGNED: ['EN_ROUTE', 'IN_PROGRESS'],
  EN_ROUTE: ['IN_PROGRESS'],
  IN_PROGRESS: [], // Completed via /jobs/:bookingId/complete with OTP
};

const ALLOWED_PAYOUT_METHODS = ['BANK_TRANSFER', 'UPI'];
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

function parsePositiveInt(val) {
  const parsed = Number.parseInt(val, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? null : parsed;
}

async function resolvePartnerId(req, rawFallback) {
  const claimPartnerId = parsePositiveInt(req.user?.partner_id);
  if (claimPartnerId) {
    return claimPartnerId;
  }

  const userId = parsePositiveInt(req.user?.id);
  if (userId && req.user?.role === 'PARTNER') {
    const { rows } = await query(
      `SELECT id FROM partner_profiles WHERE user_id = $1 LIMIT 1;`,
      [userId]
    );
    if (rows.length > 0) {
      return rows[0].id;
    }
  }

  if (req.user && req.user.role !== 'ADMIN') {
    return null;
  }

  return parsePositiveInt(rawFallback);
}

/**
 * GET /api/partners/me/dashboard
 * Returns partner profile, assigned zones, skills, jobs, ledger entries, and payouts.
 */
export async function getPartnerDashboard(req, res, next) {
  try {
    const partnerId = await resolvePartnerId(
      req,
      req.query.partnerId ?? req.body?.partnerId
    );
    if (!partnerId) {
      return res.status(400).json({ error: 'Valid partnerId is required' });
    }

    const profileRes = await query(
      `
      SELECT
        pp.id,
        pp.user_id,
        u.full_name,
        u.phone,
        pp.kyc_status,
        pp.kyc_doc_type,
        pp.pan_number,
        pp.aadhaar_last4,
        pp.kyc_verified_at,
        pp.is_online,
        -- Partner's latest GPS coordinates
ST_Y(pp.current_location::geometry) AS current_lat,
ST_X(pp.current_location::geometry) AS current_lng,
pp.location_updated_at,

        pp.commission_rate,
        pp.wallet_balance,
        pp.average_rating,
        pp.total_reviews,
        COALESCE(
          ARRAY_AGG(DISTINCT sz.zone_name) FILTER (WHERE sz.zone_name IS NOT NULL),
          '{}'
        ) AS assigned_zones,
        COALESCE(
          ARRAY_AGG(DISTINCT ps.category) FILTER (WHERE ps.category IS NOT NULL),
          '{}'
        ) AS skills
      FROM partner_profiles pp
      JOIN users u ON u.id = pp.user_id
      LEFT JOIN partner_zones pz ON pz.partner_id = pp.id
      LEFT JOIN service_zones sz ON sz.id = pz.zone_id
      LEFT JOIN partner_skills ps ON ps.partner_id = pp.id
      WHERE pp.id = $1
      GROUP BY pp.id, u.full_name, u.phone;
      `,
      [partnerId]
    );

    if (profileRes.rows.length === 0) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    // Fetch individual service preferences for this partner.
const servicePreferencesRes = await query(
  `
    SELECT
      LOWER(TRIM(s.category)) AS category_key,
      MIN(s.category) AS category,
      LOWER(TRIM(s.title)) AS service_key,
      MIN(s.title) AS title,
      ARRAY_AGG(DISTINCT s.id ORDER BY s.id) AS service_ids,
      BOOL_AND(COALESCE(psp.is_enabled, TRUE)) AS is_enabled
    FROM services s
    JOIN partner_skills ps
      ON ps.partner_id = $1
     AND LOWER(TRIM(ps.category)) = LOWER(TRIM(s.category))
    JOIN partner_zones pz
      ON pz.partner_id = $1
     AND pz.zone_id = s.zone_id
    LEFT JOIN partner_service_preferences psp
      ON psp.partner_id = $1
     AND psp.service_id = s.id
    WHERE s.is_active = TRUE
    GROUP BY
      LOWER(TRIM(s.category)),
      LOWER(TRIM(s.title))
    ORDER BY
      MIN(s.category),
      MIN(s.title);
  `,
  [partnerId]
);


    const jobsRes = await query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.booking_configuration,
        b.quantity,
        b.status,
        TO_CHAR(b.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
        b.scheduled_slot,
        b.address_line,
        ST_Y(b.customer_location::geometry) AS customer_lat,
        ST_X(b.customer_location::geometry) AS customer_lng,
        b.gross_amount,
        b.platform_fee,
        b.partner_earning,
        b.created_at,
        b.completed_at,
        s.title AS service_title,
        s.category AS service_category,
        sz.zone_name,
        cu.full_name AS customer_name,
        cu.phone AS customer_phone,
        p.payment_method,
        p.status AS payment_status
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN service_zones sz ON sz.id = b.zone_id
      JOIN users cu ON cu.id = b.customer_id
      LEFT JOIN payments p ON p.booking_id = b.id
      WHERE b.partner_id = $1
      ORDER BY
        CASE b.status
          WHEN 'IN_PROGRESS' THEN 1
          WHEN 'EN_ROUTE' THEN 2
          WHEN 'ASSIGNED' THEN 3
          WHEN 'PENDING_ASSIGNMENT' THEN 4
          ELSE 5
        END,
        b.scheduled_date ASC,
        b.id DESC;
      `,
      [partnerId]
    );

    // Today's booking statistics using Indian local date (IST)
const todayStatsRes = await query(
  `
  SELECT
    COUNT(*) FILTER (
      WHERE b.status <> 'CANCELLED'
    )::int AS assigned,

    COUNT(*) FILTER (
      WHERE b.status NOT IN ('COMPLETED', 'CANCELLED')
    )::int AS pending,

    COUNT(*) FILTER (
      WHERE b.status = 'COMPLETED'
    )::int AS completed

  FROM bookings b
  WHERE b.partner_id = $1
    AND b.scheduled_date =
      (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  `,
  [partnerId]
);
    const ledgerRes = await query(
      `
      SELECT
        pl.id,
        pl.booking_id,
        b.booking_code,
        pl.entry_type,
        pl.amount,
        pl.balance_after,
        pl.remarks,
        pl.created_at
      FROM partner_ledger pl
      LEFT JOIN bookings b ON b.id = pl.booking_id
      WHERE pl.partner_id = $1
      ORDER BY pl.created_at DESC, pl.id DESC
      LIMIT 50;
      `,
      [partnerId]
    );

    const payoutsRes = await query(
      `
      SELECT id, amount, payout_method, account_reference, status, created_at, processed_at
      FROM payout_requests
      WHERE partner_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT 20;
      `,
      [partnerId]
    );

return res.status(200).json({
  partner: profileRes.rows[0],
  jobs: jobsRes.rows,

  todayStats: todayStatsRes.rows[0] || {
    assigned: 0,
    pending: 0,
    completed: 0,
  },

  ledger: ledgerRes.rows,
  payouts: payoutsRes.rows,

  servicePreferences: servicePreferencesRes.rows,
});
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/partners/me/kyc
 * Body: { partnerId?, pan_number?, aadhaar_last4? }
 * Saves partner PAN and/or last-4 Aadhaar reference and marks kyc_status as PENDING for review.
 */
export async function submitPartnerKyc(req, res, next) {
  try {
    const partnerId = await resolvePartnerId(req, req.body?.partnerId);
    if (!partnerId) {
      return res.status(400).json({ error: 'Valid partnerId is required' });
    }

    const rawPan =
      req.body?.pan_number !== undefined && req.body?.pan_number !== null
        ? String(req.body.pan_number).trim().toUpperCase()
        : '';

    const rawAadhaarDigits =
      req.body?.aadhaar_last4 !== undefined && req.body?.aadhaar_last4 !== null
        ? String(req.body.aadhaar_last4).replace(/\D/g, '')
        : '';

    if (rawAadhaarDigits && rawAadhaarDigits.length !== 4 && rawAadhaarDigits.length !== 12) {
      return res.status(400).json({
        error: 'Provide either the 4-digit Aadhaar suffix or a 12-digit Aadhaar number.',
      });
    }

    const aadhaarLast4 = rawAadhaarDigits ? rawAadhaarDigits.slice(-4) : '';

    if (!rawPan && !aadhaarLast4) {
      return res.status(400).json({
        error: 'Provide at least a valid PAN number or Aadhaar last 4 digits.',
      });
    }

    if (rawPan && !PAN_REGEX.test(rawPan)) {
      return res.status(400).json({
        error: 'Invalid PAN format (expected 10 characters, e.g. ABCDE1234F).',
      });
    }

    const derivedDocType =
      rawPan && aadhaarLast4 ? 'BOTH' : rawPan ? 'PAN' : 'AADHAAR';

    const { rows } = await query(
      `
      UPDATE partner_profiles
      SET
        kyc_doc_type = CASE
          WHEN (COALESCE(NULLIF($2, ''), pan_number) IS NOT NULL)
           AND (COALESCE(NULLIF($3, ''), aadhaar_last4) IS NOT NULL) THEN 'BOTH'
          ELSE $1
        END,
        pan_number = COALESCE(NULLIF($2, ''), pan_number),
        aadhaar_last4 = COALESCE(NULLIF($3, ''), aadhaar_last4),
        kyc_status = 'PENDING',
        kyc_verified_at = NULL,
        is_online = FALSE
      WHERE id = $4
      RETURNING id, kyc_status, kyc_doc_type, pan_number, aadhaar_last4, kyc_verified_at, is_online;
      `,
      [derivedDocType, rawPan, aadhaarLast4, partnerId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    return res.status(200).json({ partner: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This PAN number is already linked to another partner.' });
    }
    next(err);
  }
}

/**
 * PATCH /api/partners/me/availability
 * Body: { partnerId?, is_online }
 */
export async function updateAvailability(req, res, next) {
  try {
    const partnerId = await resolvePartnerId(req, req.body?.partnerId);
    const { is_online } = req.body ?? {};

    if (!partnerId || typeof is_online !== 'boolean') {
      return res.status(400).json({ error: 'partnerId and boolean is_online are required' });
    }

    const existingRes = await query(
      `SELECT id, kyc_status FROM partner_profiles WHERE id = $1;`,
      [partnerId]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    if (is_online && existingRes.rows[0].kyc_status !== 'VERIFIED') {
      return res.status(403).json({ error: 'Only KYC-verified partners can go online' });
    }

    const { rows } = await query(
      `
      UPDATE partner_profiles
      SET is_online = $1
      WHERE id = $2
      RETURNING id, is_online, kyc_status;
      `,
      [is_online, partnerId]
    );

    return res.status(200).json({ partner: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/partners/jobs/:bookingId/status
 * Body: { partnerId?, status: 'EN_ROUTE' | 'IN_PROGRESS' }
 */
export async function updateJobStatus(req, res, next) {
  try {
    const bookingId = parsePositiveInt(req.params.bookingId);
    const partnerId = await resolvePartnerId(req, req.body?.partnerId);
    const nextStatus = String(req.body?.status || '').trim().toUpperCase();

    if (!bookingId || !partnerId || !nextStatus) {
      return res.status(400).json({ error: 'Valid bookingId, partnerId, and status are required' });
    }

    const { rows } = await query(
      `SELECT id, partner_id, status FROM bookings WHERE id = $1;`,
      [bookingId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = rows[0];
    if (booking.partner_id !== partnerId) {
      return res.status(403).json({ error: 'Booking is not assigned to this partner' });
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return res.status(400).json({
        error: `Cannot transition booking from ${booking.status} to ${nextStatus}`,
      });
    }

    const updated = await query(
      `UPDATE bookings SET status = $1 WHERE id = $2 RETURNING id, booking_code, status;`,
      [nextStatus, bookingId]
    );

    return res.status(200).json({ booking: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}


/**
 * POST /api/partners/jobs/:bookingId/complete
 * Body: { partnerId?, otp }
 * Verifies completion OTP, settles 10% commission (+18% GST) & Sec 9(5) tax (18% for Housekeeping),
 * updates wallet & writes ledger atomically, and generates gap-free serial invoice(s).
 */
export async function completeJobWithOtp(req, res, next) {
  const bookingId = parsePositiveInt(req.params.bookingId);
  const partnerId = await resolvePartnerId(req, req.body?.partnerId);
  const otp = String(req.body?.otp || '').trim();

  if (!bookingId || !partnerId || !/^\d{4,6}$/.test(otp)) {
    return res.status(400).json({ error: 'Valid bookingId, partnerId, and OTP are required' });
  }

  const client = await getClient();
  let inTransaction = false;

  try {
    await client.query('BEGIN');
    inTransaction = true;

    const bookingRes = await client.query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.booking_configuration,
        b.customer_id,
        b.partner_id,
        b.zone_id,
        b.gross_amount,
        b.completion_otp,
        b.status,
        s.category AS service_category,
        COALESCE(s.sac_code, '9985') AS sac_code,
        COALESCE(s.is_sec_9_5, FALSE) AS service_is_sec_9_5,
        COALESCE(s.service_gst_rate, 5) AS service_gst_rate,
        COALESCE(pp.commission_rate, 10) AS commission_rate,
        pp.wallet_balance,
        cu.full_name AS customer_name,
        pu.full_name AS partner_name,
        sz.state AS zone_state,
        pay.payment_method,
        pay.status AS payment_status
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN service_zones sz ON sz.id = b.zone_id
      JOIN users cu ON cu.id = b.customer_id
      JOIN partner_profiles pp ON pp.id = b.partner_id
      JOIN users pu ON pu.id = pp.user_id
      LEFT JOIN payments pay ON pay.booking_id = b.id
      WHERE b.id = $1
      FOR UPDATE OF b, pp;
      `,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = bookingRes.rows[0];

    if (booking.partner_id !== partnerId) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(403).json({ error: 'Booking is not assigned to this partner' });
    }

    if (booking.status === 'COMPLETED') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(409).json({ error: 'Booking is already completed' });
    }

    if (booking.status === 'CANCELLED') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ error: 'Cancelled bookings cannot be completed' });
    }

    if (booking.completion_otp !== otp) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res
        .status(400)
        .json({ error: 'Invalid completion OTP. Ask the customer for the 4-digit code.' });
    }

    const isSec95 =
      Boolean(booking.service_is_sec_9_5) || isHousekeepingCategory(booking.service_category);
    const serviceGstRate = isSec95
      ? Number(booking.service_gst_rate) > 0
        ? Number(booking.service_gst_rate)
        : 5
      : 0;
    const commissionRate =
      booking.commission_rate !== undefined && booking.commission_rate !== null
        ? Number(booking.commission_rate)
        : 10;

    const fin = computeCompletionFinancials({
      grossAmount: booking.gross_amount,
      isSec95,
      serviceGstRate,
      commissionRate,
      commissionGstRate: 18,
    });

    await client.query(
      `
      UPDATE bookings
      SET
        status = 'COMPLETED',
        is_sec_9_5 = $1,
        taxable_service_amount = $2,
        service_gst_rate = $3,
        service_gst_amount = $4,
        commission_rate = $5,
        commission_amount = $6,
        commission_gst_rate = $7,
        commission_gst_amount = $8,
        platform_fee = $9,
        total_partner_deduction = $10,
        partner_earning = $11,
        completed_at = CURRENT_TIMESTAMP
      WHERE id = $12;
      `,
      [
        fin.is_sec_9_5,
        fin.taxable_service_amount,
        fin.service_gst_rate,
        fin.service_gst_amount,
        fin.commission_rate,
        fin.commission_amount,
        fin.commission_gst_rate,
        fin.commission_gst_amount,
        fin.platform_fee,
        fin.total_partner_deduction,
        fin.partner_earning,
        bookingId,
      ]
    );

    if (booking.payment_method === 'COD' && booking.payment_status !== 'PAID') {
      await client.query(
        `
        UPDATE payments
        SET status = 'PAID', paid_at = CURRENT_TIMESTAMP
        WHERE booking_id = $1;
        `,
        [bookingId]
      );
    }

    let runningBalance = Number(booking.wallet_balance);

    if (booking.payment_method === 'ONLINE') {
      runningBalance = round2(runningBalance + fin.partner_earning);
      await client.query(
        `
        INSERT INTO partner_ledger (partner_id, booking_id, entry_type, amount, balance_after, remarks)
        VALUES ($1, $2, 'JOB_CREDIT', $3, $4, $5);
        `,
        [
          partnerId,
          bookingId,
          fin.partner_earning,
          runningBalance,
          `Net earning for online booking ${booking.booking_code} (Comm ${fin.commission_rate}% + 18% GST${fin.is_sec_9_5 ? ` + Sec 9(5) GST ${fin.service_gst_rate}%` : ''})`,
        ]
      );
    } else {
      // COD: debit platform fee (10% commission + 18% GST on commission)
      runningBalance = round2(runningBalance - fin.platform_fee);
      await client.query(
        `
        INSERT INTO partner_ledger (partner_id, booking_id, entry_type, amount, balance_after, remarks)
        VALUES ($1, $2, 'COD_COMMISSION_DEBIT', $3, $4, $5);
        `,
        [
          partnerId,
          bookingId,
          -fin.platform_fee,
          runningBalance,
          `Platform fee (Comm ${fin.commission_rate}% ₹${fin.commission_amount.toFixed(2)} + 18% GST ₹${fin.commission_gst_amount.toFixed(2)}) on COD booking ${booking.booking_code}`,
        ]
      );

      // If Housekeeping (Section 9(5)), also debit 18% service GST collected in cash from partner
      if (fin.is_sec_9_5 && fin.service_gst_amount > 0) {
        runningBalance = round2(runningBalance - fin.service_gst_amount);
        await client.query(
          `
          INSERT INTO partner_ledger (partner_id, booking_id, entry_type, amount, balance_after, remarks)
          VALUES ($1, $2, 'SEC_9_5_TAX_DEBIT', $3, $4, $5);
          `,
          [
            partnerId,
            bookingId,
            -fin.service_gst_amount,
            runningBalance,
            `Sec 9(5) service GST (${fin.service_gst_rate}%) collected on COD booking ${booking.booking_code}`,
          ]
        );
      }
    }

    await client.query(
      `UPDATE partner_profiles SET wallet_balance = $1 WHERE id = $2;`,
      [runningBalance, partnerId]
    );

    // Generate gap-free serial Customer Invoice/Receipt upon completion
    const custSeq = await generateNextInvoiceNumber(client, 'CUST', new Date());
    const halfGst = round2(fin.service_gst_amount / 2);

    const custInvoiceRes = await client.query(
      `
      INSERT INTO invoices (
        invoice_number,
        series_code,
        financial_year,
        booking_id,
        zone_id,
        customer_id,
        partner_id,
        issuer_type,
        recipient_name,
        place_of_supply_state,
        sac_code,
        taxable_amount,
        cgst_rate,
        cgst_amount,
        sgst_rate,
        sgst_amount,
        igst_rate,
        igst_amount,
        total_amount
      )
      VALUES (
        $1, 'CUST', $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, 0.00, 0.00, $16
      )
      RETURNING id, invoice_number, series_code, financial_year, issuer_type, total_amount, issued_at;
      `,
      [
        custSeq.invoiceNumber,
        custSeq.financialYear,
        bookingId,
        booking.zone_id,
        booking.customer_id,
        partnerId,
        fin.is_sec_9_5 ? 'PLATFORM' : 'PARTNER',
        booking.customer_name || 'Customer',
        booking.zone_state || 'West Bengal',
        booking.sac_code,
        fin.taxable_service_amount,
        fin.is_sec_9_5 ? round2(fin.service_gst_rate / 2) : 0,
        fin.is_sec_9_5 ? halfGst : 0,
        fin.is_sec_9_5 ? round2(fin.service_gst_rate / 2) : 0,
        fin.is_sec_9_5 ? round2(fin.service_gst_amount - halfGst) : 0,
        fin.gross_amount,
      ]
    );

    // Generate gap-free serial Platform Commission Tax Invoice (10% comm + 18% GST)
    const commSeq = await generateNextInvoiceNumber(client, 'COMM', new Date());
    const halfCommGst = round2(fin.commission_gst_amount / 2);

    const commInvoiceRes = await client.query(
      `
      INSERT INTO invoices (
        invoice_number,
        series_code,
        financial_year,
        booking_id,
        zone_id,
        customer_id,
        partner_id,
        issuer_type,
        recipient_name,
        place_of_supply_state,
        sac_code,
        taxable_amount,
        cgst_rate,
        cgst_amount,
        sgst_rate,
        sgst_amount,
        igst_rate,
        igst_amount,
        total_amount
      )
      VALUES (
        $1, 'COMM', $2, $3, $4, $5, $6, 'PLATFORM', $7, $8, '998599',
        $9, $10, $11, $12, $13, 0.00, 0.00, $14
      )
      RETURNING id, invoice_number, series_code, financial_year, issuer_type, total_amount, issued_at;
      `,
      [
        commSeq.invoiceNumber,
        commSeq.financialYear,
        bookingId,
        booking.zone_id,
        booking.customer_id,
        partnerId,
        booking.partner_name || 'Partner',
        booking.zone_state || 'West Bengal',
        fin.commission_amount,
        round2(fin.commission_gst_rate / 2),
        halfCommGst,
        round2(fin.commission_gst_rate / 2),
        round2(fin.commission_gst_amount - halfCommGst),
        fin.platform_fee,
      ]
    );

    await client.query('COMMIT');
    inTransaction = false;

    return res.status(200).json({
      message: 'Job completed, fees/taxes settled, and invoices generated',
      settlement: {
        booking_id: bookingId,
        booking_code: booking.booking_code,
        is_sec_9_5: fin.is_sec_9_5,
        gross_amount: fin.gross_amount,
        taxable_service_amount: fin.taxable_service_amount,
        service_gst_amount: fin.service_gst_amount,
        commission_amount: fin.commission_amount,
        commission_gst_amount: fin.commission_gst_amount,
        platform_fee: fin.platform_fee,
        total_partner_deduction: fin.total_partner_deduction,
        partner_earning: fin.partner_earning,
        wallet_balance: runningBalance,
      },
      invoices: {
        customer_invoice: custInvoiceRes.rows[0],
        commission_invoice: commInvoiceRes.rows[0],
      },
    });
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/partners/payouts
 * Body: { partnerId?, amount, payout_method, account_reference }
 */
export async function requestPayout(req, res, next) {
  const partnerId = await resolvePartnerId(req, req.body?.partnerId);
  const rawAmount = Number(req.body?.amount);
  const amount = Number.isFinite(rawAmount) ? Number(rawAmount.toFixed(2)) : NaN;
  const payoutMethod = String(req.body?.payout_method || 'BANK_TRANSFER').trim().toUpperCase();
  const accountReference = String(req.body?.account_reference || '').trim();

  if (!partnerId || Number.isNaN(amount) || amount <= 0 || !accountReference) {
    return res.status(400).json({
      error: 'Valid partnerId, positive amount, and account_reference (UPI/Bank) are required',
    });
  }

  if (!ALLOWED_PAYOUT_METHODS.includes(payoutMethod)) {
    return res.status(400).json({
      error: `payout_method must be one of: ${ALLOWED_PAYOUT_METHODS.join(', ')}`,
    });
  }

  const client = await getClient();
  let inTransaction = false;

  try {
    await client.query('BEGIN');
    inTransaction = true;

    const partnerRes = await client.query(
      `SELECT id, kyc_status, wallet_balance FROM partner_profiles WHERE id = $1 FOR UPDATE;`,
      [partnerId]
    );

    if (partnerRes.rows.length === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    const partner = partnerRes.rows[0];
    if (partner.kyc_status !== 'VERIFIED') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(403).json({
        error: 'KYC verification is required before requesting a payout.',
      });
    }

    const currentBalance = Number(partner.wallet_balance);
    if (amount > currentBalance) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({
        error: `Insufficient wallet balance (Available: ₹${currentBalance.toFixed(2)})`,
      });
    }

    const nextBalance = Number((currentBalance - amount).toFixed(2));

    const payoutRes = await client.query(
      `
      INSERT INTO payout_requests (partner_id, amount, payout_method, account_reference, status)
      VALUES ($1, $2, $3, $4, 'REQUESTED')
      RETURNING id, amount, payout_method, account_reference, status, created_at;
      `,
      [partnerId, amount, payoutMethod, accountReference]
    );

    await client.query(
      `
      INSERT INTO partner_ledger (partner_id, entry_type, amount, balance_after, remarks)
      VALUES ($1, 'PAYOUT_DEBIT', $2, $3, $4);
      `,
      [
        partnerId,
        -amount,
        nextBalance,
        `Payout request #${payoutRes.rows[0].id} (${accountReference})`,
      ]
    );

    await client.query(
      `UPDATE partner_profiles SET wallet_balance = $1 WHERE id = $2;`,
      [nextBalance, partnerId]
    );

    await client.query('COMMIT');
    inTransaction = false;

    return res.status(201).json({
      payout: payoutRes.rows[0],
      wallet_balance: nextBalance,
    });
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * PATCH /api/partners/me/location
 * Body: { partnerId?, lat, lng }
 */
export async function updatePartnerLocation(req, res, next) {
  try {
    const partnerId = await resolvePartnerId(req, req.body?.partnerId);
    const lat = Number.parseFloat(req.body?.lat);
    const lng = Number.parseFloat(req.body?.lng);

    if (
      !partnerId ||
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Valid partnerId, lat, and lng are required' });
    }

    const { rowCount } = await query(
      `
      UPDATE partner_profiles
      SET
        current_location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        location_updated_at = NOW()
      WHERE id = $3;
      `,
      [lng, lat, partnerId]
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
}

/* =========================================================
   PARTNER WEEKLY AVAILABILITY
   ========================================================= */

function getRequestedPartnerId(req) {
  return Number.parseInt(
    req.body?.partnerId ?? req.query?.partnerId ?? '1',
    10
  );
}

function validTime(value) {
  return typeof value === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * GET /api/partners/me/weekly-schedule
 */
export async function getWeeklySchedule(req, res, next) {
  try {
    const partnerId = getRequestedPartnerId(req);

    if (!Number.isInteger(partnerId) || partnerId <= 0) {
      return res.status(400).json({ error: 'Valid partnerId is required.' });
    }

    const { rows } = await query(
      `
      SELECT
        id,
        partner_id,
        day_of_week,
        is_working,
        TO_CHAR(start_time, 'HH24:MI') AS start_time,
        TO_CHAR(end_time, 'HH24:MI') AS end_time
      FROM partner_weekly_availability
      WHERE partner_id = $1
      ORDER BY day_of_week;
      `,
      [partnerId]
    );

    return res.json({ schedule: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/partners/me/weekly-schedule
 *
 * Body:
 * {
 *   partnerId: 1,
 *   schedule: [
 *     {
 *       day_of_week: 1,
 *       is_working: true,
 *       start_time: "09:00",
 *       end_time: "18:00"
 *     }
 *   ]
 * }
 */
export async function saveWeeklySchedule(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const partnerId = getRequestedPartnerId(req);
    const schedule = req.body.schedule;

    if (!Number.isInteger(partnerId) || partnerId <= 0) {
      return res.status(400).json({ error: 'Valid partnerId is required.' });
    }

    if (!Array.isArray(schedule) || schedule.length !== 7) {
      return res.status(400).json({
        error: 'Please submit all seven days of the weekly schedule.',
      });
    }

    const seenDays = new Set();

    for (const day of schedule) {
      const dayNumber = Number(day.day_of_week);

      if (
        !Number.isInteger(dayNumber) ||
        dayNumber < 0 ||
        dayNumber > 6 ||
        seenDays.has(dayNumber) ||
        typeof day.is_working !== 'boolean'
      ) {
        return res.status(400).json({
          error: 'Each weekday must be valid and appear only once.',
        });
      }

      seenDays.add(dayNumber);

      if (day.is_working) {
        if (
          !validTime(day.start_time) ||
          !validTime(day.end_time) ||
          day.start_time >= day.end_time
        ) {
          return res.status(400).json({
            error: `Invalid working hours for weekday ${dayNumber}.`,
          });
        }
      }
    }

    await client.query('BEGIN');
    transactionStarted = true;

    // Serialize schedule changes against other operations that lock this
    // partner profile, including booking assignment once it uses the same lock.
    const partnerResult = await client.query(
      `
      SELECT id
      FROM partner_profiles
      WHERE id = $1
      FOR UPDATE;
      `,
      [partnerId]
    );

    if (!partnerResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Partner not found.' });
    }

    /*
      Do not let a weekly schedule edit make an already assigned booking
      fall outside the partner's working hours.

      The occupied interval follows dispatch rules:
        start = scheduled slot start
        end   = start + service duration * quantity + 30-minute buffer

      A date-specific EXTRA exception is respected. It can keep an existing
      booking valid even when the regular weekly hours do not cover it.
    */
    const conflictResult = await client.query(
      `
      WITH proposed_schedule AS (
        SELECT *
        FROM jsonb_to_recordset($2::jsonb) AS proposed(
          day_of_week integer,
          is_working boolean,
          start_time text,
          end_time text
        )
      ),
      active_partner_bookings AS (
        SELECT
          b.id,
          b.booking_code,
          b.booking_configuration,
          b.scheduled_date,
          b.scheduled_slot,
          EXTRACT(DOW FROM b.scheduled_date)::int AS day_of_week,
          split_part(TRIM(b.scheduled_slot), ' - ', 1)::time AS busy_start,
          (
            split_part(TRIM(b.scheduled_slot), ' - ', 1)::time
            + (
                COALESCE(s.duration_mins, 60)
                * GREATEST(COALESCE(b.quantity, 1), 1)
                + 30
              ) * INTERVAL '1 minute'
          ) AS busy_end
        FROM bookings b
        JOIN services s ON s.id = b.service_id
        WHERE b.partner_id = $1
          AND b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
          AND b.scheduled_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
      )
      SELECT
        booking.id,
        booking.booking_code,
        TO_CHAR(booking.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
        booking.scheduled_slot,
        TO_CHAR(booking.busy_start, 'HH24:MI') AS required_start,
        TO_CHAR(booking.busy_end, 'HH24:MI') AS required_end
      FROM active_partner_bookings booking
      JOIN proposed_schedule proposed
        ON proposed.day_of_week = booking.day_of_week
      WHERE NOT (
        (
          proposed.is_working = TRUE
          AND proposed.start_time::time <= booking.busy_start
          AND proposed.end_time::time >= booking.busy_end
        )
        OR EXISTS (
          SELECT 1
          FROM partner_availability_exceptions extra
          WHERE extra.partner_id = $1
            AND extra.exception_date = booking.scheduled_date
            AND extra.exception_type = 'EXTRA'
            AND (
              extra.is_full_day = TRUE
              OR (
                extra.start_time <= booking.busy_start
                AND extra.end_time >= booking.busy_end
              )
            )
        )
      )
      ORDER BY booking.scheduled_date, booking.busy_start
      LIMIT 1;
      `,
      [partnerId, JSON.stringify(schedule)]
    );

    if (conflictResult.rows.length > 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      const conflict = conflictResult.rows[0];

      return res.status(409).json({
        error:
          'Your weekly schedule cannot be changed because it would conflict with an existing assigned booking. Complete the booking or contact the administrator for reassignment.',
        conflict: {
          booking_id: conflict.id,
          booking_code: conflict.booking_code,
          scheduled_date: conflict.scheduled_date,
          scheduled_slot: conflict.scheduled_slot,
          required_start: conflict.required_start,
          required_end: conflict.required_end,
        },
      });
    }

    for (const day of schedule) {
      await client.query(
        `
        INSERT INTO partner_weekly_availability (
          partner_id,
          day_of_week,
          is_working,
          start_time,
          end_time,
          updated_at
        )
        VALUES (
          $1, $2, $3,
          $4::time,
          $5::time,
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (partner_id, day_of_week)
        DO UPDATE SET
          is_working = EXCLUDED.is_working,
          start_time = EXCLUDED.start_time,
          end_time = EXCLUDED.end_time,
          updated_at = CURRENT_TIMESTAMP;
        `,
        [
          partnerId,
          day.day_of_week,
          day.is_working,
          day.is_working ? day.start_time : null,
          day.is_working ? day.end_time : null,
        ]
      );
    }

    await client.query('COMMIT');
    transactionStarted = false;

    return res.json({
      success: true,
      message: 'Weekly availability saved successfully.',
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

/* =========================================================
   PARTNER DATE-SPECIFIC AVAILABILITY EXCEPTIONS
   ========================================================= */

/**
 * GET /api/partners/me/date-overrides?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export async function getAvailabilityExceptions(req, res, next) {
  try {
    const partnerId = getRequestedPartnerId(req);
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();

    if (
      !Number.isInteger(partnerId) ||
      partnerId <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
      from > to
    ) {
      return res.status(400).json({
        error: 'Valid partnerId, from date and to date are required.',
      });
    }

    const { rows } = await query(
      `
      SELECT
        id,
        partner_id,
        TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
        exception_type,
        is_full_day,
        TO_CHAR(start_time, 'HH24:MI') AS start_time,
        TO_CHAR(end_time, 'HH24:MI') AS end_time,
        reason
      FROM partner_availability_exceptions
      WHERE partner_id = $1
        AND exception_date BETWEEN $2::date AND $3::date
      ORDER BY exception_date, start_time NULLS FIRST, id;
      `,
      [partnerId, from, to]
    );

    return res.json({ exceptions: rows });

  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/partners/me/date-overrides
 *
 * Body:
 * {
 *   partnerId: 1,
 *   exception_date: "2026-12-10",
 *   exception_type: "BLOCK",
 *   is_full_day: false,
 *   start_time: "14:00",
 *   end_time: "18:00",
 *   reason: "Personal work"
 * }
 */
export async function createAvailabilityException(req, res, next) {
  const client = await getClient();

  try {
    const partnerId = getRequestedPartnerId(req);
    const exceptionDate = String(req.body.exception_date || '').trim();
    const exceptionType = String(req.body.exception_type || '').toUpperCase();
    const isFullDay = req.body.is_full_day === true;
    const startTime = req.body.start_time;
    const endTime = req.body.end_time;
    const reason = String(req.body.reason || '').trim();

    if (
      !Number.isInteger(partnerId) ||
      partnerId <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(exceptionDate) ||
      !['BLOCK', 'EXTRA'].includes(exceptionType)
    ) {
      return res.status(400).json({
        error: 'Valid partner, date and exception type are required.',
      });
    }

    if (
      !isFullDay &&
      (
        !validTime(startTime) ||
        !validTime(endTime) ||
        startTime >= endTime
      )
    ) {
      return res.status(400).json({
        error: 'Valid start_time and end_time are required.',
      });
    }

    await client.query('BEGIN');

    // Lock partner profile while the exception is validated and inserted.
    const partnerResult = await client.query(
      `
      SELECT id
      FROM partner_profiles
      WHERE id = $1
      FOR UPDATE;
      `,
      [partnerId]
    );

    if (!partnerResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Partner not found.' });
    }

    // Never allow a BLOCK to conflict with an existing active booking.
    if (exceptionType === 'BLOCK') {
      const conflictResult = await client.query(
        `
        SELECT
          b.id,
          b.booking_code,
          b.booking_configuration
        FROM bookings b
        JOIN services s
          ON s.id = b.service_id
        WHERE b.partner_id = $1
          AND b.scheduled_date = $2::date
          AND b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
          AND (
            $3::boolean = TRUE
            OR (
              split_part(TRIM(b.scheduled_slot), ' - ', 1)::time
                < $5::time
              AND
              (
                split_part(TRIM(b.scheduled_slot), ' - ', 2)::time
                +
                (
                  COALESCE(s.duration_mins, 60)
                  * GREATEST(COALESCE(b.quantity, 1), 1)
                  + 30
                ) * INTERVAL '1 minute'
              ) > $4::time
            )
          )
        LIMIT 1;
        `,
        [
          partnerId,
          exceptionDate,
          isFullDay,
          isFullDay ? '00:00' : startTime,
          isFullDay ? '23:59' : endTime,
        ]
      );

      if (conflictResult.rows.length) {
        await client.query('ROLLBACK');

        return res.status(409).json({
          error: 'This time overlaps an existing booking. Please contact admin if a change is necessary.',
          booking: conflictResult.rows[0],
        });
      }
    }

    const { rows } = await client.query(
      `
      INSERT INTO partner_availability_exceptions (
        partner_id,
        exception_date,
        exception_type,
        is_full_day,
        start_time,
        end_time,
        reason
      )
      VALUES (
        $1, $2::date, $3, $4,
        $5::time, $6::time, $7
      )
      RETURNING
        id,
        partner_id,
        TO_CHAR(exception_date, 'YYYY-MM-DD') AS exception_date,
        exception_type,
        is_full_day,
        start_time,
        end_time,
        reason;
      `,
      [
        partnerId,
        exceptionDate,
        exceptionType,
        isFullDay,
        isFullDay ? null : startTime,
        isFullDay ? null : endTime,
        reason || null,
      ]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      exception: rows[0],
    });

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

/**
 * DELETE /api/partners/me/date-overrides/:id
 */
export async function deleteAvailabilityException(req, res, next) {
  try {
    const partnerId = getRequestedPartnerId(req);
    const exceptionId = Number.parseInt(req.params.id, 10);

    if (
      !Number.isInteger(partnerId) ||
      partnerId <= 0 ||
      !Number.isInteger(exceptionId) ||
      exceptionId <= 0
    ) {
      return res.status(400).json({
        error: 'Valid partnerId and exception ID are required.',
      });
    }

    const { rows } = await query(
      `
      DELETE FROM partner_availability_exceptions
      WHERE id = $1
        AND partner_id = $2
      RETURNING id;
      `,
      [exceptionId, partnerId]
    );

    if (!rows.length) {
      return res.status(404).json({
        error: 'Availability exception not found.',
      });
    }

    return res.json({
      success: true,
      message: 'Availability exception removed.',
    });

  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/partners/me/service-preferences
 *
 * Body:
 * {
 *   serviceIds: [1, 2, 3]
 * }
 *
 * Only the authenticated partner can update their preferences.
 */
export async function savePartnerServicePreferences(req, res, next) {
  const partnerId = await resolvePartnerId(req);

  if (!partnerId) {
    return res.status(403).json({
      error: 'Unable to identify the authenticated partner.',
    });
  }

  const serviceIds = req.body?.serviceIds;

  if (
    !Array.isArray(serviceIds) ||
    serviceIds.some(
      (id) => !Number.isInteger(Number(id)) || Number(id) <= 0
    )
  ) {
    return res.status(400).json({
      error: 'serviceIds must be an array of positive service IDs.',
    });
  }

  const selectedIds = [...new Set(serviceIds.map(Number))];

  const client = await getClient();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    const partnerRes = await client.query(
      `
      SELECT id, kyc_status
      FROM partner_profiles
      WHERE id = $1
      FOR UPDATE;
      `,
      [partnerId]
    );

    if (partnerRes.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(404).json({
        error: 'Partner profile not found.',
      });
    }

    if (partnerRes.rows[0].kyc_status !== 'VERIFIED') {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(403).json({
        error: 'Only KYC-verified partners can update service preferences.',
      });
    }

    // Get all active services belonging to the partner's
    // registered categories and assigned service zones.
    const eligibleRes = await client.query(
      `
      SELECT DISTINCT s.id
      FROM services s
      JOIN partner_skills ps
        ON ps.partner_id = $1
       AND LOWER(TRIM(ps.category)) = LOWER(TRIM(s.category))
      JOIN partner_zones pz
        ON pz.partner_id = $1
       AND pz.zone_id = s.zone_id
      WHERE s.is_active = TRUE;
      `,
      [partnerId]
    );

    const eligibleIds = eligibleRes.rows.map((row) => Number(row.id));
    const eligibleSet = new Set(eligibleIds);

    const invalidIds = selectedIds.filter(
      (id) => !eligibleSet.has(id)
    );

    if (invalidIds.length > 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(400).json({
        error: 'One or more selected services are not available in your assigned categories or zones.',
        invalidServiceIds: invalidIds,
      });
    }

    if (eligibleIds.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(400).json({
        error: 'No active services are available for your registered categories and assigned zones.',
      });
    }

    // Save both enabled and disabled preferences.
    // This ensures that unselected services are explicitly disabled.
    await client.query(
  `
    INSERT INTO partner_service_preferences (
      partner_id,
      service_id,
      is_enabled,
      updated_at
    )
    SELECT
      $1,
      eligible.service_id,
      eligible.service_id = ANY($3::bigint[]),
      NOW()
    FROM UNNEST($2::bigint[]) AS eligible(service_id)
    ON CONFLICT (partner_id, service_id)
    DO UPDATE SET
      is_enabled = EXCLUDED.is_enabled,
      updated_at = NOW();
  `,
  [partnerId, eligibleIds, selectedIds]
);

    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(200).json({
      message: 'Service preferences saved successfully.',
      enabledServiceIds: selectedIds,
      totalEligibleServices: eligibleIds.length,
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