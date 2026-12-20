
import { Router } from 'express';

import {
  checkZoneAndServices,
  listActiveZones,
} from '../controllers/serviceController.js';

import {
  getServiceDetails,
  getServiceConfiguration,
} from '../controllers/serviceConfigurationController.js';


import {
  requireAuth,
  authorizeRoles,
} from '../middleware/authMiddleware.js';

import {
  createOptionGroup,
  updateOptionGroup,
  deleteOptionGroup,
  createServiceOption,
  updateServiceOption,
  deleteServiceOption,
} from '../controllers/serviceConfigurationAdminController.js';


import {
  getAdminServiceConfiguration,
} from '../controllers/serviceConfigurationAdminReadController.js';


import {
  createAddon,
  updateAddon,
  deleteAddon,
  createServiceInformation,
  updateServiceInformation,
  deleteServiceInformation,
  createServiceFaq,
  updateServiceFaq,
  deleteServiceFaq,
  createServiceMedia,
  updateServiceMedia,
  deleteServiceMedia,
  createRelatedService,
  deleteRelatedService,
  getRelatedServiceOptions,
} from '../controllers/serviceConfigurationContentController.js';


const router = Router();


const adminOnly = [
  requireAuth,
  authorizeRoles('ADMIN'),
];

const adminContent = adminOnly;


// Existing routes
router.get('/availability', checkZoneAndServices);
router.get('/zones', listActiveZones);

// New customer-facing routes
router.get('/:id/details', getServiceDetails);
router.get('/:id/configuration', getServiceConfiguration);


//

// ADD-ONS
router.post(
  '/admin/:id/addons',
  ...adminContent,
  createAddon
);

router.put(
  '/admin/:id/addons/:addonId',
  ...adminContent,
  updateAddon
);




// SERVICE INFORMATION
router.post(
  '/admin/:id/information',
  ...adminContent,
  createServiceInformation
);

router.put(
  '/admin/:id/information/:infoId',
  ...adminContent,
  updateServiceInformation
);


router.get(
  '/admin/:id/configuration',
  ...adminOnly,
  getAdminServiceConfiguration
);

// FAQs
router.post(
  '/admin/:id/faqs',
  ...adminContent,
  createServiceFaq
);

router.put(
  '/admin/:id/faqs/:faqId',
  ...adminContent,
  updateServiceFaq
);




// MEDIA GALLERY
router.post(
  '/admin/:id/media',
  ...adminContent,
  createServiceMedia
);

router.put(
  '/admin/:id/media/:mediaId',
  ...adminContent,
  updateServiceMedia
);


// RELATED SERVICES

router.get(
  '/admin/:id/related-options',
  ...adminOnly,
  getRelatedServiceOptions
);

router.post(
  '/admin/:id/related',
  ...adminContent,
  createRelatedService
);

// ADD-ONS
router.delete(
  '/admin/:id/addons/:addonId',
  ...adminContent,
  deleteAddon
);

// SERVICE INFORMATION
router.delete(
  '/admin/:id/information/:infoId',
  ...adminContent,
  deleteServiceInformation
);

// FAQs
router.delete(
  '/admin/:id/faqs/:faqId',
  ...adminContent,
  deleteServiceFaq
);

// MEDIA GALLERY
router.delete(
  '/admin/:id/media/:mediaId',
  ...adminContent,
  deleteServiceMedia
);

// RELATED SERVICES
router.delete(
  '/admin/:id/related/:relatedServiceId',
  ...adminContent,
  deleteRelatedService
);






// Option groups
router.post('/admin/:id/groups', ...adminOnly, createOptionGroup);

router.put(
  '/admin/:id/groups/:groupId',
  ...adminOnly,
  updateOptionGroup
);

// Permanently delete an option group and its unreferenced options
router.delete(
  '/admin/:id/groups/:groupId',
  ...adminOnly,
  deleteOptionGroup
);

// Permanently delete an individual option
router.delete(
  '/admin/:id/options/:optionId',
  ...adminOnly,
  deleteServiceOption
);

// Individual options
router.post(
  '/admin/:id/groups/:groupId/options',
  ...adminOnly,
  createServiceOption
);

router.put(
  '/admin/:id/options/:optionId',
  ...adminOnly,
  updateServiceOption
);


export default router;
