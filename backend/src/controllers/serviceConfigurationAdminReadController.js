import {
  fetchAdminServiceConfiguration,
} from '../services/serviceConfigurationAdminService.js';

export const getAdminServiceConfiguration = async (req, res, next) => {
  try {
    const serviceId = Number(req.params.id);

    if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid service ID.',
      });
    }

    const configuration =
      await fetchAdminServiceConfiguration(serviceId);

    if (!configuration) {
      return res.status(404).json({
        success: false,
        error: 'Service not found.',
      });
    }

    return res.status(200).json({
      success: true,
      configuration,
    });
  } catch (error) {
    next(error);
  }
};