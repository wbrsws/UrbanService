import bcrypt from 'bcryptjs';
import { query, getClient } from '../config/db.js';

function parsePositiveInt(val) {
  const parsed = Number.parseInt(val, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? null : parsed;
}

function normalizeZoneIds(rawZoneIds) {
  if (!Array.isArray(rawZoneIds)) return [];
  const unique = new Set();
  for (const item of rawZoneIds) {
    const id = parsePositiveInt(item);
    if (id) unique.add(id);
  }
  return Array.from(unique);
}

/**
 * GET /api/admin/zonal-admins
 * Lists all Zonal Admins with their allotted service zones.
 */
export async function listZonalAdmins(req, res, next) {
  try {
    const { rows } = await query(
      `
      SELECT
        u.id,
        u.full_name,
        u.phone,
        u.email,
        u.role,
        u.is_active,
        u.created_at,
        COALESCE(
          ARRAY_AGG(DISTINCT zaz.zone_id) FILTER (WHERE zaz.zone_id IS NOT NULL),
          '{}'
        ) AS zone_ids,
        COALESCE(
          JSON_AGG(
            DISTINCT JSONB_BUILD_OBJECT(
              'id', sz.id,
              'zone_name', sz.zone_name,
              'city', sz.city
            )
          ) FILTER (WHERE sz.id IS NOT NULL),
          '[]'
        ) AS assigned_zones
      FROM users u
      LEFT JOIN zonal_admin_zones zaz ON zaz.user_id = u.id
      LEFT JOIN service_zones sz ON sz.id = zaz.zone_id
      WHERE u.role = 'ZONAL_ADMIN'
      GROUP BY u.id
      ORDER BY u.created_at DESC, u.id DESC;
      `
    );

    return res.status(200).json({ zonalAdmins: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/admin/zonal-admins
 * Body: { full_name, phone, email?, password, zone_ids: number[] }
 * Creates a ZONAL_ADMIN user and allots initial zones atomically.
 */
export async function createZonalAdmin(req, res, next) {
  const fullName = String(req.body?.full_name || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const rawEmail = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
  const password = String(req.body?.password || '');
  const zoneIds = normalizeZoneIds(req.body?.zone_ids);

  if (!fullName || !phone || password.length < 6) {
    return res.status(400).json({
      error: 'full_name, phone, and a password of at least 6 characters are required.',
    });
  }

  if (zoneIds.length === 0) {
    return res.status(400).json({
      error: 'Select at least one valid zone to allot to the Zonal Admin.',
    });
  }

  const client = await getClient();
  let inTransaction = false;

  try {
    await client.query('BEGIN');
    inTransaction = true;

    const validZonesRes = await client.query(
      `SELECT id, zone_name, city FROM service_zones WHERE id = ANY($1::int[]);`,
      [zoneIds]
    );

    if (validZonesRes.rows.length !== zoneIds.length) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ error: 'One or more selected zones do not exist.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const userRes = await client.query(
      `
      INSERT INTO users (full_name, phone, email, password_hash, role, is_active)
      VALUES ($1, $2, $3, $4, 'ZONAL_ADMIN', TRUE)
      RETURNING id, full_name, phone, email, role, is_active, created_at;
      `,
      [fullName, phone, rawEmail || null, passwordHash]
    );

    const createdUser = userRes.rows[0];
    const assignedBy = parsePositiveInt(req.user?.id);

    for (const zoneId of zoneIds) {
      await client.query(
        `
        INSERT INTO zonal_admin_zones (user_id, zone_id, assigned_by)
        VALUES ($1, $2, $3);
        `,
        [createdUser.id, zoneId, assignedBy]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;

    return res.status(201).json({
      message: 'Zonal Admin created and zones allotted.',
      zonalAdmin: {
        ...createdUser,
        zone_ids: zoneIds,
        assigned_zones: validZonesRes.rows,
      },
    });
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK').catch(() => {});
    }
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'A user with this phone number or email already exists.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * PATCH /api/admin/zonal-admins/:userId
 * Body: { full_name?, phone?, email?, is_active?, password?, zone_ids?: number[] }
 * Updates Zonal Admin profile, active status, password, or allotted zones.
 */
export async function updateZonalAdmin(req, res, next) {
  const userId = parsePositiveInt(req.params.userId);
  if (!userId) {
    return res.status(400).json({ error: 'Valid Zonal Admin userId is required.' });
  }

  const body = req.body ?? {};
  const hasFullName = Object.prototype.hasOwnProperty.call(body, 'full_name');
  const hasPhone = Object.prototype.hasOwnProperty.call(body, 'phone');
  const hasEmail = Object.prototype.hasOwnProperty.call(body, 'email');
  const hasIsActive = Object.prototype.hasOwnProperty.call(body, 'is_active');
  const hasPassword =
    Object.prototype.hasOwnProperty.call(body, 'password') &&
    String(body.password || '').trim().length > 0;
  const hasZoneIds = Array.isArray(body.zone_ids);

  const nextFullName = hasFullName ? String(body.full_name || '').trim() : null;
  const nextPhone = hasPhone ? String(body.phone || '').trim() : null;
  const nextEmail = hasEmail
    ? String(body.email || '').trim().toLowerCase() || null
    : null;
  const nextIsActive = hasIsActive ? Boolean(body.is_active) : null;
  const zoneIds = hasZoneIds ? normalizeZoneIds(body.zone_ids) : null;

  if (hasFullName && !nextFullName) {
    return res.status(400).json({ error: 'full_name cannot be empty.' });
  }
  if (hasPhone && !nextPhone) {
    return res.status(400).json({ error: 'phone cannot be empty.' });
  }
  if (hasPassword && String(body.password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (hasZoneIds && zoneIds.length === 0) {
    return res.status(400).json({ error: 'At least one zone must remain allotted.' });
  }

  const client = await getClient();
  let inTransaction = false;

  try {
    await client.query('BEGIN');
    inTransaction = true;

    const existingRes = await client.query(
      `SELECT id, role FROM users WHERE id = $1 FOR UPDATE;`,
      [userId]
    );

    if (existingRes.rows.length === 0 || existingRes.rows[0].role !== 'ZONAL_ADMIN') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Zonal Admin not found.' });
    }

    const passwordHash = hasPassword ? await bcrypt.hash(String(body.password), 10) : null;

    await client.query(
      `
      UPDATE users
      SET
        full_name = COALESCE($1::text, full_name),
        phone = COALESCE($2::text, phone),
        email = CASE WHEN $3::boolean THEN $4::text ELSE email END,
        is_active = COALESCE($5::boolean, is_active),
        password_hash = COALESCE($6::text, password_hash)
      WHERE id = $7::int AND role = 'ZONAL_ADMIN';
      `,
      [nextFullName, nextPhone, hasEmail, nextEmail, nextIsActive, passwordHash, userId]
    );

    if (hasZoneIds) {
      const validZonesRes = await client.query(
        `SELECT id FROM service_zones WHERE id = ANY($1::int[]);`,
        [zoneIds]
      );
      if (validZonesRes.rows.length !== zoneIds.length) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(400).json({ error: 'One or more selected zones do not exist.' });
      }

      await client.query(`DELETE FROM zonal_admin_zones WHERE user_id = $1::int;`, [userId]);

      const assignedBy = parsePositiveInt(req.user?.id);
      for (const zoneId of zoneIds) {
        await client.query(
          `
          INSERT INTO zonal_admin_zones (user_id, zone_id, assigned_by)
          VALUES ($1, $2, $3);
          `,
          [userId, zoneId, assignedBy]
        );
      }
    }

    await client.query('COMMIT');
    inTransaction = false;

    return res.status(200).json({ message: 'Zonal Admin updated.' });
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK').catch(() => {});
    }
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Phone number or email is already in use by another account.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * DELETE /api/admin/zonal-admins/:userId
 * Permanently removes a Zonal Admin (cascades zonal_admin_zones).
 */
export async function deleteZonalAdmin(req, res, next) {
  try {
    const userId = parsePositiveInt(req.params.userId);
    if (!userId) {
      return res.status(400).json({ error: 'Valid Zonal Admin userId is required.' });
    }

    if (userId === parsePositiveInt(req.user?.id)) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    const { rowCount } = await query(
      `DELETE FROM users WHERE id = $1 AND role = 'ZONAL_ADMIN';`,
      [userId]
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: 'Zonal Admin not found.' });
    }

    return res.status(200).json({ message: 'Zonal Admin deleted.' });
  } catch (err) {
    next(err);
  }
}