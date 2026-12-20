
import { query } from '../config/db.js';


import {
  fetchAdminServiceConfiguration
} from '../services/serviceConfigurationAdminService.js';

const validId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const validPrice = (value) =>
  Number.isFinite(Number(value)) && Number(value) >= 0;

const validPositiveInt = (value) =>
  Number.isInteger(Number(value)) && Number(value) > 0;

const INFORMATION_TYPES = [
  'INCLUSION',
  'EXCLUSION',
  'PROVIDER_RESPONSIBILITY',
  'CUSTOMER_RESPONSIBILITY',
  'GUARANTEE',
  'WARRANTY',
  'CANCELLATION_POLICY',
  'PREPARATION',
];

async function serviceExists(serviceId) {
  const result = await query(
    'SELECT id FROM services WHERE id = $1',
    [serviceId]
  );
  return result.rowCount > 0;
}

async function activeServiceExists(serviceId) {
  const result = await query(
    'SELECT id FROM services WHERE id = $1 AND is_active = TRUE',
    [serviceId]
  );
  return result.rowCount > 0;
}

// =====================================================
// ADD-ONS
// =====================================================

export async function createAddon(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId || !(await serviceExists(serviceId))) {
      return res.status(404).json({ message: 'Active service not found.' });
    }

    const {
      addon_name,
      description = null,
      scope = null,
      price,
      duration_mins = null,
      pricing_type = 'FIXED',
      max_quantity = 1,
      display_order = 0,
    } = req.body;

    if (
      !addon_name?.trim() ||
      !validPrice(price) ||
      !['FIXED', 'PER_UNIT'].includes(pricing_type) ||
      !validPositiveInt(max_quantity) ||
      (duration_mins !== null && !validPositiveInt(duration_mins))
    ) {
      return res.status(400).json({
        message: 'Invalid add-on configuration.',
      });
    }

    const result = await query(
      `
      INSERT INTO service_addons (
        service_id, addon_name, description, scope,
        price, duration_mins, pricing_type,
        max_quantity, display_order
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *;
      `,
      [
        serviceId,
        addon_name.trim(),
        description,
        scope,
        Number(price),
        duration_mins,
        pricing_type,
        Number(max_quantity),
        Number(display_order) || 0,
      ]
    );

    return res.status(201).json({
      success: true,
      addon: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAddon(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const addonId = validId(req.params.addonId);

    if (!serviceId || !addonId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const {
      addon_name,
      description = null,
      scope = null,
      price,
      duration_mins = null,
      pricing_type = 'FIXED',
      max_quantity = 1,
      display_order = 0,
      is_active = true,
    } = req.body;

    if (
      !addon_name?.trim() ||
      !validPrice(price) ||
      !['FIXED', 'PER_UNIT'].includes(pricing_type) ||
      !validPositiveInt(max_quantity) ||
      (duration_mins !== null && !validPositiveInt(duration_mins))
    ) {
      return res.status(400).json({
        message: 'Invalid add-on configuration.',
      });
    }

    const result = await query(
      `
      UPDATE service_addons
      SET addon_name = $1,
          description = $2,
          scope = $3,
          price = $4,
          duration_mins = $5,
          pricing_type = $6,
          max_quantity = $7,
          display_order = $8,
          is_active = $9
      WHERE id = $10 AND service_id = $11
      RETURNING *;
      `,
      [
        addon_name.trim(), description, scope,
        Number(price), duration_mins, pricing_type,
        Number(max_quantity), Number(display_order) || 0,
        Boolean(is_active), addonId, serviceId,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Add-on not found.' });
    }

    return res.json({ success: true, addon: result.rows[0] });
  } catch (error) {
    next(error);
  }
}




// =====================================================
// SERVICE INFORMATION
// =====================================================

export async function createServiceInformation(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId || !(await serviceExists(serviceId))) {
      return res.status(404).json({ message: 'Active service not found.' });
    }

    const {
      section_type,
      title,
      description,
      display_order = 0,
    } = req.body;

    if (
      !INFORMATION_TYPES.includes(section_type) ||
      !title?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({
        message: 'Valid section type, title and description are required.',
      });
    }

    const result = await query(
      `
      INSERT INTO service_information (
        service_id, section_type, title,
        description, display_order
      )
      VALUES ($1,$2,$3,$4,$5)
      RETURNING *;
      `,
      [
        serviceId,
        section_type,
        title.trim(),
        description.trim(),
        Number(display_order) || 0,
      ]
    );

    return res.status(201).json({
      success: true,
      information: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceInformation(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const infoId = validId(req.params.infoId);

    if (!serviceId || !infoId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const {
      section_type,
      title,
      description,
      display_order = 0,
      is_active = true,
    } = req.body;

    if (
      !INFORMATION_TYPES.includes(section_type) ||
      !title?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({
        message: 'Invalid service information.',
      });
    }

    const result = await query(
      `
      UPDATE service_information
      SET section_type = $1,
          title = $2,
          description = $3,
          display_order = $4,
          is_active = $5
      WHERE id = $6 AND service_id = $7
      RETURNING *;
      `,
      [
        section_type, title.trim(), description.trim(),
        Number(display_order) || 0,
        Boolean(is_active), infoId, serviceId,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Service information not found.',
      });
    }

    return res.json({
      success: true,
      information: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}




// =====================================================
// FAQ
// =====================================================

export async function createServiceFaq(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId || !(await serviceExists(serviceId))) {
      return res.status(404).json({ message: 'Active service not found.' });
    }

    const {
      question,
      answer,
      display_order = 0,
    } = req.body;

    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({
        message: 'Question and answer are required.',
      });
    }

    const result = await query(
      `
      INSERT INTO service_faqs (
        service_id, question, answer, display_order
      )
      VALUES ($1,$2,$3,$4)
      RETURNING *;
      `,
      [
        serviceId,
        question.trim(),
        answer.trim(),
        Number(display_order) || 0,
      ]
    );

    return res.status(201).json({
      success: true,
      faq: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceFaq(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const faqId = validId(req.params.faqId);

    if (!serviceId || !faqId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const {
      question,
      answer,
      display_order = 0,
      is_active = true,
    } = req.body;

    if (!question?.trim() || !answer?.trim()) {
      return res.status(400).json({
        message: 'Question and answer are required.',
      });
    }

    const result = await query(
      `
      UPDATE service_faqs
      SET question = $1,
          answer = $2,
          display_order = $3,
          is_active = $4
      WHERE id = $5 AND service_id = $6
      RETURNING *;
      `,
      [
        question.trim(),
        answer.trim(),
        Number(display_order) || 0,
        Boolean(is_active),
        faqId,
        serviceId,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'FAQ not found.' });
    }

    return res.json({ success: true, faq: result.rows[0] });
  } catch (error) {
    next(error);
  }
}




// =====================================================
// MEDIA GALLERY
// =====================================================

export async function createServiceMedia(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId || !(await serviceExists(serviceId))) {
      return res.status(404).json({ message: 'Active service not found.' });
    }

    const {
      media_type,
      media_url,
      thumbnail_url = null,
      caption = null,
      display_order = 0,
    } = req.body;

    if (
      !['IMAGE', 'VIDEO'].includes(media_type) ||
      !media_url?.trim()
    ) {
      return res.status(400).json({
        message: 'Valid media type and media URL are required.',
      });
    }

    const result = await query(
      `
      INSERT INTO service_media (
        service_id, media_type, media_url,
        thumbnail_url, caption, display_order
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      RETURNING *;
      `,
      [
        serviceId,
        media_type,
        media_url.trim(),
        thumbnail_url,
        caption,
        Number(display_order) || 0,
      ]
    );

    return res.status(201).json({
      success: true,
      media: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceMedia(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const mediaId = validId(req.params.mediaId);

    if (!serviceId || !mediaId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const {
      media_type,
      media_url,
      thumbnail_url = null,
      caption = null,
      display_order = 0,
      is_active = true,
    } = req.body;

    if (
      !['IMAGE', 'VIDEO'].includes(media_type) ||
      !media_url?.trim()
    ) {
      return res.status(400).json({
        message: 'Valid media type and media URL are required.',
      });
    }

    const result = await query(
      `
      UPDATE service_media
      SET media_type = $1,
          media_url = $2,
          thumbnail_url = $3,
          caption = $4,
          display_order = $5,
          is_active = $6
      WHERE id = $7 AND service_id = $8
      RETURNING *;
      `,
      [
        media_type,
        media_url.trim(),
        thumbnail_url,
        caption,
        Number(display_order) || 0,
        Boolean(is_active),
        mediaId,
        serviceId,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Media not found.' });
    }

    return res.json({ success: true, media: result.rows[0] });
  } catch (error) {
    next(error);
  }
}




// =====================================================
// RELATED SERVICES
// =====================================================

export async function createRelatedService(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const relatedServiceId = validId(req.body.related_service_id);

    if (!serviceId || !relatedServiceId) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    if (serviceId === relatedServiceId) {
      return res.status(400).json({
        message: 'A service cannot be related to itself.',
      });
    }

    const sourceExists = await serviceExists(serviceId);
    const targetExists = await activeServiceExists(relatedServiceId);

    if (!sourceExists || !targetExists) {
      return res.status(404).json({
        message: 'One or both services are unavailable.',
      });
    }

    const result = await query(
      `
      INSERT INTO service_related (
        service_id, related_service_id, display_order
      )
      VALUES ($1,$2,$3)
      ON CONFLICT (service_id, related_service_id)
      DO UPDATE SET
        is_active = TRUE,
        display_order = EXCLUDED.display_order
      RETURNING *;
      `,
      [
        serviceId,
        relatedServiceId,
        Number(req.body.display_order) || 0,
      ]
    );

    return res.status(201).json({
      success: true,
      related: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
}



//==========================================
export async function getAdminServiceConfiguration(req, res, next) {
  try {
    const serviceId = Number(req.params.id);

    if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.'
      });
    }

    const configuration =
      await fetchAdminServiceConfiguration(serviceId);

    if (!configuration) {
      return res.status(404).json({
        success: false,
        message: 'Service not found.'
      });
    }

    return res.status(200).json({
      success: true,
      ...configuration
    });

  } catch (error) {
    next(error);
  }
}

// =====================================================
// AVAILABLE SERVICES FOR RELATED-SERVICE DROPDOWN
// =====================================================

export async function getRelatedServiceOptions(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.',
      });
    }

    // Admin may configure an inactive source service too.
    const source = await query(
      `SELECT id, zone_id FROM services WHERE id = $1`,
      [serviceId]
    );

    if (!source.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Service not found.',
      });
    }

    // Offer active services in the same zone, excluding the current
    // service and relationships that are already active.
    const result = await query(
      `
        SELECT
          s.id,
          s.title,
          s.category,
          s.zone_id,
          s.base_price,
          s.duration_mins
        FROM services s
        WHERE s.is_active = TRUE
          AND s.id <> $1
          AND s.zone_id IS NOT DISTINCT FROM $2
          AND NOT EXISTS (
            SELECT 1
            FROM service_related sr
            WHERE sr.service_id = $1
              AND sr.related_service_id = s.id
              AND sr.is_active = TRUE
          )
        ORDER BY s.category ASC, s.title ASC;
      `,
      [serviceId, source.rows[0].zone_id]
    );

    return res.status(200).json({
      success: true,
      services: result.rows,
    });
  } catch (error) {
    next(error);
  }
}



// =====================================================
// PERMANENT DELETE: ADD-ON
// =====================================================
export async function deleteAddon(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const addonId = validId(req.params.addonId);

    if (!serviceId || !addonId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const result = await query(
      `DELETE FROM service_addons
       WHERE id = $1 AND service_id = $2
       RETURNING id;`,
      [addonId, serviceId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Add-on not found.' });
    }

    return res.json({
      success: true,
      message: 'Add-on permanently deleted.',
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'This add-on is referenced by another record and cannot be deleted.',
      });
    }
    next(error);
  }
}


// =====================================================
// PERMANENT DELETE: SERVICE INFORMATION
// =====================================================
export async function deleteServiceInformation(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const infoId = validId(req.params.infoId);

    if (!serviceId || !infoId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const result = await query(
      `DELETE FROM service_information
       WHERE id = $1 AND service_id = $2
       RETURNING id;`,
      [infoId, serviceId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Service information not found.',
      });
    }

    return res.json({
      success: true,
      message: 'Service information permanently deleted.',
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'This information is referenced by another record and cannot be deleted.',
      });
    }
    next(error);
  }
}


// =====================================================
// PERMANENT DELETE: FAQ
// =====================================================
export async function deleteServiceFaq(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const faqId = validId(req.params.faqId);

    if (!serviceId || !faqId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const result = await query(
      `DELETE FROM service_faqs
       WHERE id = $1 AND service_id = $2
       RETURNING id;`,
      [faqId, serviceId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'FAQ not found.' });
    }

    return res.json({
      success: true,
      message: 'FAQ permanently deleted.',
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'This FAQ is referenced by another record and cannot be deleted.',
      });
    }
    next(error);
  }
}


