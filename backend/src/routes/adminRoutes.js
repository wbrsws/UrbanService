import { Router } from 'express';
import {
  getAdminOverview,
  getAdminLedger,
  createServiceZone,
  toggleServiceZone,
  createZoneService,
  updatePartnerAdmin,
  processPayoutAdmin,
  listPartners,
  updatePartnerProfile,
  updateService,
  updateServiceZone,
  archiveServiceZone,
  getAdminBookings,
  getAdminBookingDetails,
  getAdminBookingTracking,
  getAdminBookingStatusHistory,
  recordPartnerCashSettlement,
  getAdminTaxReport,
  getAvailableReassignmentPartners,
  reassignAdminBooking,
  cancelAdminBooking,
} from '../controllers/adminController.js';

import {
  requireSuperAdmin,
  requireAdminOrZonal,
  attachZoneScope,
} from '../middleware/adminScope.js';

import {
  listZonalAdmins,
  createZonalAdmin,
  updateZonalAdmin,
  deleteZonalAdmin,
} from '../controllers/zonalAdminController.js';

import {
  getMediaGalleries,
  createMediaGallery,
  updateMediaGallery,
  deleteMediaGallery,
  getGalleryMedia,
  uploadGalleryMedia,
  updateMediaAsset,
  deleteMediaAsset,
  getAdminMediaContent,
} from '../controllers/mediaGalleryController.js';

import { uploadMedia } from '../middleware/mediaUpload.js';

import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

// All admin/zonal routes require a valid authenticated user
router.use(requireAuth);

// =====================================================
// SHARED: SUPER ADMIN + ZONAL ADMIN (Zone-Scoped)
// =====================================================
router.get('/overview', requireAdminOrZonal, attachZoneScope, getAdminOverview);
router.patch('/partners/:partnerId', requireAdminOrZonal, attachZoneScope, updatePartnerAdmin);
router.post(
  '/partners/:partnerId/cash-settlement',
  requireAdminOrZonal,
  attachZoneScope,
  recordPartnerCashSettlement
);

// Booking management & live partner tracking
router.get('/bookings', requireAdminOrZonal, attachZoneScope, getAdminBookings);
router.get('/bookings/:bookingId', requireAdminOrZonal, attachZoneScope, getAdminBookingDetails);
router.get('/bookings/:bookingId/tracking', requireAdminOrZonal, attachZoneScope, getAdminBookingTracking);
router.get(
  '/bookings/:bookingId/status-history',
  requireAdminOrZonal,
  attachZoneScope,
  getAdminBookingStatusHistory
);
router.get(
  '/bookings/:bookingId/available-partners',
  requireAdminOrZonal,
  attachZoneScope,
  getAvailableReassignmentPartners
);
router.post(
  '/bookings/:bookingId/reassign',
  requireAdminOrZonal,
  attachZoneScope,
  reassignAdminBooking
);

router.post(
  '/bookings/:bookingId/cancel',
  requireSuperAdmin,
  cancelAdminBooking
);
// =====================================================
// SUPER ADMIN ONLY
// =====================================================
// Zonal Admin lifecycle & zone allotment
router.get('/zonal-admins', requireSuperAdmin, listZonalAdmins);
router.post('/zonal-admins', requireSuperAdmin, createZonalAdmin);
router.patch('/zonal-admins/:userId', requireSuperAdmin, updateZonalAdmin);
router.delete('/zonal-admins/:userId', requireSuperAdmin, deleteZonalAdmin);

// Service zones & catalog management
router.post('/zones', requireSuperAdmin, createServiceZone);
router.patch('/zones/:zoneId/toggle', requireSuperAdmin, toggleServiceZone);
router.put('/zones/:zoneId', requireSuperAdmin, updateServiceZone);
router.delete('/zones/:zoneId', requireSuperAdmin, archiveServiceZone);
router.post('/services', requireSuperAdmin, createZoneService);
router.patch('/services/:id', requireSuperAdmin, updateService);

// Legacy/alternate partner routes
router.get('/partners', requireSuperAdmin, listPartners);
router.patch('/partners/:id', requireSuperAdmin, updatePartnerProfile);

// Global Tax / ITR & Payout settlement
router.get('/tax-report', requireSuperAdmin, getAdminTaxReport);
router.patch('/payouts/:payoutId', requireSuperAdmin, processPayoutAdmin);


// Media Gallery: Super Admin only
router.get('/media/galleries', requireSuperAdmin, getMediaGalleries);

router.post('/media/galleries', requireSuperAdmin, createMediaGallery);

router.patch(
  '/media/galleries/:galleryId',
  requireSuperAdmin,
  updateMediaGallery
);

router.delete(
  '/media/galleries/:galleryId',
  requireSuperAdmin,
  deleteMediaGallery
);

router.get(
  '/media/galleries/:galleryId/assets',
  requireSuperAdmin,
  getGalleryMedia
);

router.post(
  '/media/galleries/:galleryId/assets',
  requireSuperAdmin,
  uploadMedia.array('files', 20),
  uploadGalleryMedia
);

router.patch(
  '/media/assets/:mediaId',
  requireSuperAdmin,
  updateMediaAsset
);

router.delete(
  '/media/assets/:mediaId',
  requireSuperAdmin,
  deleteMediaAsset
);

// Admin-only media content delivery
router.get(
  '/media/assets/:mediaId/content',
  requireSuperAdmin,
  getAdminMediaContent
);

router.get(
  '/ledger',
  requireAdminOrZonal,
  attachZoneScope,
  getAdminLedger
);

export default router;