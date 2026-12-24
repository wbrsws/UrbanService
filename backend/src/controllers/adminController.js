import { query, getClient } from '../config/db.js';

/**
 * POST /api/admin/partners/:partnerId/cash-settlement
 * Body: { amount, remarks, reference_code }
 * Records cash received from a partner toward platform commission/dues,
 * crediting their wallet balance in partner_ledger.
 */

export async function recordPartnerCashSettlement(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const partnerId = Number(req.params.partnerId);
    const amount = Number(req.body.amount);

    const remarks = String(req.body.remarks || '').trim();
    const referenceCode = String(req.body.reference_code || '').trim();

    // -------------------------------------------------
    // 1. Validate input
    // -------------------------------------------------
    if (!Number.isInteger(partnerId) || partnerId <= 0) {
      return res.status(400).json({
        error: 'Valid partnerId is required.',
      });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        error: 'Amount must be a positive number.',
      });
    }

    const roundedAmount = Number(amount.toFixed(2));

    if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
      return res.status(400).json({
        error: 'Invalid settlement amount.',
      });
    }

    // -------------------------------------------------
    // 2. Enforce zone scope for Zonal Admins
    // -------------------------------------------------
    const isGlobal = req.zoneScope?.isGlobal !== false;
    const zoneIds = Array.isArray(req.zoneScope?.zoneIds) ? req.zoneScope.zoneIds : [];

    if (!isGlobal) {
      if (zoneIds.length === 0) {
        return res.status(403).json({
          error: 'No service zones are allotted to your account.',
        });
      }

      const scopeCheck = await client.query(
        `
        SELECT 1
        FROM partner_zones
        WHERE partner_id = $1
          AND zone_id = ANY($2::int[])
        LIMIT 1;
        `,
        [partnerId, zoneIds]
      );

      if (scopeCheck.rowCount === 0) {
        return res.status(403).json({
          error: 'This partner is outside your allotted service zones.',
        });
      }
    }

    // -------------------------------------------------
    // 3. Start transaction
    // -------------------------------------------------
    await client.query('BEGIN');
    transactionStarted = true;

    // -------------------------------------------------
    // 4. Lock partner wallet
    // -------------------------------------------------
    const partnerRes = await client.query(
      `
      SELECT
        id,
        wallet_balance
      FROM partner_profiles
      WHERE id = $1
      FOR UPDATE;
      `,
      [partnerId]
    );

    if (partnerRes.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(404).json({
        error: 'Partner profile not found.',
      });
    }

    const currentBalance = Number(
      partnerRes.rows[0].wallet_balance
    );

    if (!Number.isFinite(currentBalance)) {
      throw new Error('Invalid partner wallet balance.');
    }

    // -------------------------------------------------
    // 5. Prevent settlement exceeding outstanding dues
    // -------------------------------------------------
    const outstandingDue =
      currentBalance < 0 ? Math.abs(currentBalance) : 0;

    if (outstandingDue === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(400).json({
        error: 'This partner has no outstanding platform fee dues.',
      });
    }

    if (roundedAmount > outstandingDue) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(400).json({
        error: `Settlement amount (₹${roundedAmount.toFixed(2)}) exceeds outstanding dues (₹${outstandingDue.toFixed(2)}).`,
      });
    }

    // -------------------------------------------------
    // 6. Calculate new wallet balance & actor audit info
    // -------------------------------------------------
    const nextBalance = Number(
      (currentBalance + roundedAmount).toFixed(2)
    );

    const actorId = req.user?.id ?? null;
    const actorName = String(req.user?.full_name || '').trim() || (actorId ? `User #${actorId}` : 'Admin');
    const actorRoleLabel =
      req.user?.role === 'ZONAL_ADMIN' ? 'Zonal Admin' : 'Super Admin';
    const actorTag = `[By ${actorName} • ${actorRoleLabel}${actorId ? ` #${actorId}` : ''}]`;

    const baseRemarks =
      remarks ||
      (referenceCode
        ? `Cash commission settlement received (Ref: ${referenceCode})`
        : 'Cash payment received for platform fee / dues');

    const ledgerRemarks = baseRemarks.includes(actorTag)
      ? baseRemarks
      : `${baseRemarks} ${actorTag}`;

    // -------------------------------------------------
    // 7. Record ledger credit
    // -------------------------------------------------
    const ledgerRes = await client.query(
      `
      INSERT INTO partner_ledger (
        partner_id,
        entry_type,
        amount,
        balance_after,
        remarks,
        created_by_user_id
      )
      VALUES ($1, 'ADJUSTMENT', $2, $3, $4, $5)
      RETURNING
        id,
        partner_id,
        booking_id,
        entry_type,
        amount,
        balance_after,
        remarks,
        created_by_user_id,
        created_at;
      `,
      [partnerId, roundedAmount, nextBalance, ledgerRemarks, actorId]
    );

    // -------------------------------------------------
    // 8. Update partner wallet
    // -------------------------------------------------
    await client.query(
      `
      UPDATE partner_profiles
      SET wallet_balance = $1
      WHERE id = $2;
      `,
      [nextBalance, partnerId]
    );

    // -------------------------------------------------
    // 9. Commit transaction
    // -------------------------------------------------
    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(201).json({
      success: true,
      message: 'Cash settlement recorded successfully.',
      settlement: {
        ...ledgerRes.rows[0],
        updated_by_name: actorName,
        updated_by_role: req.user?.role || 'ADMIN',
      },
      wallet_balance: nextBalance,
      outstanding_due: Number(
        Math.max(0, -nextBalance).toFixed(2)
      ),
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
 * GET /api/admin/overview
 * Protected (ADMIN)
 */

export async function getAdminOverview(req, res, next) {
  try {
    // --------------------------------------------------
    // 1. ROLE AND ZONE SCOPE
    // --------------------------------------------------

    const isGlobal = req.zoneScope?.isGlobal !== false;

    const zoneIds = Array.isArray(req.zoneScope?.zoneIds)
      ? req.zoneScope.zoneIds.map(Number)
      : [];

    // Zonal Admin without assigned zones
    if (!isGlobal && zoneIds.length === 0) {
      return res.status(200).json({
        zones: [],
        services: [],
        partners: [],
        payouts: [],
        ledger: [],
        servicePreferences: [],
        commissionSummary: {
          total_gross: '0.00',
          total_platform_fee: '0.00',
          total_partner_earning: '0.00',
          completed_jobs: 0,
        },
      });
    }

    // --------------------------------------------------
    // 2. OPTIONAL SELECTED ZONE VALIDATION
    // --------------------------------------------------

    const requestedZoneId =
      req.query.zone_id !== undefined &&
      req.query.zone_id !== ''
        ? Number(req.query.zone_id)
        : null;

<<<<<<< HEAD
    if (
      requestedZoneId !== null &&
      (!Number.isSafeInteger(requestedZoneId) ||
        requestedZoneId <= 0)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid zone ID.',
      });
    }

    if (
      requestedZoneId !== null &&
      !isGlobal &&
      !zoneIds.includes(requestedZoneId)
    ) {
      return res.status(403).json({
        success: false,
        error: 'You do not have access to this zone.',
      });
    }

    // Apply selected zone consistently across all queries.
    const effectiveZoneIds =
      requestedZoneId !== null
        ? [requestedZoneId]
        : zoneIds;

    const zoneFilterParam =
      isGlobal && requestedZoneId === null
        ? null
        : effectiveZoneIds;

    // --------------------------------------------------
    // 3. EXECUTE ALL ADMIN QUERIES
    // --------------------------------------------------

    const [
      zonesRes,
      servicesRes,
      partnersRes,
      payoutsRes,
      ledgerRes,
      revenueRes,
      preferencesRes,
    ] = await Promise.all([

      // -----------------------------------------------
      // A. SERVICE ZONES
      // -----------------------------------------------

      query(
        `
        SELECT
          sz.id,
          sz.zone_name,
          sz.city,
          sz.state,
          sz.is_active,
          ST_AsGeoJSON(sz.boundary) AS boundary_geojson_text,

          COUNT(DISTINCT s.id)::int AS service_count,

          COUNT(DISTINCT pz.partner_id)::int AS partner_count

        FROM service_zones sz

        LEFT JOIN services s
          ON s.zone_id = sz.id
          AND s.is_active = TRUE

        LEFT JOIN partner_zones pz
          ON pz.zone_id = sz.id

        WHERE sz.is_deleted = FALSE
          AND (
            $1::int[] IS NULL
            OR sz.id = ANY($1::int[])
          )

        GROUP BY sz.id
        ORDER BY sz.id ASC;
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // B. SERVICES
      // -----------------------------------------------

      query(
        `
        SELECT
          s.id,
          s.zone_id,
          sz.zone_name,
          s.category,
          s.title,
          s.description,
          s.base_price,
          s.duration_mins,
          s.is_active

        FROM services s

        JOIN service_zones sz
          ON sz.id = s.zone_id
          AND sz.is_deleted = FALSE

        WHERE (
          $1::int[] IS NULL
          OR s.zone_id = ANY($1::int[])
        )

        ORDER BY
          sz.zone_name ASC,
          s.category ASC,
          s.title ASC;
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // C. PARTNER PROFILES
      // -----------------------------------------------

      query(
        `
        SELECT
          pp.id,
          pp.user_id,

          u.full_name,
          u.email,
          u.phone,

          pp.kyc_status,
          pp.kyc_doc_type,
          pp.pan_number,
          pp.aadhaar_last4,
          pp.kyc_verified_at,

          pp.is_online,
          pp.commission_rate,
          pp.wallet_balance,
          pp.experience_years,

          COALESCE(
            (
              SELECT ARRAY_AGG(DISTINCT ps.category)
              FROM partner_skills ps
              WHERE ps.partner_id = pp.id
                AND ps.category IS NOT NULL
            ),
            ARRAY[]::text[]
          ) AS skills,

          COALESCE(
            (
              SELECT ARRAY_AGG(DISTINCT pz.zone_id)
              FROM partner_zones pz
              WHERE pz.partner_id = pp.id
            ),
            ARRAY[]::int[]
          ) AS zone_ids,

          COALESCE(
            (
              SELECT ARRAY_AGG(DISTINCT sz.zone_name)
              FROM partner_zones pz
              JOIN service_zones sz
                ON sz.id = pz.zone_id
              WHERE pz.partner_id = pp.id
            ),
            ARRAY[]::text[]
          ) AS zone_names

        FROM partner_profiles pp

        JOIN users u
          ON u.id = pp.user_id

        WHERE (
          $1::int[] IS NULL

          OR EXISTS (
            SELECT 1
            FROM partner_zones pz_scope
            WHERE pz_scope.partner_id = pp.id
              AND pz_scope.zone_id = ANY($1::int[])
          )
        )

        ORDER BY pp.id DESC;
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // D. PAYOUT REQUESTS
      // -----------------------------------------------

      query(
        `
        SELECT
          pr.id,
          pr.partner_id,

          u.full_name AS partner_name,
          u.phone AS partner_phone,

          pr.amount,
          pr.payout_method,
          pr.account_reference,
          pr.status,
          pr.created_at

        FROM payout_requests pr

        JOIN partner_profiles pp
          ON pp.id = pr.partner_id

        JOIN users u
          ON u.id = pp.user_id

        WHERE (
          $1::int[] IS NULL

          OR EXISTS (
            SELECT 1
            FROM partner_zones pz_scope
            WHERE pz_scope.partner_id = pp.id
              AND pz_scope.zone_id = ANY($1::int[])
          )
        )

        ORDER BY
          CASE
            WHEN pr.status = 'REQUESTED' THEN 1
            ELSE 2
          END,
          pr.created_at DESC

        LIMIT 30;
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // E. PARTNER LEDGER
      // -----------------------------------------------

      query(
        `
        SELECT
          pl.id,
          pl.partner_id,

          u.full_name AS partner_name,

          pl.booking_id,
          b.booking_code,

          pl.entry_type,
          pl.amount,
          pl.balance_after,
          pl.remarks,
          pl.created_at,
          pl.created_by_user_id,

          actor.full_name AS updated_by_name,
          actor.role AS updated_by_role

        FROM partner_ledger pl

        JOIN partner_profiles pp
          ON pp.id = pl.partner_id

        JOIN users u
          ON u.id = pp.user_id

        LEFT JOIN bookings b
          ON b.id = pl.booking_id

        LEFT JOIN users actor
          ON actor.id = pl.created_by_user_id

        WHERE (
          $1::int[] IS NULL

          OR b.zone_id = ANY($1::int[])

          OR EXISTS (
            SELECT 1
            FROM partner_zones pz_scope
            WHERE pz_scope.partner_id = pp.id
              AND pz_scope.zone_id = ANY($1::int[])
          )
        )

        ORDER BY
          pl.created_at DESC,
          pl.id DESC

        LIMIT 100;
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // F. COMMISSION AND REVENUE SUMMARY
      // -----------------------------------------------

      query(
        `
        SELECT
          COALESCE(
            SUM(gross_amount), 0
          )::numeric(12,2) AS total_gross,

          COALESCE(
            SUM(platform_fee), 0
          )::numeric(12,2) AS total_platform_fee,

          COALESCE(
            SUM(partner_earning), 0
          )::numeric(12,2) AS total_partner_earning,

          COUNT(*)::int AS completed_jobs

        FROM bookings

        WHERE status = 'COMPLETED'

          AND (
            $1::int[] IS NULL
            OR zone_id = ANY($1::int[])
          );
        `,
        [zoneFilterParam]
      ),

      // -----------------------------------------------
      // G. PARTNER SERVICE PREFERENCES
      // -----------------------------------------------

      query(
        `
        SELECT
          psp.partner_id,
          psp.service_id,
          psp.is_enabled,
          psp.updated_at,

          s.title AS service_name,
          s.category,
          s.zone_id,

          sz.zone_name

        FROM partner_service_preferences psp

        JOIN services s
          ON s.id = psp.service_id

        JOIN service_zones sz
          ON sz.id = s.zone_id

        WHERE psp.is_enabled = TRUE

          AND s.is_active = TRUE
          AND sz.is_deleted = FALSE

          AND (
            $1::int[] IS NULL

            OR EXISTS (
              SELECT 1
              FROM partner_zones pz_scope
              WHERE pz_scope.partner_id = psp.partner_id
                AND pz_scope.zone_id = ANY($1::int[])
            )
          )

        ORDER BY
          psp.partner_id ASC,
          s.category ASC,
          s.title ASC;
        `,
        [zoneFilterParam]
      ),

    ]);

    // --------------------------------------------------
    // 4. FORMAT ZONE GEOMETRY
    // --------------------------------------------------

    const zones = zonesRes.rows.map((zone) => ({
      ...zone,

      boundary_geojson: zone.boundary_geojson_text
        ? JSON.parse(zone.boundary_geojson_text)
        : null,
=======
      // Optional selected zone filter
const requestedZoneId = req.query.zone_id
  ? Number(req.query.zone_id)
  : null;

if (
  req.query.zone_id &&
  (!Number.isSafeInteger(requestedZoneId) ||
    requestedZoneId <= 0)
) {
  return res.status(400).json({
    success: false,
    error: 'Invalid zone ID.',
  });
}

if (requestedZoneId !== null) {
  if (!isGlobal && !zoneIds.includes(requestedZoneId)) {
    return res.status(403).json({
      success: false,
      error: 'You do not have access to this zone.',
    });
  }

  const zoneParam = addParam(requestedZoneId);

  conditions.push(`
    (
      b.zone_id = ${zoneParam}
      OR EXISTS (
        SELECT 1
        FROM partner_zones pz_scope
        WHERE pz_scope.partner_id = pp.id
          AND pz_scope.zone_id = ${zoneParam}
      )
    )
  `);
}
    const zones = zonesRes.rows.map((z) => ({
      ...z,
      boundary_geojson: z.boundary_geojson_text ? JSON.parse(z.boundary_geojson_text) : null,
>>>>>>> origin/main
    }));

    // --------------------------------------------------
    // 5. SEND COMPLETE RESPONSE
    // --------------------------------------------------

    return res.status(200).json({
      success: true,

      zones,

      services: servicesRes.rows,

      partners: partnersRes.rows,

      payouts: payoutsRes.rows,

      ledger: ledgerRes.rows,

      servicePreferences: preferencesRes.rows,

      commissionSummary: revenueRes.rows[0] || {
        total_gross: '0.00',
        total_platform_fee: '0.00',
        total_partner_earning: '0.00',
        completed_jobs: 0,
      },
    });

  } catch (err) {
    console.error(
      '[ADMIN OVERVIEW ERROR]',
      err
    );

    next(err);
  }
}




/**
 * GET /api/admin/ledger
 * Complete historical partner ledger with server-side filtering and pagination.
 */

export async function getAdminLedger(req, res, next) {
  try {
    // --------------------------------------------------
    // 1. ADMIN / ZONAL ADMIN ACCESS SCOPE
    // --------------------------------------------------
    const isGlobal = req.zoneScope?.isGlobal !== false;

    const zoneIds = Array.isArray(req.zoneScope?.zoneIds)
      ? req.zoneScope.zoneIds
      : [];

    const emptySummary = {
      total_transactions: 0,
      total_credits: '0.00',
      total_debits: '0.00',
      net_movement: '0.00',
    };

    if (!isGlobal && zoneIds.length === 0) {
      return res.status(200).json({
        success: true,
        ledger: [],
        summary: emptySummary,
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
    }

    // --------------------------------------------------
    // 2. PAGINATION
    // --------------------------------------------------
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(5, Number.parseInt(req.query.limit, 10) || 10)
    );

    const offset = (page - 1) * limit;

    // --------------------------------------------------
    // 3. FILTER PARAMETERS
    // --------------------------------------------------
    const partnerId = req.query.partner_id
      ? Number(req.query.partner_id)
      : null;

    const fromDate = req.query.from || null;
    const toDate = req.query.to || null;

    const entryType = req.query.entry_type
      ? String(req.query.entry_type).trim()
      : null;

    // Validate real calendar dates in YYYY-MM-DD format
    const validDate = (value) => {
      if (!value) return true;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const [year, month, day] = value.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));

      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      );
    };

    if (!validDate(fromDate) || !validDate(toDate)) {
      return res.status(400).json({
        success: false,
        error: 'Dates must be valid YYYY-MM-DD values.',
      });
    }

    if (fromDate && toDate && fromDate > toDate) {
      return res.status(400).json({
        success: false,
        error: 'From date cannot be later than To date.',
      });
    }

    if (
      req.query.partner_id &&
      (!Number.isSafeInteger(partnerId) || partnerId <= 0)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid partner ID.',
      });
    }

    if (entryType && entryType.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Invalid transaction type.',
      });
    }

    // --------------------------------------------------
    // 4. BUILD COMMON FILTER CONDITIONS
    // --------------------------------------------------
    const params = [];
    const conditions = [];

    const addParam = (value) => {
      params.push(value);
      return `$${params.length}`;
    };

    // Partner filter
    if (partnerId !== null) {
      conditions.push(
        `pl.partner_id = ${addParam(partnerId)}`
      );
    }

    // Transaction type filter
    if (entryType) {
      conditions.push(
        `pl.entry_type = ${addParam(entryType)}`
      );
    }

    // From date: inclusive, Indian Standard Time
    if (fromDate) {
      const p = addParam(fromDate);

      conditions.push(`
        pl.created_at >=
        (${p}::date::timestamp AT TIME ZONE 'Asia/Kolkata')
      `);
    }

    // To date: inclusive, Indian Standard Time
    if (toDate) {
      const p = addParam(toDate);

      conditions.push(`
        pl.created_at <
        ((${p}::date + INTERVAL '1 day')
        AT TIME ZONE 'Asia/Kolkata')
      `);
    }

    // Preserve Zonal Admin visibility
    if (!isGlobal) {
      const p = addParam(zoneIds);

      conditions.push(`
        (
          b.zone_id = ANY(${p}::int[])
          OR EXISTS (
            SELECT 1
            FROM partner_zones pz_scope
            WHERE pz_scope.partner_id = pp.id
              AND pz_scope.zone_id = ANY(${p}::int[])
          )
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // Common joins and conditions for count and summary
    const commonFrom = `
      FROM partner_ledger pl
      JOIN partner_profiles pp
        ON pp.id = pl.partner_id
      LEFT JOIN bookings b
        ON b.id = pl.booking_id
      ${whereClause}
    `;

    // --------------------------------------------------
    // 5. TOTAL MATCHING RECORDS
    // --------------------------------------------------
    const countQuery = query(
      `
      SELECT COUNT(*)::bigint AS total
      ${commonFrom}
      `,
      params
    );

    // --------------------------------------------------
    // 6. DYNAMIC FINANCIAL SUMMARY
    // Calculated over ALL matching records, not current page
    // --------------------------------------------------
    const summaryQuery = query(
      `
      SELECT
        COUNT(*)::bigint AS total_transactions,

        COALESCE(
          SUM(
            CASE
              WHEN pl.amount > 0 THEN pl.amount
              ELSE 0
            END
          ),
          0
        )::numeric(20,2) AS total_credits,

        COALESCE(
          SUM(
            CASE
              WHEN pl.amount < 0 THEN ABS(pl.amount)
              ELSE 0
            END
          ),
          0
        )::numeric(20,2) AS total_debits,

        COALESCE(
          SUM(pl.amount),
          0
        )::numeric(20,2) AS net_movement

      ${commonFrom}
      `,
      params
    );

    const [countResult, summaryResult] = await Promise.all([
      countQuery,
      summaryQuery,
    ]);

    const total = Number(countResult.rows[0]?.total || 0);
    const totalPages = Math.ceil(total / limit);

    const summaryRow = summaryResult.rows[0] || {};

    const summary = {
      total_transactions: Number(
        summaryRow.total_transactions || 0
      ),
      total_credits: String(
        summaryRow.total_credits || '0.00'
      ),
      total_debits: String(
        summaryRow.total_debits || '0.00'
      ),
      net_movement: String(
        summaryRow.net_movement || '0.00'
      ),
    };

    // --------------------------------------------------
    // 7. FETCH CURRENT PAGE
    // --------------------------------------------------
    const limitParam = addParam(limit);
    const offsetParam = addParam(offset);

    const ledgerResult = await query(
      `
      SELECT
        pl.id,
        pl.partner_id,
        u.full_name AS partner_name,
        pl.booking_id,
        b.booking_code,
        pl.entry_type,
        pl.amount,
        pl.balance_after,
        pl.remarks,
        pl.created_at,
        pl.created_by_user_id,
        actor.full_name AS updated_by_name,
        actor.role AS updated_by_role

      FROM partner_ledger pl

      JOIN partner_profiles pp
        ON pp.id = pl.partner_id

      JOIN users u
        ON u.id = pp.user_id

      LEFT JOIN bookings b
        ON b.id = pl.booking_id

      LEFT JOIN users actor
        ON actor.id = pl.created_by_user_id

      ${whereClause}

      ORDER BY
        pl.created_at DESC,
        pl.id DESC

      LIMIT ${limitParam}
      OFFSET ${offsetParam}
      `,
      params
    );

    // --------------------------------------------------
    // 8. RESPONSE
    // --------------------------------------------------
    return res.status(200).json({
      success: true,

      ledger: ledgerResult.rows,

      summary,

      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });

  } catch (err) {
    next(err);
  }
}



<<<<<<< HEAD
=======
/**
 * GET /api/admin/ledger
 * Complete historical partner ledger with server-side filtering and pagination.
 */

export async function getAdminLedger(req, res, next) {
  try {
    // --------------------------------------------------
    // 1. ADMIN / ZONAL ADMIN ACCESS SCOPE
    // --------------------------------------------------
    const isGlobal = req.zoneScope?.isGlobal !== false;

    const zoneIds = Array.isArray(req.zoneScope?.zoneIds)
      ? req.zoneScope.zoneIds
      : [];

    const emptySummary = {
      total_transactions: 0,
      total_credits: '0.00',
      total_debits: '0.00',
      net_movement: '0.00',
    };

    if (!isGlobal && zoneIds.length === 0) {
      return res.status(200).json({
        success: true,
        ledger: [],
        summary: emptySummary,
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
    }

    // --------------------------------------------------
    // 2. PAGINATION
    // --------------------------------------------------
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(5, Number.parseInt(req.query.limit, 10) || 10)
    );

    const offset = (page - 1) * limit;

    // --------------------------------------------------
    // 3. FILTER PARAMETERS
    // --------------------------------------------------
    const partnerId = req.query.partner_id
      ? Number(req.query.partner_id)
      : null;

    const fromDate = req.query.from || null;
    const toDate = req.query.to || null;

    const entryType = req.query.entry_type
      ? String(req.query.entry_type).trim()
      : null;

    // Validate real calendar dates in YYYY-MM-DD format
    const validDate = (value) => {
      if (!value) return true;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }

      const [year, month, day] = value.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));

      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      );
    };

    if (!validDate(fromDate) || !validDate(toDate)) {
      return res.status(400).json({
        success: false,
        error: 'Dates must be valid YYYY-MM-DD values.',
      });
    }

    if (fromDate && toDate && fromDate > toDate) {
      return res.status(400).json({
        success: false,
        error: 'From date cannot be later than To date.',
      });
    }

    if (
      req.query.partner_id &&
      (!Number.isSafeInteger(partnerId) || partnerId <= 0)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid partner ID.',
      });
    }

    if (entryType && entryType.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Invalid transaction type.',
      });
    }

    // --------------------------------------------------
    // 4. BUILD COMMON FILTER CONDITIONS
    // --------------------------------------------------
    const params = [];
    const conditions = [];

    const addParam = (value) => {
      params.push(value);
      return `$${params.length}`;
    };

    // Partner filter
    if (partnerId !== null) {
      conditions.push(
        `pl.partner_id = ${addParam(partnerId)}`
      );
    }

    // Transaction type filter
    if (entryType) {
      conditions.push(
        `pl.entry_type = ${addParam(entryType)}`
      );
    }

    // From date: inclusive, Indian Standard Time
    if (fromDate) {
      const p = addParam(fromDate);

      conditions.push(`
        pl.created_at >=
        (${p}::date::timestamp AT TIME ZONE 'Asia/Kolkata')
      `);
    }

    // To date: inclusive, Indian Standard Time
    if (toDate) {
      const p = addParam(toDate);

      conditions.push(`
        pl.created_at <
        ((${p}::date + INTERVAL '1 day')
        AT TIME ZONE 'Asia/Kolkata')
      `);
    }

    // Preserve Zonal Admin visibility
    if (!isGlobal) {
      const p = addParam(zoneIds);

      conditions.push(`
        (
          b.zone_id = ANY(${p}::int[])
          OR EXISTS (
            SELECT 1
            FROM partner_zones pz_scope
            WHERE pz_scope.partner_id = pp.id
              AND pz_scope.zone_id = ANY(${p}::int[])
          )
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // Common joins and conditions for count and summary
    const commonFrom = `
      FROM partner_ledger pl
      JOIN partner_profiles pp
        ON pp.id = pl.partner_id
      LEFT JOIN bookings b
        ON b.id = pl.booking_id
      ${whereClause}
    `;

    // --------------------------------------------------
    // 5. TOTAL MATCHING RECORDS
    // --------------------------------------------------
    const countQuery = query(
      `
      SELECT COUNT(*)::bigint AS total
      ${commonFrom}
      `,
      params
    );

    // --------------------------------------------------
    // 6. DYNAMIC FINANCIAL SUMMARY
    // Calculated over ALL matching records, not current page
    // --------------------------------------------------
    const summaryQuery = query(
      `
      SELECT
        COUNT(*)::bigint AS total_transactions,

        COALESCE(
          SUM(
            CASE
              WHEN pl.amount > 0 THEN pl.amount
              ELSE 0
            END
          ),
          0
        )::numeric(20,2) AS total_credits,

        COALESCE(
          SUM(
            CASE
              WHEN pl.amount < 0 THEN ABS(pl.amount)
              ELSE 0
            END
          ),
          0
        )::numeric(20,2) AS total_debits,

        COALESCE(
          SUM(pl.amount),
          0
        )::numeric(20,2) AS net_movement

      ${commonFrom}
      `,
      params
    );

    const [countResult, summaryResult] = await Promise.all([
      countQuery,
      summaryQuery,
    ]);

    const total = Number(countResult.rows[0]?.total || 0);
    const totalPages = Math.ceil(total / limit);

    const summaryRow = summaryResult.rows[0] || {};

    const summary = {
      total_transactions: Number(
        summaryRow.total_transactions || 0
      ),
      total_credits: String(
        summaryRow.total_credits || '0.00'
      ),
      total_debits: String(
        summaryRow.total_debits || '0.00'
      ),
      net_movement: String(
        summaryRow.net_movement || '0.00'
      ),
    };

    // --------------------------------------------------
    // 7. FETCH CURRENT PAGE
    // --------------------------------------------------
    const limitParam = addParam(limit);
    const offsetParam = addParam(offset);

    const ledgerResult = await query(
      `
      SELECT
        pl.id,
        pl.partner_id,
        u.full_name AS partner_name,
        pl.booking_id,
        b.booking_code,
        pl.entry_type,
        pl.amount,
        pl.balance_after,
        pl.remarks,
        pl.created_at,
        pl.created_by_user_id,
        actor.full_name AS updated_by_name,
        actor.role AS updated_by_role

      FROM partner_ledger pl

      JOIN partner_profiles pp
        ON pp.id = pl.partner_id

      JOIN users u
        ON u.id = pp.user_id

      LEFT JOIN bookings b
        ON b.id = pl.booking_id

      LEFT JOIN users actor
        ON actor.id = pl.created_by_user_id

      ${whereClause}

      ORDER BY
        pl.created_at DESC,
        pl.id DESC

      LIMIT ${limitParam}
      OFFSET ${offsetParam}
      `,
      params
    );

    // --------------------------------------------------
    // 8. RESPONSE
    // --------------------------------------------------
    return res.status(200).json({
      success: true,

      ledger: ledgerResult.rows,

      summary,

      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });

  } catch (err) {
    next(err);
  }
}



>>>>>>> origin/main

/**
 * POST /api/admin/zones
 * Body: { zone_name, city, state, boundary_geojson }
 */
export async function createServiceZone(req, res, next) {
  try {
    const zoneName = String(req.body.zone_name || '').trim();
    const city = String(req.body.city || '').trim();
    const state = String(req.body.state || '').trim();
    const boundaryGeoJson = req.body.boundary_geojson;

    if (!zoneName || !city || !state || !boundaryGeoJson || boundaryGeoJson.type !== 'Polygon') {
      return res.status(400).json({
        error: 'zone_name, city, state, and a valid GeoJSON Polygon boundary_geojson are required',
      });
    }

    const geoJsonString = JSON.stringify(boundaryGeoJson);

    const { rows } = await query(
      `
      INSERT INTO service_zones (zone_name, city, state, is_active, boundary)
      VALUES (
        $1,
        $2,
        $3,
        TRUE,
        ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($4), 4326))
      )
      RETURNING
        id,
        zone_name,
        city,
        state,
        is_active,
        ST_AsGeoJSON(boundary) AS boundary_geojson_text;
      `,
      [zoneName, city, state, geoJsonString]
    );

    const created = rows[0];
    return res.status(201).json({
      zone: {
        ...created,
        boundary_geojson: JSON.parse(created.boundary_geojson_text),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/zones/:zoneId/toggle
 */
export async function toggleServiceZone(req, res, next) {
  try {
    const zoneId = Number.parseInt(req.params.zoneId, 10);
    if (Number.isNaN(zoneId)) {
      return res.status(400).json({ error: 'Valid zoneId is required' });
    }

    const { rows } = await query(
      `
      UPDATE service_zones
      SET is_active = NOT is_active
      WHERE id = $1
      AND is_deleted = FALSE
      RETURNING id, zone_name, is_active;
      `,
      [zoneId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Service zone not found' });
    }

    return res.status(200).json({ zone: rows[0] });
  } catch (err) {
    next(err);
  }
}


/**
 * PUT /api/admin/zones/:zoneId
 * Update zone details and geographical boundary.
 */
export async function updateServiceZone(req, res, next) {
  try {
    const zoneId = Number.parseInt(req.params.zoneId, 10);

    if (!Number.isInteger(zoneId) || zoneId <= 0) {
      return res.status(400).json({ error: 'Valid zoneId is required' });
    }

    const zoneName = String(req.body.zone_name || '').trim();
    const city = String(req.body.city || '').trim();
    const state = String(req.body.state || '').trim();
    const boundaryGeoJson = req.body.boundary_geojson;

    if (
      !zoneName ||
      !city ||
      !state ||
      !boundaryGeoJson ||
      boundaryGeoJson.type !== 'Polygon' ||
      !Array.isArray(boundaryGeoJson.coordinates) ||
      !Array.isArray(boundaryGeoJson.coordinates[0]) ||
      boundaryGeoJson.coordinates[0].length < 4
    ) {
      return res.status(400).json({
        error: 'Zone name, city, state and a valid Polygon boundary are required.'
      });
    }

    const geoJsonString = JSON.stringify(boundaryGeoJson);

    const { rows } = await query(
      `
        UPDATE service_zones
        SET
          zone_name = $1,
          city = $2,
          state = $3,
          boundary = ST_MakeValid(
            ST_SetSRID(
              ST_GeomFromGeoJSON($4),
              4326
            )
          )
        WHERE id = $5
          AND is_deleted = FALSE
        RETURNING
          id,
          zone_name,
          city,
          state,
          is_active,
          ST_AsGeoJSON(boundary) AS boundary_geojson_text;
      `,
      [zoneName, city, state, geoJsonString, zoneId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'Service zone not found or already archived.'
      });
    }

    const updated = rows[0];

    return res.status(200).json({
      message: 'Service zone updated successfully.',
      zone: {
        ...updated,
        boundary_geojson: JSON.parse(updated.boundary_geojson_text)
      }
    });

  } catch (err) {
    next(err);
  }
}


/**
 * DELETE /api/admin/zones/:zoneId
 * Soft archive a service zone.
 */
export async function archiveServiceZone(req, res, next) {
  try {
    const zoneId = Number.parseInt(req.params.zoneId, 10);

    if (!Number.isInteger(zoneId) || zoneId <= 0) {
      return res.status(400).json({
        error: 'Valid zoneId is required'
      });
    }

    const { rows } = await query(
      `
        UPDATE service_zones
        SET
          is_deleted = TRUE,
          is_active = FALSE
        WHERE id = $1
          AND is_deleted = FALSE
        RETURNING id, zone_name, city, state;
      `,
      [zoneId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'Service zone not found or already archived.'
      });
    }

    return res.status(200).json({
      message: 'Service zone archived successfully.',
      zone: rows[0]
    });

  } catch (err) {
    next(err);
  }
}



/**
 * POST /api/admin/services
 * Body: { zone_id, category, title, description, base_price, duration_mins }
 */
export async function createZoneService(req, res, next) {
  try {
    const zoneId = Number.parseInt(req.body.zone_id, 10);
    const category = String(req.body.category || '').trim();
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const basePrice = Number(req.body.base_price);
    const durationMins = Number.parseInt(req.body.duration_mins ?? '60', 10);

    if (
      Number.isNaN(zoneId) ||
      !category ||
      !title ||
      Number.isNaN(basePrice) ||
      basePrice < 0 ||
      Number.isNaN(durationMins) ||
      durationMins <= 0
    ) {
      return res.status(400).json({
        error: 'zone_id, category, title, base_price (>= 0), and duration_mins (> 0) are required',
      });
    }

    const { rows } = await query(
      `
      INSERT INTO services (zone_id, category, title, description, base_price, duration_mins, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, TRUE)
      RETURNING id, zone_id, category, title, description, base_price, duration_mins, is_active;
      `,
      [zoneId, category, title, description, basePrice, durationMins]
    );

    return res.status(201).json({ service: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/partners/:partnerId
 * Body: { kyc_status?, commission_rate?, zone_ids? }
 */


const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export async function updatePartnerAdmin(req, res, next) {
  const client = await getClient();
  let inTransaction = false;

  try {
    const partnerId = Number.parseInt(req.params.partnerId, 10);
    if (Number.isNaN(partnerId) || partnerId <= 0) {
      return res.status(400).json({ error: 'Valid partnerId is required' });
    }

    const body = req.body ?? {};
    const hasKycStatus = Object.prototype.hasOwnProperty.call(body, 'kyc_status');
    const hasCommissionRate = Object.prototype.hasOwnProperty.call(body, 'commission_rate');
    const hasPan = Object.prototype.hasOwnProperty.call(body, 'pan_number');
    const hasAadhaarLast4 = Object.prototype.hasOwnProperty.call(body, 'aadhaar_last4');
    const hasSkills = Object.prototype.hasOwnProperty.call(body, 'skills');

let cleanSkills = [];

if (hasSkills) {
  if (!Array.isArray(body.skills)) {
    return res.status(400).json({
      error: 'Skills must be provided as an array.',
    });
  }

  cleanSkills = [
    ...new Set(
      body.skills
        .map((skill) => String(skill ?? '').trim())
        .filter(Boolean)
    ),
  ];

  if (cleanSkills.length > 50) {
    return res.status(400).json({
      error: 'Maximum 50 skills are allowed.',
    });
  }
}
    const { zone_ids } = body;

    let nextKycStatusArg = null;
    if (hasKycStatus) {
      const normalizedStatus = String(body.kyc_status ?? '').trim().toUpperCase();
      if (!['PENDING', 'VERIFIED', 'REJECTED'].includes(normalizedStatus)) {
        return res.status(400).json({ error: 'Invalid kyc_status' });
      }
      nextKycStatusArg = normalizedStatus;
    }

    let nextRateArg = null;
    if (hasCommissionRate) {
      const rate = Number(body.commission_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        return res.status(400).json({ error: 'commission_rate must be between 0 and 100' });
      }
      nextRateArg = rate;
    }

    const cleanPan = hasPan
      ? String(body.pan_number ?? '').trim().toUpperCase() || null
      : null;

    if (cleanPan && !PAN_REGEX.test(cleanPan)) {
      return res.status(400).json({
        error: 'Invalid PAN format (expected 10 characters, e.g. ABCDE1234F).',
      });
    }

    const rawAadhaarDigits = hasAadhaarLast4
      ? String(body.aadhaar_last4 ?? '').replace(/\D/g, '')
      : '';

    if (
      hasAadhaarLast4 &&
      rawAadhaarDigits &&
      rawAadhaarDigits.length !== 4 &&
      rawAadhaarDigits.length !== 12
    ) {
      return res.status(400).json({
        error: 'Aadhaar reference must be 4 digits (or 12 digits to extract last 4).',
      });
    }

    const cleanAadhaarLast4 = hasAadhaarLast4
      ? rawAadhaarDigits
        ? rawAadhaarDigits.slice(-4)
        : null
      : null;

    await client.query('BEGIN');
    inTransaction = true;

    const { rows } = await client.query(
      `
      UPDATE partner_profiles
      SET
        kyc_status = COALESCE($1::text, kyc_status),
        commission_rate = COALESCE($2::numeric, commission_rate),
        pan_number = CASE WHEN $3::boolean THEN $4::text ELSE pan_number END,
        aadhaar_last4 = CASE WHEN $5::boolean THEN $6::text ELSE aadhaar_last4 END,
        kyc_doc_type = CASE
          WHEN (CASE WHEN $3::boolean THEN $4::text ELSE pan_number END) IS NOT NULL
           AND (CASE WHEN $5::boolean THEN $6::text ELSE aadhaar_last4 END) IS NOT NULL THEN 'BOTH'
          WHEN (CASE WHEN $3::boolean THEN $4::text ELSE pan_number END) IS NOT NULL THEN 'PAN'
          WHEN (CASE WHEN $5::boolean THEN $6::text ELSE aadhaar_last4 END) IS NOT NULL THEN 'AADHAAR'
          ELSE NULL
        END,
        kyc_verified_at = CASE
          WHEN COALESCE($1::text, kyc_status) = 'VERIFIED'
            THEN COALESCE(kyc_verified_at, CURRENT_TIMESTAMP)
          ELSE NULL
        END,
        is_online = CASE
          WHEN COALESCE($1::text, kyc_status) <> 'VERIFIED' THEN FALSE
          ELSE is_online
        END
      WHERE id = $7::int
      RETURNING
        id,
        kyc_status,
        kyc_doc_type,
        pan_number,
        aadhaar_last4,
        kyc_verified_at,
        commission_rate,
        is_online;
      `,
      [
        nextKycStatusArg,  // $1::text
        nextRateArg,       // $2::numeric
        hasPan,            // $3::boolean
        cleanPan,          // $4::text
        hasAadhaarLast4,   // $5::boolean
        cleanAadhaarLast4, // $6::text
        partnerId,         // $7::int
      ]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    if (Array.isArray(zone_ids)) {
      const cleanZoneIds = zone_ids
        .map((id) => Number.parseInt(id, 10))
        .filter((id) => !Number.isNaN(id));

      await client.query(`DELETE FROM partner_zones WHERE partner_id = $1::int;`, [partnerId]);

      for (let i = 0; i < cleanZoneIds.length; i += 1) {
        await client.query(
          `
          INSERT INTO partner_zones (partner_id, zone_id, is_primary)
          VALUES ($1::int, $2::int, $3::boolean);
          `,
          [partnerId, cleanZoneIds[i], i === 0]
        );
      }
    }
    // ---------------------------------------------
// Update partner skills
// ---------------------------------------------

if (hasSkills) {
  // Remove existing skills for this partner.
  const deleteResult = await client.query(
    `
    DELETE FROM partner_skills
    WHERE partner_id = $1::int;
    `,
    [partnerId]
  );

  console.log(
    `[Partner Skills] Deleted ${deleteResult.rowCount} old records for partner ${partnerId}`
  );

  // Insert newly selected skills.
  if (cleanSkills.length > 0) {
    const insertResult = await client.query(
      `
      INSERT INTO partner_skills (
        partner_id,
        category
      )
      SELECT
        $1::int,
        skill
      FROM UNNEST($2::text[]) AS skill;
      `,
      [partnerId, cleanSkills]
    );

    console.log(
      `[Partner Skills] Inserted ${insertResult.rowCount} records for partner ${partnerId}`
    );
  }
}

const { rows: savedSkills } = await client.query(
  `
  SELECT category
  FROM partner_skills
  WHERE partner_id = $1::int
  ORDER BY category;
  `,
  [partnerId]
);
    await client.query('COMMIT');
    inTransaction = false;

    return res.status(200).json({
  message: 'Partner settings updated successfully',
  partner: {
    ...rows[0],
    skills: savedSkills.map((row) => row.category),
  },
});
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK').catch(() => {});
    }
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'This PAN number is already assigned to another partner.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * PATCH /api/admin/payouts/:payoutId
 * Body: { status: 'PAID' | 'REJECTED' }
 */
export async function processPayoutRequest(req, res, next) {
  const client = await getClient();
  try {
    const payoutId = Number.parseInt(req.params.payoutId, 10);
    const status = String(req.body.status || '').toUpperCase();

    if (Number.isNaN(payoutId) || !['PAID', 'REJECTED'].includes(status)) {
      client.release();
      return res.status(400).json({ error: 'Valid payoutId and status (PAID or REJECTED) are required' });
    }

    await client.query('BEGIN');

    const payoutRes = await client.query(
      `
      SELECT pr.id, pr.partner_id, pr.amount, pr.status, pp.wallet_balance
      FROM payout_requests pr
      JOIN partner_profiles pp ON pp.id = pr.partner_id
      WHERE pr.id = $1
      FOR UPDATE OF pr, pp;
      `,
      [payoutId]
    );

    if (payoutRes.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(404).json({ error: 'Payout request not found' });
    }

    const payout = payoutRes.rows[0];
    if (payout.status !== 'REQUESTED') {
      await client.query('ROLLBACK');
      client.release();
      return res.status(409).json({ error: `Payout is already ${payout.status}` });
    }

    await client.query(
      `
      UPDATE payout_requests
      SET status = $1, processed_at = CURRENT_TIMESTAMP
      WHERE id = $2;
      `,
      [status, payoutId]
    );

    // If rejected, credit the reserved amount back to the partner's wallet
    if (status === 'REJECTED') {
      const refundedBalance = Number((Number(payout.wallet_balance) + Number(payout.amount)).toFixed(2));
      await client.query(
        `UPDATE partner_profiles SET wallet_balance = $1 WHERE id = $2;`,
        [refundedBalance, payout.partner_id]
      );
      await client.query(
        `
        INSERT INTO partner_ledger (partner_id, entry_type, amount, balance_after, remarks)
        VALUES ($1, 'ADJUSTMENT', $2, $3, $4);
        `,
        [payout.partner_id, payout.amount, refundedBalance, `Refund for rejected payout #${payoutId}`]
      );
    }

    await client.query('COMMIT');
    client.release();

    return res.status(200).json({ message: `Payout marked ${status}` });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    next(err);
  }
}

