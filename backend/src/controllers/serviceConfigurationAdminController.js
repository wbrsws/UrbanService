
import { getClient, query } from '../config/db.js';

const validPricingModes = ['BASE_PRICE', 'ADJUSTMENT', 'NONE'];
const validSelectionTypes = ['SINGLE', 'MULTIPLE'];

// =====================================================
// COMMON VALIDATION HELPERS
// =====================================================

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validBoolean(value, defaultValue = false) {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return null;
}

function validDisplayOrder(value, defaultValue = 0) {
  const number = Number(value ?? defaultValue);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function validSelectionLimits({
  selection_type,
  is_required,
  min_selections,
  max_selections,
}) {
  const min = Number(min_selections);
  const max = Number(max_selections);

  if (
    !validSelectionTypes.includes(selection_type) ||
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < 0 ||
    max < 1 ||
    min > max ||
    (selection_type === 'SINGLE' && max !== 1) ||
    (is_required && min < 1)
  ) {
    return null;
  }

  return { min, max };
}

async function withTransaction(callback) {
  const client = await getClient();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    const result = await callback(client);

    await client.query('COMMIT');
    transactionStarted = false;

    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Transaction rollback failed:', rollbackError);
      }
    }

    throw error;
  } finally {
    client.release();
  }
}

function handleDatabaseError(error, res, next, duplicateMessage) {
  if (error.code === '23505') {
    return res.status(409).json({
      success: false,
      message: duplicateMessage || 'A record with these details already exists.',
    });
  }

  if (error.code === '23503') {
    return res.status(400).json({
      success: false,
      message: 'The referenced service or configuration does not exist.',
    });
  }

  return next(error);
}

// =====================================================
// CREATE OPTION GROUP
// POST /api/services/admin/:id/groups
// =====================================================

export async function createOptionGroup(req, res, next) {
  try {
    const serviceId = validId(req.params.id);

    if (!serviceId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.',
      });
    }

    const {
      group_name,
      description = null,
      selection_type = 'SINGLE',
      pricing_mode = 'NONE',
      is_required = false,
      min_selections = 0,
      max_selections = 1,
      display_order = 0,
    } = req.body;

    const required = validBoolean(is_required);
    const order = validDisplayOrder(display_order);

    if (!group_name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Group name is required.',
      });
    }

    if (!validPricingModes.includes(pricing_mode)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid pricing mode.',
      });
    }

    if (required === null || order === null) {
      return res.status(400).json({
        success: false,
        message: 'Invalid required status or display order.',
      });
    }

    const limits = validSelectionLimits({
      selection_type,
      is_required: required,
      min_selections,
      max_selections,
    });

    if (!limits) {
      return res.status(400).json({
        success: false,
        message: 'Invalid selection limits. Check minimum, maximum and required settings.',
      });
    }

    const result = await withTransaction(async (client) => {
      // Admin may configure inactive services.
      const service = await client.query(
        'SELECT id FROM services WHERE id = $1 FOR UPDATE',
        [serviceId]
      );

      if (!service.rowCount) {
        const error = new Error('Service not found.');
        error.status = 404;
        throw error;
      }

      const inserted = await client.query(
        `
        INSERT INTO service_option_groups (
          service_id,
          group_name,
          description,
          selection_type,
          pricing_mode,
          is_required,
          min_selections,
          max_selections,
          display_order
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *;
        `,
        [
          serviceId,
          group_name.trim(),
          description,
          selection_type,
          pricing_mode,
          required,
          limits.min,
          limits.max,
          order,
        ]
      );

      return inserted.rows[0];
    });

    return res.status(201).json({
      success: true,
      message: 'Option group created successfully.',
      group: result,
    });

  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    return handleDatabaseError(
      error,
      res,
      next,
      'An option group with this name already exists for this service.'
    );
  }
}

// =====================================================
// UPDATE OPTION GROUP
// PUT /api/services/admin/:id/groups/:groupId
// =====================================================

