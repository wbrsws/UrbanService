
import { query } from '../config/db.js';

export async function fetchAdminServiceConfiguration(serviceId) {
  const result = await query(
    `
    SELECT
      s.id,
      s.zone_id,
      s.category,
      s.title,
      s.description,
      s.base_price,
      s.duration_mins,
      s.is_active,
      s.is_sec_9_5,
      s.sac_code,
      s.service_gst_rate,

      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', g.id,
            'group_name', g.group_name,
            'description', g.description,
            'selection_type', g.selection_type,
            'pricing_mode', g.pricing_mode,
            'is_required', g.is_required,
            'min_selections', g.min_selections,
            'max_selections', g.max_selections,
            'display_order', g.display_order,
            'is_active', g.is_active,
            'options', COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'id', o.id,
                  'option_name', o.option_name,
                  'description', o.description,
                  'price_value', o.price_value,
                  'duration_adjustment_mins',
                    o.duration_adjustment_mins,
                  'image_url', o.image_url,
                  'display_order', o.display_order,
                  'is_active', o.is_active
                )
                ORDER BY o.display_order, o.id
              )
              FROM service_options o
              WHERE o.group_id = g.id
            ), '[]'::jsonb)
          )
          ORDER BY g.display_order, g.id
        )
        FROM service_option_groups g
        WHERE g.service_id = s.id
      ), '[]'::jsonb) AS option_groups,

      COALESCE((
        SELECT jsonb_agg(to_jsonb(a) ORDER BY a.display_order, a.id)
        FROM service_addons a
        WHERE a.service_id = s.id
      ), '[]'::jsonb) AS addons,

      COALESCE((
        SELECT jsonb_agg(to_jsonb(i) ORDER BY i.display_order, i.id)
        FROM service_information i
        WHERE i.service_id = s.id
      ), '[]'::jsonb) AS information,

      COALESCE((
        SELECT jsonb_agg(to_jsonb(f) ORDER BY f.display_order, f.id)
        FROM service_faqs f
        WHERE f.service_id = s.id
      ), '[]'::jsonb) AS faqs,

      COALESCE((
        SELECT jsonb_agg(to_jsonb(m) ORDER BY m.display_order, m.id)
        FROM service_media m
        WHERE m.service_id = s.id
      ), '[]'::jsonb) AS gallery,

      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'related_service_id', r.related_service_id,
            'display_order', r.display_order,
            'is_active', r.is_active,
            'title', rs.title,
            'category', rs.category,
            'description', rs.description,
            'base_price', rs.base_price,
            'duration_mins', rs.duration_mins,
            'related_service_is_active', rs.is_active
          )
          ORDER BY r.display_order, r.id
        )
        FROM service_related r
        LEFT JOIN services rs
          ON rs.id = r.related_service_id
        WHERE r.service_id = s.id
      ), '[]'::jsonb) AS related_services

    FROM services s
    WHERE s.id = $1
    LIMIT 1;
    `,
    [serviceId]
  );

  return result.rows[0] || null;
}
