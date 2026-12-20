
import { Router } from 'express';

import {
  getPublicMediaGalleries,
  getPublicGalleryMedia,
  getPublicMediaContent,
} from '../controllers/mediaGalleryController.js';

const router = Router();

// Public customer-facing media routes
router.get('/galleries', getPublicMediaGalleries);

router.get(
  '/galleries/:galleryId/assets',
  getPublicGalleryMedia
);

router.get(
  '/assets/:mediaId/content',
  getPublicMediaContent
);

export default router;
