
import { query } from '../config/db.js';

/**
 * Fetch complete service information.
 *
 * GET /api/services/:id/details
 *
 * Returns:
 * - Service master information
 * - Option groups and selectable options
 * - Add-ons
 * - Inclusions and exclusions
 * - Responsibilities and guarantees
 * - FAQs
 * - Media gallery
 * - Related services
 */

export async function fetchServiceDetails(serviceId) {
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

      -- OPTION GROUPS AND OPTIONS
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

            'options',
            COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'id', o.id,
                  'option_name', o.option_name,
                  'description', o.description,
                  'price_value', o.price_value,
                  'duration_adjustment_mins',
                    o.duration_adjustment_mins,
                  'image_url', o.image_url,
                  'display_order', o.display_order
                )
                ORDER BY o.display_order, o.id
              )
              FROM service_options o
              WHERE o.group_id = g.id
                AND o.is_active = TRUE
            ), '[]'::jsonb)
          )
          ORDER BY g.display_order, g.id
        )
        FROM service_option_groups g
        WHERE g.service_id = s.id
          AND g.is_active = TRUE
      ), '[]'::jsonb) AS option_groups,

      -- ADD-ONS
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', a.id,
            'addon_name', a.addon_name,
            'description', a.description,
            'scope', a.scope,
            'price', a.price,
            'duration_mins', a.duration_mins,
            'pricing_type', a.pricing_type,
            'max_quantity', a.max_quantity
          )
          ORDER BY a.display_order, a.id
        )
        FROM service_addons a
        WHERE a.service_id = s.id
          AND a.is_active = TRUE
      ), '[]'::jsonb) AS addons,

      -- SERVICE INFORMATION
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'section_type', i.section_type,
            'title', i.title,
            'description', i.description,
            'display_order', i.display_order
          )
          ORDER BY i.display_order, i.id
        )
        FROM service_information i
        WHERE i.service_id = s.id
          AND i.is_active = TRUE
      ), '[]'::jsonb) AS information,

      -- FAQs
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', f.id,
            'question', f.question,
            'answer', f.answer,
            'display_order', f.display_order
          )
          ORDER BY f.display_order, f.id
        )
        FROM service_faqs f
        WHERE f.service_id = s.id
          AND f.is_active = TRUE
      ), '[]'::jsonb) AS faqs,

      -- MEDIA GALLERY
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'media_type', m.media_type,
            'media_url', m.media_url,
            'thumbnail_url', m.thumbnail_url,
            'caption', m.caption,
            'display_order', m.display_order
          )
          ORDER BY m.display_order, m.id
        )
        FROM service_media m
        WHERE m.service_id = s.id
          AND m.is_active = TRUE
      ), '[]'::jsonb) AS gallery,

      -- RELATED SERVICES
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', rs.id,
            'title', rs.title,
            'category', rs.category,
            'description', rs.description,
            'base_price', rs.base_price,
            'duration_mins', rs.duration_mins
          )
          ORDER BY r.display_order, rs.id
        )
        FROM service_related r
        JOIN services rs
          ON rs.id = r.related_service_id
        WHERE r.service_id = s.id
          AND r.is_active = TRUE
          AND rs.is_active = TRUE
      ), '[]'::jsonb) AS related_services

    FROM services s

    WHERE s.id = $1
      AND s.is_active = TRUE

    LIMIT 1;
    `,
    [serviceId]
  );

  return result.rows[0] || null;
}