export async function updateOptionGroup(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const groupId = validId(req.params.groupId);

    if (!serviceId || !groupId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service or group ID.',
      });
    }

    const {
      group_name,
      description,
      selection_type,
      pricing_mode,
      is_required,
      min_selections,
      max_selections,
      display_order,
      is_active,
    } = req.body;

    const updated = await withTransaction(async (client) => {
      const existing = await client.query(
        `
        SELECT *
        FROM service_option_groups
        WHERE id = $1 AND service_id = $2
        FOR UPDATE;
        `,
        [groupId, serviceId]
      );

      if (!existing.rowCount) {
        const error = new Error('Option group not found.');
        error.status = 404;
        throw error;
      }

      const old = existing.rows[0];

      const name = group_name ?? old.group_name;
      const type = selection_type ?? old.selection_type;
      const mode = pricing_mode ?? old.pricing_mode;

      const required =
        is_required === undefined
          ? old.is_required
          : validBoolean(is_required);

      const active =
        is_active === undefined
          ? old.is_active
          : validBoolean(is_active);

      const order = validDisplayOrder(
        display_order,
        old.display_order
      );

      if (required === null || active === null || order === null) {
        const error = new Error('Invalid boolean value or display order.');
        error.status = 400;
        throw error;
      }

      if (!validPricingModes.includes(mode)) {
        const error = new Error('Invalid pricing mode.');
        error.status = 400;
        throw error;
      }

      const limits = validSelectionLimits({
        selection_type: type,
        is_required: required,
        min_selections: min_selections ?? old.min_selections,
        max_selections: max_selections ?? old.max_selections,
      });

      if (!String(name).trim() || !limits) {
        const error = new Error('Invalid option group configuration.');
        error.status = 400;
        throw error;
      }

      // A group being reactivated must have enough active options.
      if (active && !old.is_active && limits.min > 0) {
        const countResult = await client.query(
          `
          SELECT COUNT(*)::int AS active_count
          FROM service_options
          WHERE group_id = $1
            AND is_active = TRUE;
          `,
          [groupId]
        );

        if (countResult.rows[0].active_count < limits.min) {
          const error = new Error(
            `This group requires at least ${limits.min} active option(s) before activation.`
          );
          error.status = 400;
          throw error;
        }
      }

      // NONE pricing groups cannot contain priced options.
      if (mode === 'NONE' && old.pricing_mode !== 'NONE') {
        const pricedOptions = await client.query(
          `
          SELECT COUNT(*)::int AS priced_count
          FROM service_options
          WHERE group_id = $1
            AND price_value <> 0;
          `,
          [groupId]
        );

        if (pricedOptions.rows[0].priced_count > 0) {
          const error = new Error(
            'Set all option prices to zero before changing the pricing mode to NONE.'
          );
          error.status = 400;
          throw error;
        }
      }

      const result = await client.query(
        `
        UPDATE service_option_groups
        SET
          group_name = $1,
          description = $2,
          selection_type = $3,
          pricing_mode = $4,
          is_required = $5,
          min_selections = $6,
          max_selections = $7,
          display_order = $8,
          is_active = $9,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $10 AND service_id = $11
        RETURNING *;
        `,
        [
          String(name).trim(),
          description ?? old.description,
          type,
          mode,
          required,
          limits.min,
          limits.max,
          order,
          active,
          groupId,
          serviceId,
        ]
      );

      return result.rows[0];
    });

    return res.json({
      success: true,
      message: 'Option group updated successfully.',
      group: updated,
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    return handleDatabaseError(
      error,
      res,
      next,
      'An option group with this name already exists for this service.'
    );
  }
}

// =====================================================
// PERMANENTLY DELETE OPTION GROUP
// DELETE /api/services/admin/:id/groups/:groupId
// =====================================================

export async function deleteOptionGroup(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const groupId = validId(req.params.groupId);

    if (!serviceId || !groupId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service or group ID.',
      });
    }

    await withTransaction(async (client) => {
      // Verify that the group belongs to the specified service.
      const existing = await client.query(
        `
        SELECT id
        FROM service_option_groups
        WHERE id = $1
          AND service_id = $2
        FOR UPDATE;
        `,
        [groupId, serviceId]
      );

      if (!existing.rowCount) {
        const error = new Error('Option group not found.');
        error.status = 404;
        throw error;
      }

      // Permanent deletion.
      // PostgreSQL CASCADE automatically deletes its options.
      await client.query(
        `
        DELETE FROM service_option_groups
        WHERE id = $1
          AND service_id = $2;
        `,
        [groupId, serviceId]
      );
    });

    return res.status(200).json({
      success: true,
      message: 'Option group and its associated options permanently deleted.',
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message:
          'This option group is referenced by another record and cannot be deleted.',
      });
    }

    return next(error);
  }
}

// =====================================================
// CREATE OPTION
// POST /api/services/admin/:id/groups/:groupId/options
// =====================================================