// =====================================================
// PERMANENT DELETE: GALLERY MEDIA
// =====================================================
export async function deleteServiceMedia(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const mediaId = validId(req.params.mediaId);

    if (!serviceId || !mediaId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const result = await query(
      `DELETE FROM service_media
       WHERE id = $1 AND service_id = $2
       RETURNING id, media_url, thumbnail_url;`,
      [mediaId, serviceId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Gallery media not found.' });
    }

    return res.json({
      success: true,
      message: 'Gallery record permanently deleted.',
      media: result.rows[0],
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'This media record is referenced by another record and cannot be deleted.',
      });
    }
    next(error);
  }
}


// =====================================================
// PERMANENT DELETE: RELATED SERVICE
// =====================================================
export async function deleteRelatedService(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const relatedServiceId = validId(req.params.relatedServiceId);

    if (!serviceId || !relatedServiceId) {
      return res.status(400).json({ message: 'Invalid ID.' });
    }

    const result = await query(
      `DELETE FROM service_related
       WHERE service_id = $1
         AND related_service_id = $2
       RETURNING id;`,
      [serviceId, relatedServiceId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Related service association not found.',
      });
    }

    return res.json({
      success: true,
      message: 'Related service association permanently deleted.',
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'This related-service association cannot be deleted because another record references it.',
      });
    }
    next(error);
  }
}
