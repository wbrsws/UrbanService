import { Router } from 'express';
import {
  getPartnerDashboard,
  updateAvailability,
  updateJobStatus,
  completeJobWithOtp,
  requestPayout,
  updatePartnerLocation,
  getWeeklySchedule,
saveWeeklySchedule,
getAvailabilityExceptions,
createAvailabilityException,
deleteAvailabilityException,
 savePartnerServicePreferences,
} from '../controllers/partnerController.js';

import {
  getPartnerNotifications,
  markPartnerNotificationRead,
} from '../controllers/partnerNotificationController.js';


import {
  requireAuth,
  authorizeRoles,
} from '../middleware/authMiddleware.js';

const router = Router();

router.get('/me/dashboard', getPartnerDashboard);
router.put(
  '/me/service-preferences',
  requireAuth,
  authorizeRoles('PARTNER'),
  savePartnerServicePreferences
);
router.patch('/me/availability', updateAvailability);
router.patch('/jobs/:bookingId/status', updateJobStatus);
router.post('/jobs/:bookingId/complete', completeJobWithOtp);
router.post('/payouts', requestPayout);
router.patch('/me/location', updatePartnerLocation);

router.get('/me/weekly-schedule', getWeeklySchedule);
router.put('/me/weekly-schedule', saveWeeklySchedule);

router.get('/me/date-overrides', getAvailabilityExceptions);
router.post('/me/date-overrides', createAvailabilityException);
router.delete('/me/date-overrides/:id', deleteAvailabilityException);

router.get(
  '/notifications',
  requireAuth,
  authorizeRoles('PARTNER'),
  getPartnerNotifications
);

router.patch(
  '/notifications/:notificationId/read',
  requireAuth,
  authorizeRoles('PARTNER'),
  markPartnerNotificationRead
);

export default router;