/**
 * GET /api/admin/partners
 */
export async function listPartners(req, res, next) {
  try {
    const result = await query(
      `
      SELECT
        pp.id AS partner_id,
        pp.service_category,
        pp.is_verified,
        pp.is_available,
        pp.rating_avg,
        pp.total_jobs,
        pp.zone_id,
        sz.zone_name,
        u.id AS user_id,
        u.full_name,
        u.email,
        u.phone,
        u.created_at
      FROM partner_profiles pp
      JOIN users u ON u.id = pp.user_id
      LEFT JOIN service_zones sz ON sz.id = pp.zone_id
      ORDER BY pp.is_verified ASC, pp.id DESC;
      `
    );
    return res.status(200).json({ partners: result.rows });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/partners/:id
 * Body: { is_verified?, zone_id?, service_category? }
 */
export async function updatePartnerProfile(req, res, next) {
  try {
    const partnerId = Number.parseInt(req.params.id, 10);
    const { is_verified, zone_id, service_category } = req.body;

    if (Number.isNaN(partnerId)) {
      return res.status(400).json({ error: 'Invalid partner id' });
    }

    const result = await query(
      `
      UPDATE partner_profiles
      SET
        is_verified = COALESCE($1, is_verified),
        zone_id = COALESCE($2, zone_id),
        service_category = COALESCE($3, service_category),
        is_available = CASE WHEN $1 = FALSE THEN FALSE ELSE is_available END
      WHERE id = $4
      RETURNING *;
      `,
      [
        typeof is_verified === 'boolean' ? is_verified : null,
        zone_id ? Number.parseInt(zone_id, 10) : null,
        service_category ? service_category.trim() : null,
        partnerId,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Partner profile not found' });
    }

    return res.status(200).json({ partner: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    const serviceId = Number.parseInt(req.params.id, 10);
    const { title, category, description, base_price, duration_mins, is_active } = req.body;

    if (Number.isNaN(serviceId)) {
      return res.status(400).json({ error: 'Invalid service id' });
    }

    const result = await query(
      `
      UPDATE services
      SET
        title = COALESCE($1, title),
        category = COALESCE($2, category),
        description = COALESCE($3, description),
        base_price = COALESCE($4, base_price),
        duration_mins = COALESCE($5, duration_mins),
        is_active = COALESCE($6, is_active)
      WHERE id = $7
      RETURNING *;
      `,
      [
        title ? title.trim() : null,
        category ? category.trim() : null,
        description !== undefined ? description.trim() : null,
        base_price !== undefined ? Number(base_price) : null,
        duration_mins !== undefined ? Number(duration_mins) : null,
        typeof is_active === 'boolean' ? is_active : null,
        serviceId,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Service not found' });
    }

    return res.status(200).json({ service: result.rows[0] });
  } catch (err) {
    next(err);
  }
}



/* =========================================================
   ADMIN BOOKING MANAGEMENT
   ========================================================= */

/**
 * GET /api/admin/bookings
 *
 * Query parameters:
 * q, status, date_from, date_to, page, limit
 */
export async function getAdminBookings(req, res, next) {
  try {
    const search = String(req.query.q || "").trim();
    const status = String(req.query.status || "").trim().toUpperCase();
    const dateFrom = req.query.date_from || null;
    const dateTo = req.query.date_to || null;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );
    const offset = (page - 1) * limit;

    const whereSql = `
      WHERE (
        $1 = ''
        OR b.booking_code ILIKE '%' || $1 || '%'
        OR cu.full_name ILIKE '%' || $1 || '%'
        OR cu.phone ILIKE '%' || $1 || '%'
        OR pu.full_name ILIKE '%' || $1 || '%'
        OR pu.phone ILIKE '%' || $1 || '%'
        OR s.title ILIKE '%' || $1 || '%'
      )
      AND ($2 = '' OR b.status = $2)
      AND ($3::date IS NULL OR b.scheduled_date >= $3::date)
      AND ($4::date IS NULL OR b.scheduled_date <= $4::date)
    `;

    const params = [search, status, dateFrom, dateTo];

    const countResult = await query(
      `
      SELECT COUNT(*)::int AS total
      FROM bookings b
      JOIN users cu ON cu.id = b.customer_id
      LEFT JOIN partner_profiles pp ON pp.id = b.partner_id
      LEFT JOIN users pu ON pu.id = pp.user_id
      JOIN services s ON s.id = b.service_id
      ${whereSql};
      `,
      params
    );

    const bookingsResult = await query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.status,
        b.quantity,

        TO_CHAR(b.scheduled_date, 'YYYY-MM-DD')
          AS scheduled_date,

        b.scheduled_slot,
        b.address_line,
        b.gross_amount,
        b.platform_fee,
        b.partner_earning,
        b.created_at,
        b.completed_at,

        cu.id AS customer_id,
        cu.full_name AS customer_name,
        cu.phone AS customer_phone,

        pp.id AS partner_id,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,

        s.title AS service_title,
        s.category AS service_category,

        sz.zone_name,

        pay.payment_method,
        pay.payment_status

      FROM bookings b

      JOIN users cu ON cu.id = b.customer_id

      LEFT JOIN partner_profiles pp
        ON pp.id = b.partner_id

      LEFT JOIN users pu
        ON pu.id = pp.user_id

      JOIN services s
        ON s.id = b.service_id

      JOIN service_zones sz
        ON sz.id = b.zone_id

      LEFT JOIN LATERAL (
        SELECT
          payment_method,
          status AS payment_status
        FROM payments
        WHERE booking_id = b.id
        ORDER BY id DESC
        LIMIT 1
      ) pay ON TRUE

      ${whereSql}

      ORDER BY b.created_at DESC, b.id DESC
      LIMIT $5 OFFSET $6;
      `,
      [...params, limit, offset]
    );

    const total = countResult.rows[0].total;

    return res.status(200).json({
      bookings: bookingsResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    });

  } catch (err) {
    next(err);
  }
}


/**
 * GET /api/admin/bookings/:bookingId
 *
 * Returns complete booking information.
 */
export async function getAdminBookingDetails(req, res, next) {
  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({
        error: "Valid booking ID is required.",
      });
    }

    const { rows } = await query(
      `
      SELECT
        b.*,

        TO_CHAR(b.scheduled_date, 'YYYY-MM-DD')
          AS scheduled_date,

        cu.full_name AS customer_name,
        cu.phone AS customer_phone,
        cu.email AS customer_email,

        pp.id AS partner_id,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,

        s.title AS service_title,
        s.category AS service_category,

        sz.zone_name,
        sz.city,

        pay.payment_method,
        pay.provider AS payment_provider,
        pay.status AS payment_status,
        pay.amount AS payment_amount

      FROM bookings b

      JOIN users cu ON cu.id = b.customer_id

      LEFT JOIN partner_profiles pp
        ON pp.id = b.partner_id

      LEFT JOIN users pu
        ON pu.id = pp.user_id

      JOIN services s
        ON s.id = b.service_id

      JOIN service_zones sz
        ON sz.id = b.zone_id

      LEFT JOIN LATERAL (
        SELECT *
        FROM payments
        WHERE booking_id = b.id
        ORDER BY id DESC
        LIMIT 1
      ) pay ON TRUE

      WHERE b.id = $1;
      `,
      [bookingId]
    );

    if (!rows.length) {
      return res.status(404).json({
        error: "Booking not found.",
      });
    }

    return res.status(200).json({
      booking: rows[0],
    });

  } catch (err) {
    next(err);
  }
}


/**
 * GET /api/admin/bookings/:bookingId/tracking
 *
 * Returns customer and partner GPS coordinates.
 */
export async function getAdminBookingTracking(req, res, next) {
  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({
        error: "Valid booking ID is required.",
      });
    }

    const { rows } = await query(
      `
      SELECT
        b.id AS booking_id,
        b.booking_code,
        b.status,

        b.address_line AS customer_address,

        ST_Y(b.customer_location::geometry)
          AS customer_lat,

        ST_X(b.customer_location::geometry)
          AS customer_lng,

        pp.id AS partner_id,
        pu.full_name AS partner_name,
        pu.phone AS partner_phone,

        CASE
          WHEN b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
          THEN ST_Y(pp.current_location::geometry)
          ELSE NULL
        END AS partner_lat,

        CASE
          WHEN b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
          THEN ST_X(pp.current_location::geometry)
          ELSE NULL
        END AS partner_lng,

        CASE
          WHEN b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
          THEN pp.location_updated_at
          ELSE NULL
        END AS partner_location_updated_at,

        CASE
          WHEN b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
            AND b.customer_location IS NOT NULL
            AND pp.current_location IS NOT NULL
          THEN ROUND(
            ST_Distance(
              b.customer_location::geography,
              pp.current_location::geography
            )::numeric,
            2
          )
          ELSE NULL
        END AS distance_meters,

        CASE
          WHEN b.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS')
            AND pp.location_updated_at >= NOW() - INTERVAL '2 minutes'
          THEN TRUE
          ELSE FALSE
        END AS is_location_fresh

      FROM bookings b

      LEFT JOIN partner_profiles pp
        ON pp.id = b.partner_id

      LEFT JOIN users pu
        ON pu.id = pp.user_id

      WHERE b.id = $1;
      `,
      [bookingId]
    );

    if (!rows.length) {
      return res.status(404).json({
        error: "Booking not found.",
      });
    }

    const tracking = rows[0];

    const trackingActive = [
      "ASSIGNED",
      "EN_ROUTE",
      "IN_PROGRESS",
    ].includes(tracking.status);

    return res.status(200).json({
      tracking: {
        ...tracking,
        tracking_active: trackingActive,
        distance_km:
          tracking.distance_meters !== null
            ? Number(
                (Number(tracking.distance_meters) / 1000).toFixed(2)
              )
            : null,
      },
    });

  } catch (err) {
    next(err);
  }
}

export async function getAdminBookingStatusHistory(req, res, next) {
  try {
    const { bookingId } = req.params;

    if (!bookingId) {
      return res.status(400).json({
        error: 'Booking ID is required.',
      });
    }

    const { rows } = await query(
      `
      SELECT *
      FROM booking_status_history
      WHERE booking_id = $1
      ORDER BY created_at DESC
      `,
      [bookingId]
    );

    return res.status(200).json({
      success: true,
      history: rows,
    });

  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/tax-report?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Protected (ADMIN)
 * Returns GST return summary/rows and ITR/partner payout & commission rows for the period.
 */
export async function getAdminTaxReport(req, res, next) {
  try {
    const fromDate = String(req.query.from || '').trim();
    const toDate = String(req.query.to || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      return res.status(400).json({
        error: 'Valid from and to dates (YYYY-MM-DD) are required.',
      });
    }

    if (fromDate > toDate) {
      return res.status(400).json({
        error: 'from date must be on or before to date.',
      });
    }

    // 1. GST-relevant completed booking & payment records in date range
    const gstRowsRes = await query(
      `
      SELECT
  b.id AS booking_id,
  b.booking_code,
  TO_CHAR(b.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
  TO_CHAR(b.completed_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS completed_date,
  sz.zone_name,
  sz.city,
  s.category AS service_category,
  s.title AS service_title,
  b.quantity,
  COALESCE(pay.payment_method, 'COD') AS payment_method,
  COALESCE(pay.status, 'PENDING') AS payment_status,
  COALESCE(b.gross_amount, 0) AS gross_amount,
  COALESCE(b.platform_fee, b.commission_amount, 0) AS platform_fee,
  COALESCE(b.partner_earning, 0) AS partner_earning,
  MAX(CASE WHEN i.series_code = 'CUST' THEN i.invoice_number END) AS cust_invoice_number,
  MAX(CASE WHEN i.series_code = 'COMM' THEN i.invoice_number END) AS comm_invoice_number,
  TO_CHAR(MIN(i.issued_at) AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS invoice_date
FROM bookings b
JOIN services s ON s.id = b.service_id
JOIN service_zones sz ON sz.id = b.zone_id
LEFT JOIN payments pay ON pay.booking_id = b.id
LEFT JOIN public.invoices i ON i.booking_id = b.id
WHERE UPPER(b.status) = 'COMPLETED'
  AND COALESCE((b.completed_at AT TIME ZONE 'Asia/Kolkata')::date, b.scheduled_date) BETWEEN $1::date AND $2::date
GROUP BY
  b.id,
  b.booking_code,
  b.scheduled_date,
  b.completed_at,
  sz.zone_name,
  sz.city,
  s.category,
  s.title,
  b.quantity,
  pay.payment_method,
  pay.status,
  b.gross_amount,
  b.platform_fee,
  b.commission_amount,
  b.partner_earning
ORDER BY b.id DESC;
      `,
      [fromDate, toDate]
    );

    // 2. ITR / Partner-wise earnings, commission, cash settlements & payouts in date range
    const itrPartnerRes = await query(
      `
      SELECT
  pp.id AS partner_id,
  u.full_name AS partner_name,
  u.phone AS partner_phone,
  pp.pan_number,
  pp.aadhaar_last4,
  pp.kyc_status,
  pp.commission_rate,
  COALESCE(b_agg.completed_bookings, 0)::int AS completed_bookings,
  COALESCE(b_agg.gross_volume, 0)::numeric(12,2) AS gross_volume,
  COALESCE(b_agg.platform_commission, 0)::numeric(12,2) AS platform_commission,
  COALESCE(b_agg.partner_earnings, 0)::numeric(12,2) AS partner_earnings,
  COALESCE(l_agg.cash_settlement_credits, 0)::numeric(12,2) AS cash_settlement_credits,
  COALESCE(p_agg.payout_debits, 0)::numeric(12,2) AS payout_debits,
  COALESCE(pp.wallet_balance, 0)::numeric(12,2) AS current_wallet_balance
FROM partner_profiles pp
JOIN users u ON u.id = pp.user_id
LEFT JOIN (
  SELECT
    b.partner_id,
    COUNT(*) AS completed_bookings,
    COALESCE(SUM(b.gross_amount), 0) AS gross_volume,
    COALESCE(SUM(b.platform_fee), 0) AS platform_commission,
    COALESCE(SUM(b.partner_earning), 0) AS partner_earnings
  FROM bookings b
  WHERE b.status = 'COMPLETED'
    AND ($1::date IS NULL OR COALESCE(b.completed_at::date, b.scheduled_date) >= $1::date)
    AND ($2::date IS NULL OR COALESCE(b.completed_at::date, b.scheduled_date) <= $2::date)
  GROUP BY b.partner_id
) b_agg ON b_agg.partner_id = pp.id
LEFT JOIN (
  SELECT
    pl.partner_id,
    COALESCE(SUM(pl.amount) FILTER (WHERE pl.entry_type = 'COD_COMMISSION_DEBIT'), 0) AS cash_settlement_credits
  FROM partner_ledger pl
  WHERE ($1::date IS NULL OR pl.created_at::date >= $1::date)
    AND ($2::date IS NULL OR pl.created_at::date <= $2::date)
  GROUP BY pl.partner_id
) l_agg ON l_agg.partner_id = pp.id
LEFT JOIN (
  SELECT
    pr.partner_id,
    COALESCE(SUM(pr.amount) FILTER (WHERE pr.status IN ('APPROVED', 'PAID', 'COMPLETED')), 0) AS payout_debits
  FROM payout_requests pr
  WHERE ($1::date IS NULL OR COALESCE(pr.processed_at::date, pr.created_at::date) >= $1::date)
    AND ($2::date IS NULL OR COALESCE(pr.processed_at::date, pr.created_at::date) <= $2::date)
  GROUP BY pr.partner_id
) p_agg ON p_agg.partner_id = pp.id
ORDER BY u.full_name ASC;
      `,
      [fromDate, toDate]
    );

    const summary = gstRowsRes.rows.reduce(
      (acc, r) => {
        acc.completed_count += 1;
        acc.gross_amount = Number((acc.gross_amount + Number(r.gross_amount)).toFixed(2));
        acc.platform_fee = Number((acc.platform_fee + Number(r.platform_fee)).toFixed(2));
        acc.partner_earning = Number((acc.partner_earning + Number(r.partner_earning)).toFixed(2));
        return acc;
      },
      { completed_count: 0, gross_amount: 0, platform_fee: 0, partner_earning: 0 }
    );

    return res.status(200).json({
      from: fromDate,
      to: toDate,
      summary,
      gstRows: gstRowsRes.rows,
      itrPartnerRows: itrPartnerRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

/* =========================================================
   ADMIN BOOKING REASSIGNMENT
   ========================================================= */

function getCurrentIstDateAndMinutes() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
}

function parseBookingSlot(slot) {
  const parseTime = (value) => {
    const match = String(value || '')
      .trim()
      .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);

    if (!match) return null;

    let hour = Number(match[1]);
    const minute = Number(match[2]);
    const period = (match[3] || '').toUpperCase();

    if (period === 'AM' && hour === 12) hour = 0;
    if (period === 'PM' && hour !== 12) hour += 12;

    if (hour > 23 || minute > 59) return null;

    return hour * 60 + minute;
  };

  const [startText, endText] = String(slot || '').split(' - ');
  const start = parseTime(startText);
  const end = parseTime(endText);

  if (start === null || end === null) return null;

  return { start, end };
}

function validateReassignmentWindow(booking) {
  const slot = parseBookingSlot(booking.scheduled_slot);

  if (!slot) {
    return 'The booking time slot is invalid.';
  }

  const { date, minutes } = getCurrentIstDateAndMinutes();
  const scheduledDate = String(booking.scheduled_date).slice(0, 10);

  if (scheduledDate < date) {
    return 'This booking date has already passed.';
  }

  const duration =
    Math.max(1, Number(booking.duration_mins) || 60) *
    Math.max(1, Number(booking.quantity) || 1);

  const effectiveStart =
    scheduledDate === date
      ? Math.max(slot.start, slot.end, minutes)
      : Math.max(slot.start, slot.end);

  if (scheduledDate === date && slot.end <= minutes) {
    return 'The booking time slot has already ended.';
  }

  if (effectiveStart + duration > 21 * 60) {
    return 'The booking cannot be completed before the 9:00 PM work cutoff.';
  }

  return null;
}

/* ---------------------------------------------------------
   Find eligible replacement partners
   --------------------------------------------------------- */

const AVAILABLE_REASSIGNMENT_PARTNERS_SQL = `
  WITH booking_data AS (
    SELECT
      b.id,
      b.service_id,
      b.zone_id,
      b.partner_id,
      b.scheduled_date,
      b.scheduled_slot,
      b.quantity,
      b.customer_location,
      s.category,

      COALESCE(s.duration_mins, 60)::int AS duration_mins,

      (
        EXTRACT(
          EPOCH FROM
          split_part(TRIM(b.scheduled_slot), ' - ', 1)::time
        ) / 60
      )::int AS cand_start,

      (
        EXTRACT(
          EPOCH FROM
          split_part(TRIM(b.scheduled_slot), ' - ', 2)::time
        ) / 60
      )::int
      +
      (
        COALESCE(s.duration_mins, 60) *
        GREATEST(COALESCE(b.quantity, 1), 1)
      )
      + 30 AS cand_end

    FROM bookings b
    JOIN services s ON s.id = b.service_id
    WHERE b.id = $1
  )

  SELECT
    pp.id AS partner_id,
    u.full_name AS partner_name,
    u.phone AS partner_phone,
    pp.average_rating,

    pp.current_location IS NOT NULL AS has_live_location,

    CASE
      WHEN pp.current_location IS NOT NULL
       AND b.customer_location IS NOT NULL
      THEN ROUND(
        ST_Distance(
          pp.current_location,
          b.customer_location::geography
        )::numeric,
        0
      )
      ELSE NULL
    END AS distance_meters

  FROM booking_data b

  JOIN partner_profiles pp
    ON pp.id <> COALESCE(b.partner_id, -1)

  JOIN users u
    ON u.id = pp.user_id
   AND u.is_active = TRUE

  JOIN partner_zones pz
    ON pz.partner_id = pp.id
   AND pz.zone_id = b.zone_id

  JOIN partner_skills ps
    ON ps.partner_id = pp.id
   AND LOWER(TRIM(ps.category)) = LOWER(TRIM(b.category))

  WHERE pp.kyc_status = 'VERIFIED'
    AND pp.is_online = TRUE
    AND EXISTS (
  SELECT 1
  FROM partner_service_preferences psp
  WHERE psp.partner_id = pp.id
    AND psp.service_id = b.service_id
    AND psp.is_enabled = TRUE
)

    AND NOT EXISTS (
      SELECT 1
      FROM bookings busy_booking

      JOIN services busy_service
        ON busy_service.id = busy_booking.service_id

      CROSS JOIN LATERAL (
        SELECT
          (
            EXTRACT(
              EPOCH FROM
              split_part(
                TRIM(busy_booking.scheduled_slot),
                ' - ',
                1
              )::time
            ) / 60
          )::int AS busy_start,

          (
            EXTRACT(
              EPOCH FROM
              split_part(
                TRIM(busy_booking.scheduled_slot),
                ' - ',
                2
              )::time
            ) / 60
          )::int
          +
          (
            COALESCE(busy_service.duration_mins, 60) *
            GREATEST(COALESCE(busy_booking.quantity, 1), 1)
          )
          + 30 AS busy_end
      ) busy

      WHERE busy_booking.partner_id = pp.id
        AND busy_booking.scheduled_date = b.scheduled_date
        AND busy_booking.id <> b.id

        AND busy_booking.status IN (
          'ASSIGNED',
          'EN_ROUTE',
          'IN_PROGRESS'
        )

        AND b.cand_start < busy.busy_end
        AND b.cand_end > busy.busy_start
    )

  ORDER BY
    CASE
      WHEN pp.current_location IS NOT NULL
       AND b.customer_location IS NOT NULL
      THEN ST_Distance(
        pp.current_location,
        b.customer_location::geography
      )
      ELSE 999999999
    END ASC,

    pp.average_rating DESC NULLS LAST,
    pp.id ASC;
`;

/* ---------------------------------------------------------
   GET AVAILABLE REPLACEMENT PARTNERS

   GET /api/admin/bookings/:bookingId/available-partners
   --------------------------------------------------------- */

export async function getAvailableReassignmentPartners(req, res, next) {
  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({
        error: 'Valid booking ID is required.',
      });
    }

    const bookingResult = await query(
      `
      SELECT
        b.id,
        b.status,
        b.scheduled_date,
        b.scheduled_slot,
        b.quantity,
        COALESCE(s.duration_mins, 60) AS duration_mins

      FROM bookings b
      JOIN services s ON s.id = b.service_id

      WHERE b.id = $1;
      `,
      [bookingId]
    );

    if (!bookingResult.rows.length) {
      return res.status(404).json({
        error: 'Booking not found.',
      });
    }

    const booking = bookingResult.rows[0];

    if (booking.status !== 'ASSIGNED') {
      return res.status(409).json({
        error:
          'Only bookings in ASSIGNED status can be reassigned. A job that has started cannot be reassigned.',
      });
    }

    const windowError = validateReassignmentWindow(booking);

    if (windowError) {
      return res.status(409).json({
        error: windowError,
      });
    }

    const { rows } = await query(
      AVAILABLE_REASSIGNMENT_PARTNERS_SQL,
      [bookingId]
    );

    return res.status(200).json({
      success: true,
      partners: rows,
    });

  } catch (err) {
    next(err);
  }
}

/* ---------------------------------------------------------
   REASSIGN BOOKING TO ANOTHER PARTNER

   POST /api/admin/bookings/:bookingId/reassign

   Body:
   {
     "partner_id": 12,
     "reason": "Original partner failed to respond"
   }
   --------------------------------------------------------- */

export async function reassignAdminBooking(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);
    const partnerId = Number.parseInt(req.body.partner_id, 10);
    const reason = String(req.body.reason || '').trim();

    if (
      !Number.isInteger(bookingId) ||
      bookingId <= 0 ||
      !Number.isInteger(partnerId) ||
      partnerId <= 0
    ) {
      return res.status(400).json({
        error:
          'Valid booking ID and replacement partner ID are required.',
      });
    }

    if (!reason) {
      return res.status(400).json({
        error: 'Please provide a reason for reassignment.',
      });
    }

    await client.query('BEGIN');
    transactionStarted = true;

    // 1. Lock the booking.
    const bookingResult = await client.query(
      `
      SELECT
        b.id,
        b.booking_code,
        b.partner_id,
        b.status,
        b.zone_id,
        b.scheduled_date,
        b.scheduled_slot,
        b.quantity,
        COALESCE(s.duration_mins, 60) AS duration_mins

      FROM bookings b
      JOIN services s ON s.id = b.service_id

      WHERE b.id = $1

      FOR UPDATE OF b;
      `,
      [bookingId]
    );

    if (!bookingResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(404).json({
        error: 'Booking not found.',
      });
    }

    const booking = bookingResult.rows[0];

    // 2. Only assigned bookings can be reassigned.
    if (booking.status !== 'ASSIGNED') {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error: 'Only ASSIGNED bookings can be reassigned.',
      });
    }

    // 3. Do not allow the same partner to be selected.
    if (Number(booking.partner_id) === partnerId) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(400).json({
        error: 'Select a different partner.',
      });
    }

    // 4. Check the scheduled date and time.
    const windowError = validateReassignmentWindow(booking);

    if (windowError) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error: windowError,
      });
    }

    // 5. Lock and validate the replacement partner.
    const partnerResult = await client.query(
      `
      SELECT
        pp.id,
        u.full_name AS partner_name

      FROM partner_profiles pp
      JOIN users u ON u.id = pp.user_id

      WHERE pp.id = $1
        AND u.is_active = TRUE
        AND pp.kyc_status = 'VERIFIED'
        AND pp.is_online = TRUE

      FOR UPDATE OF pp;
      `,
      [partnerId]
    );

    if (!partnerResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error:
          'The selected partner is no longer verified, active, or online.',
      });
    }

    // 6. Recheck availability inside the transaction.
    const eligibleResult = await client.query(
      AVAILABLE_REASSIGNMENT_PARTNERS_SQL,
      [bookingId]
    );

    const eligible = eligibleResult.rows.find(
      (row) => Number(row.partner_id) === partnerId
    );

    if (!eligible) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error:
          'This partner is no longer available for the selected booking time.',
      });
    }

    // 7. Update the booking without changing its status or payment.
    const updateResult = await client.query(
      `
      UPDATE bookings
      SET partner_id = $1

      WHERE id = $2
        AND status = 'ASSIGNED'

      RETURNING
        id,
        booking_code,
        partner_id,
        status;
      `,
      [partnerId, bookingId]
    );

    if (!updateResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error:
          'Booking changed while reassignment was being processed. Refresh and try again.',
      });
    }

    // 8. Record the reassignment for audit purposes.
    await client.query(
      `
      INSERT INTO booking_reassignment_history
        (
          booking_id,
          previous_partner_id,
          new_partner_id,
          reason
        )

      VALUES ($1, $2, $3, $4);
      `,
      [
        bookingId,
        booking.partner_id,
        partnerId,
        reason,
      ]
    );

    // 9. Commit.
    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: 'Booking reassigned successfully.',
      booking: updateResult.rows[0],
      previous_partner_id: booking.partner_id,
      new_partner: partnerResult.rows[0],
      reason,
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

export async function processPayoutAdmin(req, res, next) {
  const client = await getClient();
  let inTransaction = false;

  try {
    const payoutId = Number.parseInt(req.params.payoutId, 10);
    const nextStatus = String(req.body?.status || '').trim().toUpperCase();

    if (Number.isNaN(payoutId) || payoutId <= 0) {
      return res.status(400).json({ error: 'Valid payoutId is required.' });
    }

    if (!['APPROVED', 'PAID', 'REJECTED'].includes(nextStatus)) {
      return res.status(400).json({ error: 'status must be APPROVED, PAID, or REJECTED.' });
    }

    await client.query('BEGIN');
    inTransaction = true;

    const payoutRes = await client.query(
      `SELECT id, partner_id, amount, status FROM payout_requests WHERE id = $1 FOR UPDATE;`,
      [payoutId]
    );

    if (payoutRes.rows.length === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Payout request not found.' });
    }

    const payout = payoutRes.rows[0];
    if (['PAID', 'REJECTED'].includes(payout.status)) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(409).json({ error: `Payout is already ${payout.status}.` });
    }

    // Refund wallet atomically if rejected (since requestPayout deducted on creation)
    if (nextStatus === 'REJECTED') {
      const partnerRes = await client.query(
        `SELECT wallet_balance FROM partner_profiles WHERE id = $1 FOR UPDATE;`,
        [payout.partner_id]
      );
      const refundedBalance = Number(
        (Number(partnerRes.rows[0].wallet_balance) + Number(payout.amount)).toFixed(2)
      );

      await client.query(
        `UPDATE partner_profiles SET wallet_balance = $1 WHERE id = $2;`,
        [refundedBalance, payout.partner_id]
      );

      await client.query(
        `
        INSERT INTO partner_ledger (partner_id, entry_type, amount, balance_after, remarks)
        VALUES ($1, 'PAYOUT_REFUND', $2, $3, $4);
        `,
        [
          payout.partner_id,
          Number(payout.amount),
          refundedBalance,
          `Refund for rejected payout request #${payoutId}`,
        ]
      );
    }

    const updatedRes = await client.query(
      `
      UPDATE payout_requests
      SET
        status = $1,
        processed_at = CASE WHEN $1 IN ('PAID', 'REJECTED') THEN CURRENT_TIMESTAMP ELSE processed_at END
      WHERE id = $2
      RETURNING id, partner_id, amount, payout_method, account_reference, status, created_at, processed_at;
      `,
      [nextStatus, payoutId]
    );

    await client.query('COMMIT');
    inTransaction = false;

    return res.status(200).json({
      message: `Payout marked as ${nextStatus}.`,
      payout: updatedRes.rows[0],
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

/* =========================================================
   ADMIN BOOKING CANCELLATION
   Allows Super Admin and Zonal Admin to cancel active bookings.
   COD: No refund or cash adjustment is required.
   ========================================================= */

export async function cancelAdminBooking(req, res, next) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    const bookingId = Number.parseInt(req.params.bookingId, 10);
    const reason = String(req.body?.reason || '').trim();

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({
        error: 'Valid booking ID is required.',
      });
    }

    if (reason.length < 5) {
      return res.status(400).json({
        error: 'Please provide a cancellation reason (at least 5 characters).',
      });
    }

    if (reason.length > 1000) {
      return res.status(400).json({
        error: 'Cancellation reason cannot exceed 1000 characters.',
      });
    }



    await client.query('BEGIN');
    transactionStarted = true;

    // Lock the booking to prevent simultaneous completion/cancellation.
    const bookingResult = await client.query(
      `
      SELECT
        id,
        booking_code,
        status,
        partner_id,
        zone_id
      FROM bookings
      WHERE id = $1
      FOR UPDATE;
      `,
      [bookingId]
    );

    if (!bookingResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(404).json({
        error: 'Booking not found.',
      });
    }

    const booking = bookingResult.rows[0];



    const cancellableStatuses = [
      'PENDING_ASSIGNMENT',
      'ASSIGNED',
      'EN_ROUTE',
      'IN_PROGRESS',
    ];

    if (!cancellableStatuses.includes(booking.status)) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error:
          booking.status === 'COMPLETED'
            ? 'Completed bookings cannot be cancelled.'
            : booking.status === 'CANCELLED'
              ? 'This booking has already been cancelled.'
              : `Booking cannot be cancelled from status ${booking.status}.`,
      });
    }

    const adminUserId = req.user?.id ?? null;

    // Change only the booking status.
    // Keep partner_id for historical reference.
    const updateResult = await client.query(
      `
      UPDATE bookings
      SET status = 'CANCELLED'
      WHERE id = $1
        AND status = $2
      RETURNING
        id,
        booking_code,
        status,
        partner_id;
      `,
      [bookingId, booking.status]
    );

    if (!updateResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;

      return res.status(409).json({
        error: 'Booking status changed. Refresh and try again.',
      });
    }

    // Record a permanent cancellation audit entry.
    await client.query(
      `
      INSERT INTO admin_booking_cancellation_history (
        booking_id,
        previous_status,
        reason,
        cancelled_by_user_id
      )
      VALUES ($1, $2, $3, $4);
      `,
      [
        bookingId,
        booking.status,
        reason,
        adminUserId,
      ]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully.',
      booking: updateResult.rows[0],
      previous_status: booking.status,
      reason,
      cancelled_by_user_id: adminUserId,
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