export async function createServiceOption(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const groupId = validId(req.params.groupId);

    if (!serviceId || !groupId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service or group ID.',
      });
    }

    const {
      option_name,
      description = null,
      price_value = 0,
      duration_adjustment_mins = 0,
      image_url = null,
      display_order = 0,
    } = req.body;

    const price = Number(price_value);
    const duration = Number(duration_adjustment_mins);
    const order = validDisplayOrder(display_order);

    if (
      !option_name?.trim() ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(duration) ||
      order === null
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid option details. Check name, price, duration and display order.',
      });
    }

    const inserted = await withTransaction(async (client) => {
      // Inactive services and groups are allowed for Admin configuration.
      const group = await client.query(
        `
        SELECT g.*
        FROM service_option_groups g
        INNER JOIN services s ON s.id = g.service_id
        WHERE g.id = $1
          AND g.service_id = $2
        FOR UPDATE OF g;
        `,
        [groupId, serviceId]
      );

      if (!group.rowCount) {
        const error = new Error('Option group not found for this service.');
        error.status = 404;
        throw error;
      }

      if (group.rows[0].pricing_mode === 'NONE' && price !== 0) {
        const error = new Error(
          'Options in a NONE pricing group must have zero price.'
        );
        error.status = 400;
        throw error;
      }

      const result = await client.query(
        `
        INSERT INTO service_options (
          group_id,
          option_name,
          description,
          price_value,
          duration_adjustment_mins,
          image_url,
          display_order
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING *;
        `,
        [
          groupId,
          option_name.trim(),
          description,
          price,
          duration,
          image_url,
          order,
        ]
      );

      return result.rows[0];
    });

    return res.status(201).json({
      success: true,
      message: 'Service option created successfully.',
      option: inserted,
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    return handleDatabaseError(
      error,
      res,
      next,
      'An option with this name already exists in this group.'
    );
  }
}

// =====================================================
// UPDATE OPTION
// PUT /api/services/admin/:id/options/:optionId
// =====================================================

export async function updateServiceOption(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const optionId = validId(req.params.optionId);

    if (!serviceId || !optionId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service or option ID.',
      });
    }

    const {
      option_name,
      description,
      price_value,
      duration_adjustment_mins,
      image_url,
      display_order,
      is_active,
    } = req.body;

    const updated = await withTransaction(async (client) => {
      const existing = await client.query(
        `
        SELECT o.*, g.pricing_mode
        FROM service_options o
        INNER JOIN service_option_groups g ON g.id = o.group_id
        WHERE o.id = $1
          AND g.service_id = $2
        FOR UPDATE OF o;
        `,
        [optionId, serviceId]
      );

      if (!existing.rowCount) {
        const error = new Error('Option not found.');
        error.status = 404;
        throw error;
      }

      const old = existing.rows[0];

      const name = option_name ?? old.option_name;
      const price = Number(price_value ?? old.price_value);

      const duration = Number(
        duration_adjustment_mins ?? old.duration_adjustment_mins
      );

      const order = validDisplayOrder(
        display_order,
        old.display_order
      );

      const active =
        is_active === undefined
          ? old.is_active
          : validBoolean(is_active);

      if (
        !String(name).trim() ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isInteger(duration) ||
        order === null ||
        active === null
      ) {
        const error = new Error('Invalid option details.');
        error.status = 400;
        throw error;
      }

      if (old.pricing_mode === 'NONE' && price !== 0) {
        const error = new Error(
          'Options in a NONE pricing group must have zero price.'
        );
        error.status = 400;
        throw error;
      }

      const result = await client.query(
        `
        UPDATE service_options
        SET
          option_name = $1,
          description = $2,
          price_value = $3,
          duration_adjustment_mins = $4,
          image_url = $5,
          display_order = $6,
          is_active = $7
        WHERE id = $8
        RETURNING *;
        `,
        [
          String(name).trim(),
          description ?? old.description,
          price,
          duration,
          image_url ?? old.image_url,
          order,
          active,
          optionId,
        ]
      );

      return result.rows[0];
    });

    return res.json({
      success: true,
      message: 'Service option updated successfully.',
      option: updated,
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    return handleDatabaseError(
      error,
      res,
      next,
      'This option name already exists in the group.'
    );
  }
}

// =====================================================
// PERMANENTLY DELETE SERVICE OPTION
// DELETE /api/services/admin/:id/options/:optionId
// =====================================================

export async function deleteServiceOption(req, res, next) {
  try {
    const serviceId = validId(req.params.id);
    const optionId = validId(req.params.optionId);

    if (!serviceId || !optionId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service or option ID.',
      });
    }

    await withTransaction(async (client) => {
      // Verify that the option belongs to the specified service.
      const existing = await client.query(
        `
        SELECT o.id
        FROM service_options o
        INNER JOIN service_option_groups g
          ON g.id = o.group_id
        WHERE o.id = $1
          AND g.service_id = $2
        FOR UPDATE OF o;
        `,
        [optionId, serviceId]
      );

      if (!existing.rowCount) {
        const error = new Error('Service option not found.');
        error.status = 404;
        throw error;
      }

      // Permanent deletion.
      await client.query(
        `
        DELETE FROM service_options
        WHERE id = $1;
        `,
        [optionId]
      );
    });

    return res.status(200).json({
      success: true,
      message: 'Service option permanently deleted.',
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message:
          'This option is referenced by another record and cannot be deleted.',
      });
    }

    return next(error);
  }
}
