
import {
  fetchServiceDetails,
} from '../services/serviceConfigurationService.js';

/**
 * GET /api/services/:id/details
 */
export async function getServiceDetails(req, res, next) {
  try {
    const serviceId = Number(req.params.id);

    if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.',
      });
    }

    const service = await fetchServiceDetails(serviceId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found or inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      service,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/services/:id/configuration
 *
 * Currently returns the same complete configuration.
 * This endpoint can later be used for a lightweight
 * configuration-only response.
 */
export async function getServiceConfiguration(req, res, next) {
  try {
    const serviceId = Number(req.params.id);

    if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.',
      });
    }

    const service = await fetchServiceDetails(serviceId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found or inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      configuration: {
        id: service.id,
        base_price: service.base_price,
        duration_mins: service.duration_mins,
        option_groups: service.option_groups,
        addons: service.addons,
      },
    });
  } catch (error) {
    next(error);
  }
}
