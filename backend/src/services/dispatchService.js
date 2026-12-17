
import { query } from '../config/db.js';

export const STANDARD_TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:30 AM - 01:30 PM',
  '02:00 PM - 04:00 PM',
  '04:30 PM - 06:30 PM',
];

export const WORK_END_MINUTES = 21 * 60;
export const DEFAULT_BUFFER_MINUTES = 30;

// ---------------------------------------------------------
// IST DATE AND TIME
// ---------------------------------------------------------

function getIstNowParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const map = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    minutesNow: Number(map.hour) * 60 + Number(map.minute),
  };
}

// ---------------------------------------------------------
// TIME SLOT PARSING
// ---------------------------------------------------------

function parseTimeToMinutes(timeStr) {
  const match = String(timeStr || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);

  if (!match) return null;

  let hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  const period = match[3]
    ? match[3].toUpperCase()
    : null;

  if (
    minutes > 59 ||
    hours > 23 ||
    (period && (hours < 1 || hours > 12))
  ) {
    return null;
  }

  if (period === 'AM' && hours === 12) {
    hours = 0;
  } else if (period === 'PM' && hours !== 12) {
    hours += 12;
  }

  return hours * 60 + minutes;
}

export function parseSlotStartMinutes(slotStr) {
  return parseTimeToMinutes(
    String(slotStr || '').split(' - ')[0]
  );
}

export function parseSlotEndMinutes(slotStr) {
  const parts = String(slotStr || '').split(' - ');

  return parts.length < 2
    ? null
    : parseTimeToMinutes(parts[1]);
}

// ---------------------------------------------------------
// CHECK WHETHER A SLOT HAS ALREADY STARTED
// ---------------------------------------------------------

export function isSlotPastForDate(
  scheduledDate,
  scheduledSlot
) {
  const { dateStr: todayIst, minutesNow } = getIstNowParts();

  const normalizedDate = String(scheduledDate || '').trim();

  if (normalizedDate < todayIst) return true;
  if (normalizedDate > todayIst) return false;

  const startMins = parseSlotStartMinutes(scheduledSlot);

  if (startMins === null) return false;

  // A slot cannot be booked after its starting time.
  return startMins <= minutesNow;
}

// ---------------------------------------------------------
// WORKING-HOUR CUTOFF
// ---------------------------------------------------------

export function exceedsWorkCutoff(
  scheduledSlot,
  durationMins = 60,
  quantity = 1,
  scheduledDate = null,
  bufferMinutes = DEFAULT_BUFFER_MINUTES
) {
  const startMins = parseSlotStartMinutes(scheduledSlot);

  if (startMins === null) return true;

  const totalWorkMins =
    Math.max(1, Number(durationMins) || 60) *
    Math.max(1, Number(quantity) || 1);

  const buffer = Math.max(0, Number(bufferMinutes) || 0);

  let effectiveStart = startMins;

  if (scheduledDate) {
    const { dateStr: todayIst, minutesNow } = getIstNowParts();

    if (String(scheduledDate).trim() === todayIst) {
      effectiveStart = Math.max(effectiveStart, minutesNow);
    }
  }

  return (
    effectiveStart + totalWorkMins + buffer >
    WORK_END_MINUTES
  );
}

// ---------------------------------------------------------
// INPUT NORMALIZATION
// ---------------------------------------------------------

function getSafeNumbers(
  durationMins,
  quantity,
  bufferMinutes
) {
  return {
    safeDuration: Math.max(1, Number(durationMins) || 60),
    safeQuantity: Math.max(1, Number(quantity) || 1),
    safeBuffer: Math.max(
      0,
      Number(bufferMinutes ?? DEFAULT_BUFFER_MINUTES)
    ),
  };
}

