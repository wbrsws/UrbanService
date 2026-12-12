import { Router } from 'express';
import { submitReview, getPartnerReviews } from '../controllers/reviewController.js';
import { requireAuth, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', requireAuth, authorizeRoles('CUSTOMER'), submitReview);
router.get('/partner/:partnerId', getPartnerReviews);

export default router;