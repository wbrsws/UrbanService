import { Router } from 'express';
import {
  createBooking,
  getMyBookings,
  cancelBooking,
  getBookingAvailability,
} from '../controllers/bookingController.js';
import { attachZoneScope } from '../middleware/adminScope.js';
import { getBookingInvoices } from '../controllers/invoiceController.js';
import { requireAuth, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/availability', getBookingAvailability);
router.post('/', requireAuth, authorizeRoles('CUSTOMER'), createBooking);
router.get('/my', requireAuth, authorizeRoles('CUSTOMER'), getMyBookings);
router.patch('/:id/cancel', requireAuth, authorizeRoles('CUSTOMER'), cancelBooking);
router.get(
  '/:bookingId/invoices',
  requireAuth,
  authorizeRoles('CUSTOMER', 'ZONAL_ADMIN', 'ADMIN'),
  attachZoneScope,
  getBookingInvoices
);

export default router;