function validateCandidate({
  zoneId,
  serviceId,
  category,
  scheduledDate,
  scheduledSlot,
}) {
  if (
    !Number.isInteger(Number(zoneId)) ||
    Number(zoneId) <= 0
  ) {
    throw new Error('A valid zoneId is required for dispatch.');
  }
  if (
    !Number.isInteger(Number(serviceId)) ||
    Number(serviceId) <= 0
  ) {
    throw new Error('A valid serviceId is required for dispatch.');
  }

  if (!String(category || '').trim()) {
    throw new Error('A service category is required for dispatch.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(scheduledDate || '').trim())) {
    throw new Error(
      'A valid scheduledDate (YYYY-MM-DD) is required for dispatch.'
    );
  }

  const start = parseSlotStartMinutes(scheduledSlot);
  const end = parseSlotEndMinutes(scheduledSlot);

  if (start === null || end === null || end <= start) {
    throw new Error('A valid scheduledSlot is required for dispatch.');
  }
}

// ---------------------------------------------------------
// COMMON PARTNER SCHEDULE CHECK
// ---------------------------------------------------------

/*
  Booking interval convention:

  09:00 AM - 11:00 AM
  Service duration: 120 minutes
  Buffer: 30 minutes

  Partner occupied:
  09:00 AM - 11:30 AM

  Next slot:
  11:30 AM - 01:30 PM

  These intervals do not overlap.
*/

const SCHEDULE_ELIGIBILITY_SQL = `
  (
    EXISTS (
      SELECT 1
      FROM partner_weekly_availability wa
      WHERE wa.partner_id = pp.id
        AND wa.day_of_week = EXTRACT(DOW FROM $3::date)::int
        AND wa.is_working = TRUE
        AND EXTRACT(EPOCH FROM wa.start_time) / 60 <= c.cand_start
        AND EXTRACT(EPOCH FROM wa.end_time) / 60 >= c.cand_end
    )

    OR EXISTS (
      SELECT 1
      FROM partner_availability_exceptions extra
      WHERE extra.partner_id = pp.id
        AND extra.exception_date = $3::date
        AND extra.exception_type = 'EXTRA'
        AND (
          extra.is_full_day = TRUE
          OR (
            EXTRACT(EPOCH FROM extra.start_time) / 60 <= c.cand_start
            AND EXTRACT(EPOCH FROM extra.end_time) / 60 >= c.cand_end
          )
        )
    )
  )

  AND NOT EXISTS (
    SELECT 1
    FROM partner_availability_exceptions blocked
    WHERE blocked.partner_id = pp.id
      AND blocked.exception_date = $3::date
      AND blocked.exception_type = 'BLOCK'
      AND (
        blocked.is_full_day = TRUE
        OR (
          EXTRACT(EPOCH FROM blocked.start_time) / 60 < c.cand_end
          AND EXTRACT(EPOCH FROM blocked.end_time) / 60 > c.cand_start
        )
      )
  )
`;

// ---------------------------------------------------------
// COMMON BOOKING CONFLICT CHECK
// ---------------------------------------------------------

const BOOKING_CONFLICT_SQL = `
  NOT EXISTS (
    SELECT 1
    FROM bookings b
    JOIN services bs
      ON bs.id = b.service_id

    CROSS JOIN LATERAL (
      SELECT
        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM(b.scheduled_slot),
              ' - ',
              1
            )::time
          ) / 60
        )::int AS busy_start,

        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM(b.scheduled_slot),
              ' - ',
              1
            )::time
          ) / 60
        )::int
          + (
            COALESCE(bs.duration_mins, 60)
            * GREATEST(COALESCE(b.quantity, 1), 1)
          )
          + $7::int AS busy_end
    ) busy

    WHERE b.partner_id = pp.id
      AND b.scheduled_date = $3::date
      AND b.status IN (
        'ASSIGNED',
        'EN_ROUTE',
        'IN_PROGRESS'
      )

      AND c.cand_start < busy.busy_end
      AND c.cand_end > busy.busy_start
  )
`;

// ---------------------------------------------------------
// CANDIDATE INTERVAL
// ---------------------------------------------------------

function candidateCte() {
  return `
    WITH candidate AS (
      SELECT

        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM($4),
              ' - ',
              1
            )::time
          ) / 60
        )::int AS cand_start,

        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM($4),
              ' - ',
              1
            )::time
          ) / 60
        )::int
          + ($5::int * $6::int)
          + $7::int AS cand_end
    )
  `;
}

// ---------------------------------------------------------
// FIND ONE AVAILABLE PARTNER
// ---------------------------------------------------------

export async function findAvailablePartner(
 {
  zoneId,
  serviceId,
  category,
  scheduledDate,
  scheduledSlot,
  durationMins = 60,
  quantity = 1,
  bufferMinutes = DEFAULT_BUFFER_MINUTES,
},

  dbClient = null
) {
  validateCandidate({
    serviceId,
    zoneId,
    category,
    scheduledDate,
    scheduledSlot,
  });

  if (isSlotPastForDate(scheduledDate, scheduledSlot)) {
    return null;
  }

  const {
    safeDuration,
    safeQuantity,
    safeBuffer,
  } = getSafeNumbers(
    durationMins,
    quantity,
    bufferMinutes
  );

  if (
    exceedsWorkCutoff(
      scheduledSlot,
      safeDuration,
      safeQuantity,
      scheduledDate,
      safeBuffer
    )
  ) {
    return null;
  }

  const executor = dbClient
    ? (text, params) => dbClient.query(text, params)
    : query;

  /*
    Fair dispatch policy:

    40% - Fewer jobs assigned during the last 30 days.
    25% - Fewer jobs assigned over the partner's lifetime.
    15% - Primary service zone.
    20% - Customer rating.

    A partner without a rating receives the average rating of the
    rated eligible partners. If nobody has a rating, the neutral
    baseline is 4.0. Therefore, an unrated partner is not treated
    as a zero-rated or poor-performing partner.

    Workload counts include all bookings assigned to the partner,
    including subsequently completed or cancelled bookings. This
    measures assignment opportunity, not just successful completion.
  */

  const sql = `${candidateCte()},

    eligible_partners AS (
      SELECT
        pp.id AS partner_id,
        u.full_name AS partner_name,
        u.phone AS partner_phone,
        pp.commission_rate,
        pp.average_rating,
        pz.is_primary,

        COALESCE(workload.recent_assignments, 0)::int
          AS recent_assignments,

        COALESCE(workload.total_assignments, 0)::int
          AS total_assignments,

        workload.last_assigned_at

      FROM partner_profiles pp

      JOIN users u
        ON u.id = pp.user_id
        AND u.is_active = TRUE

      JOIN partner_zones pz
        ON pz.partner_id = pp.id
        AND pz.zone_id = $1

      JOIN partner_skills ps
        ON ps.partner_id = pp.id
        AND LOWER(TRIM(ps.category)) = LOWER(TRIM($2))

      CROSS JOIN candidate c

      LEFT JOIN LATERAL (
        SELECT
          COUNT(*) FILTER (
            WHERE b.created_at >= NOW() - INTERVAL '30 days'
          ) AS recent_assignments,

          COUNT(*) AS total_assignments,

          MAX(b.created_at) AS last_assigned_at

        FROM bookings b
        WHERE b.partner_id = pp.id
      ) workload ON TRUE

      WHERE pp.kyc_status = 'VERIFIED'
        AND pp.is_online = TRUE
        AND NOT EXISTS (
  SELECT 1
  FROM partner_service_preferences psp
  WHERE psp.partner_id = pp.id
    AND psp.service_id = $8
    AND psp.is_enabled = FALSE
)

        AND ${SCHEDULE_ELIGIBILITY_SQL}
        AND ${BOOKING_CONFLICT_SQL}
    ),

    normalized_partners AS (
      SELECT
        eligible_partners.*,

        COALESCE(
          average_rating,
          AVG(average_rating) OVER (),
          4.0
        ) AS dispatch_rating

      FROM eligible_partners
    ),

    scored_partners AS (
      SELECT
        normalized_partners.*,

        (
          0.40 * (
            1 - PERCENT_RANK() OVER (
              ORDER BY recent_assignments ASC
            )
          )
          +
          0.25 * (
            1 - PERCENT_RANK() OVER (
              ORDER BY total_assignments ASC
            )
          )
          +
          0.15 * CASE
            WHEN is_primary THEN 1.0
            ELSE 0.0
          END
          +
          0.20 * PERCENT_RANK() OVER (
            ORDER BY dispatch_rating ASC
          )
        ) AS dispatch_score

      FROM normalized_partners
    )

    SELECT
      partner_id,
      partner_name,
      partner_phone,
      commission_rate,
      average_rating,
      is_primary,
      recent_assignments,
      total_assignments,
      last_assigned_at,
      ROUND(dispatch_score::numeric, 6) AS dispatch_score

    FROM scored_partners

    ORDER BY
      dispatch_score DESC,
      last_assigned_at ASC NULLS FIRST,
      partner_id ASC

    LIMIT 1;
  `;

const { rows } = await executor(sql, [
  Number(zoneId),
  String(category).trim(),
  scheduledDate,
  scheduledSlot,
  safeDuration,
  safeQuantity,
  safeBuffer,
  Number(serviceId),
]);

  return rows[0] || null;
}


// ---------------------------------------------------------
// GET AVAILABLE SLOTS
// ---------------------------------------------------------

export async function getAvailableSlots(
{
  zoneId,
  serviceId,
  category,
  scheduledDate,
  slots = STANDARD_TIME_SLOTS,
  durationMins = 60,
  quantity = 1,
  bufferMinutes = DEFAULT_BUFFER_MINUTES,
},
  dbClient = null
) {
  if (!Array.isArray(slots) || slots.length === 0) {
    return [];
  }

for (const slot of slots) {
  validateCandidate({
    zoneId,
    serviceId,
    category,
    scheduledDate,
    scheduledSlot: slot,
  });
}

  const {
    safeDuration,
    safeQuantity,
    safeBuffer,
  } = getSafeNumbers(
    durationMins,
    quantity,
    bufferMinutes
  );

  const executor = dbClient
    ? (text, params) => dbClient.query(text, params)
    : query;

  const { rows } = await executor(
    `
    WITH eligible_partners AS (
      SELECT DISTINCT
        pp.id AS partner_id

      FROM partner_profiles pp

      JOIN users u
        ON u.id = pp.user_id
        AND u.is_active = TRUE

      JOIN partner_zones pz
        ON pz.partner_id = pp.id
        AND pz.zone_id = $1

      JOIN partner_skills ps
        ON ps.partner_id = pp.id
        AND LOWER(TRIM(ps.category)) = LOWER(TRIM($2))

      WHERE pp.kyc_status = 'VERIFIED'
        AND pp.is_online = TRUE
        AND NOT EXISTS (
  SELECT 1
  FROM partner_service_preferences psp
  WHERE psp.partner_id = pp.id
    AND psp.service_id = $8
    AND psp.is_enabled = FALSE
)
    ),

    slot_list AS (
      SELECT slot, ordinal
      FROM UNNEST($4::text[])
        WITH ORDINALITY AS input(slot, ordinal)
    ),

    slot_intervals AS (
      SELECT
        sl.slot,
        sl.ordinal,

        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM(sl.slot),
              ' - ',
              1
            )::time
          ) / 60
        )::int AS cand_start,

        (
          EXTRACT(
            EPOCH FROM split_part(
              TRIM(sl.slot),
              ' - ',
              1
            )::time
          ) / 60
        )::int
          + ($5::int * $6::int)
          + $7::int AS cand_end

      FROM slot_list sl
    )

    SELECT
      si.slot,

      COUNT(ep.partner_id) FILTER (
        WHERE

          (
            EXISTS (
              SELECT 1
              FROM partner_weekly_availability wa
              WHERE wa.partner_id = ep.partner_id
                AND wa.day_of_week = EXTRACT(DOW FROM $3::date)::int
                AND wa.is_working = TRUE
                AND EXTRACT(EPOCH FROM wa.start_time) / 60 <= si.cand_start
                AND EXTRACT(EPOCH FROM wa.end_time) / 60 >= si.cand_end
            )

            OR EXISTS (
              SELECT 1
              FROM partner_availability_exceptions extra
              WHERE extra.partner_id = ep.partner_id
                AND extra.exception_date = $3::date
                AND extra.exception_type = 'EXTRA'
                AND (
                  extra.is_full_day = TRUE
                  OR (
                    EXTRACT(EPOCH FROM extra.start_time) / 60 <= si.cand_start
                    AND EXTRACT(EPOCH FROM extra.end_time) / 60 >= si.cand_end
                  )
                )
            )
          )

          AND NOT EXISTS (
            SELECT 1
            FROM partner_availability_exceptions blocked
            WHERE blocked.partner_id = ep.partner_id
              AND blocked.exception_date = $3::date
              AND blocked.exception_type = 'BLOCK'
              AND (
                blocked.is_full_day = TRUE
                OR (
                  EXTRACT(EPOCH FROM blocked.start_time) / 60 < si.cand_end
                  AND EXTRACT(EPOCH FROM blocked.end_time) / 60 > si.cand_start
                )
              )
          )

          AND NOT EXISTS (
            SELECT 1
            FROM bookings b
            JOIN services bs
              ON bs.id = b.service_id

            CROSS JOIN LATERAL (
              SELECT

                (
                  EXTRACT(
                    EPOCH FROM split_part(
                      TRIM(b.scheduled_slot),
                      ' - ',
                      1
                    )::time
                  ) / 60
                )::int AS busy_start,

                (
                  EXTRACT(
                    EPOCH FROM split_part(
                      TRIM(b.scheduled_slot),
                      ' - ',
                      1
                    )::time
                  ) / 60
                )::int
                  + (
                    COALESCE(bs.duration_mins, 60)
                    * GREATEST(COALESCE(b.quantity, 1), 1)
                  )
                  + $7::int AS busy_end

            ) busy

            WHERE b.partner_id = ep.partner_id
              AND b.scheduled_date = $3::date

              AND b.status IN (
                'ASSIGNED',
                'EN_ROUTE',
                'IN_PROGRESS'
              )

              AND si.cand_start < busy.busy_end
              AND si.cand_end > busy.busy_start
          )

      )::int AS available_partners

    FROM slot_intervals si

    LEFT JOIN eligible_partners ep
      ON TRUE

    GROUP BY
      si.slot,
      si.ordinal

    ORDER BY si.ordinal;
    `,
    [
  Number(zoneId),
  String(category).trim(),
  scheduledDate,
  slots,
  safeDuration,
  safeQuantity,
  safeBuffer,
  Number(serviceId),
]
  );

  return rows.map((row) => {
    const isPast = isSlotPastForDate(
      scheduledDate,
      row.slot
    );

    const pastCutoff = exceedsWorkCutoff(
      row.slot,
      safeDuration,
      safeQuantity,
      scheduledDate,
      safeBuffer
    );

    const availableCount =
      isPast || pastCutoff
        ? 0
        : Number(row.available_partners);

    return {
      slot: row.slot,
      available_partners: availableCount,
      is_available:
        !isPast &&
        !pastCutoff &&
        availableCount > 0,
      is_past: isPast,
      exceeds_cutoff: pastCutoff,
    };
  });
}

// ---------------------------------------------------------
// FIND AVAILABLE PARTNERS FOR REASSIGNMENT
// ---------------------------------------------------------

export async function findAvailablePartnersForReassignment(
  {
    zoneId,
    category,
    serviceId,
    scheduledDate,
    scheduledSlot,
    durationMins = 60,
    quantity = 1,
    bufferMinutes = DEFAULT_BUFFER_MINUTES,
    currentPartnerId = null,
  },
  dbClient = null
) {
  validateCandidate({
    zoneId,
    category,
    scheduledDate,
    scheduledSlot,
  });

  if (isSlotPastForDate(scheduledDate, scheduledSlot)) {
    return [];
  }

  const {
    safeDuration,
    safeQuantity,
    safeBuffer,
  } = getSafeNumbers(
    durationMins,
    quantity,
    bufferMinutes
  );

  if (
    exceedsWorkCutoff(
      scheduledSlot,
      safeDuration,
      safeQuantity,
      scheduledDate,
      safeBuffer
    )
  ) {
    return [];
  }

  const executor = dbClient
    ? (text, params) => dbClient.query(text, params)
    : query;

  const sql = `${candidateCte()}

    SELECT
      pp.id AS partner_id,
      u.full_name AS partner_name,
      u.phone AS partner_phone,
      pp.commission_rate,
      pp.average_rating,
      pz.is_primary

    FROM partner_profiles pp

    JOIN users u
      ON u.id = pp.user_id
      AND u.is_active = TRUE

    JOIN partner_zones pz
      ON pz.partner_id = pp.id
      AND pz.zone_id = $1

    JOIN partner_skills ps
      ON ps.partner_id = pp.id
      AND LOWER(TRIM(ps.category)) = LOWER(TRIM($2))

    CROSS JOIN candidate c

    WHERE pp.kyc_status = 'VERIFIED'
      AND pp.is_online = TRUE
      AND NOT EXISTS (
  SELECT 1
  FROM partner_service_preferences psp
  WHERE psp.partner_id = pp.id
    AND psp.service_id = $9
    AND psp.is_enabled = FALSE
)
      AND (
        $8::integer IS NULL
        OR pp.id <> $8::integer
      )

      AND ${SCHEDULE_ELIGIBILITY_SQL}
      AND ${BOOKING_CONFLICT_SQL}

    ORDER BY
      pz.is_primary DESC,
      pp.average_rating DESC NULLS LAST,
      pp.id ASC;
  `;

  const { rows } = await executor(sql, [
  Number(zoneId),
  String(category).trim(),
  scheduledDate,
  scheduledSlot,
  safeDuration,
  safeQuantity,
  safeBuffer,
  currentPartnerId === null
    ? null
    : Number(currentPartnerId),
  Number(serviceId),
]);

  return rows;
}
