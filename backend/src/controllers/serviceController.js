import { query } from '../config/db.js';

/**
 * GET /api/services/availability?lat=22.5726&lng=88.4350
 * Checks if coordinates lie inside an active service zone polygon and returns
 * available services + active partner coverage per category.
 */
export async function checkZoneAndServices(req, res, next) {
  try {
    const lat = Number.parseFloat(req.query.lat);
    const lng = Number.parseFloat(req.query.lng);

    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        error: 'Valid numeric lat (-90..90) and lng (-180..180) query parameters are required',
      });
    }

    // 1. Find active geofenced zone containing the point (Longitude, Latitude)
    const zoneResult = await query(
      `
      SELECT
        id,
        zone_name,
        city,
        state,
        ST_AsGeoJSON(boundary)::json AS boundary_geojson
      FROM service_zones
      WHERE is_active = TRUE
        AND ST_Contains(boundary, ST_SetSRID(ST_MakePoint($1, $2), 4326))
      LIMIT 1;
      `,
      [lng, lat]
    );

    if (zoneResult.rows.length === 0) {
      return res.status(200).json({
        serviceable: false,
        zone: null,
        services: [],
        message: 'We do not currently serve your selected location.',
      });
    }

    const zone = zoneResult.rows[0];

    // 2. Fetch active services in this zone along with available verified partner count by category
    const servicesResult = await query(
      `
      SELECT
        s.id,
        s.zone_id,
        s.category,
        s.title,
        s.description,
        s.base_price,
        s.duration_mins,
        COUNT(DISTINCT pp.id) FILTER (
          WHERE pp.id IS NOT NULL AND pp.kyc_status = 'VERIFIED'
        )::int AS verified_partners_in_zone
      FROM services s
      LEFT JOIN partner_skills ps
        ON LOWER(ps.category) = LOWER(s.category)
      LEFT JOIN partner_zones pz
        ON pz.partner_id = ps.partner_id AND pz.zone_id = s.zone_id
      LEFT JOIN partner_profiles pp
        ON pp.id = pz.partner_id
      WHERE s.zone_id = $1
        AND s.is_active = TRUE
      GROUP BY s.id
      ORDER BY s.category ASC, s.title ASC;
      `,
      [zone.id]
    );

    return res.status(200).json({
      serviceable: true,
      zone: {
        id: zone.id,
        zone_name: zone.zone_name,
        city: zone.city,
        state: zone.state,
        boundary_geojson: zone.boundary_geojson,
      },
      services: servicesResult.rows,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/services/zones
 * Lists all active zones (useful for map previews or fallback zone selection)
 */
export async function listActiveZones(req, res, next) {
  try {
    const { rows } = await query(
      `
      SELECT
        id,
        zone_name,
        city,
        state,
        is_active,
        ST_AsGeoJSON(boundary)::json AS boundary_geojson
      FROM service_zones
      WHERE is_active = TRUE
      ORDER BY city ASC, zone_name ASC;
      `
    );
    res.status(200).json({ zones: rows });
  } catch (err) {
    next(err);
  }
}