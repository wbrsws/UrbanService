import { query } from '../config/db.js';

export function requireAdminOrZonal(req, res, next) {
  if (!req.user || !['ADMIN', 'ZONAL_ADMIN'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin or Zonal Admin access required' });
  }
  next();
}

export function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Super Admin access required' });
  }
  next();
}

export async function attachZoneScope(req, res, next) {
  try {
    if (req.user.role === 'ADMIN') {
      req.zoneScope = { isGlobal: true, zoneIds: null };
      return next();
    }

    const { rows } = await query(
      `SELECT zone_id FROM zonal_admin_zones WHERE user_id = $1 ORDER BY zone_id ASC;`,
      [req.user.id]
    );
    req.zoneScope = {
      isGlobal: false,
      zoneIds: rows.map((r) => r.zone_id),
    };
    next();
  } catch (err) {
    next(err);
  }
}