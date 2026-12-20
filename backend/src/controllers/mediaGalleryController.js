import { query } from '../config/db.js';
import cloudinary from '../config/cloudinary.js';
import { Readable } from 'stream';

const uploadBufferToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    Readable.from(buffer).pipe(stream);
  });

const deleteCloudinaryAsset = async (publicId, resourceType) => {
  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });
};

// GET /api/admin/media/galleries
export const getMediaGalleries = async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        g.*,
        COUNT(DISTINCT gi.media_id)::int AS media_count
      FROM media_galleries g
      LEFT JOIN media_gallery_items gi
        ON gi.gallery_id = g.id
      GROUP BY g.id
      ORDER BY g.created_at DESC
    `);

    res.json({ success: true, galleries: rows });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/media/galleries
export const createMediaGallery = async (req, res, next) => {
  try {
    const {
      gallery_name,
      description = '',
      category = 'GENERAL',
    } = req.body;

    if (!gallery_name?.trim()) {
      return res.status(400).json({
        error: 'Gallery name is required.',
      });
    }

    const { rows } = await query(
      `INSERT INTO media_galleries
       (gallery_name, description, category, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        gallery_name.trim(),
        description.trim(),
        category.trim(),
        req.user.id,
      ]
    );

    res.status(201).json({
      success: true,
      gallery: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/media/galleries/:galleryId
export const updateMediaGallery = async (req, res, next) => {
  try {
    const { galleryId } = req.params;
    const { gallery_name, description, category, is_active } = req.body;

    const { rows } = await query(
      `UPDATE media_galleries
       SET
         gallery_name = COALESCE($1, gallery_name),
         description = COALESCE($2, description),
         category = COALESCE($3, category),
         is_active = COALESCE($4, is_active),
         updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        gallery_name?.trim() ?? null,
        description ?? null,
        category?.trim() ?? null,
        typeof is_active === 'boolean' ? is_active : null,
        galleryId,
      ]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Gallery not found.' });
    }

    res.json({ success: true, gallery: rows[0] });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/media/galleries/:galleryId
export const deleteMediaGallery = async (req, res, next) => {
  try {
    const { galleryId } = req.params;

    const { rowCount } = await query(
      `DELETE FROM media_galleries WHERE id = $1`,
      [galleryId]
    );

    if (!rowCount) {
      return res.status(404).json({ error: 'Gallery not found.' });
    }

    res.json({
      success: true,
      message: 'Gallery deleted. Original media files were retained.',
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/media/galleries/:galleryId/assets
export const getGalleryMedia = async (req, res, next) => {
  try {
    const { galleryId } = req.params;

    const { rows } = await query(
      `SELECT
         a.*,
         gi.display_order,
         gi.is_featured
       FROM media_gallery_items gi
       JOIN media_assets a ON a.id = gi.media_id
       WHERE gi.gallery_id = $1
       ORDER BY gi.display_order ASC, gi.id ASC`,
      [galleryId]
    );

    res.json({ success: true, assets: rows });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/media/galleries/:galleryId/assets
export const uploadGalleryMedia = async (req, res, next) => {
  const uploadedCloudAssets = [];
  const insertedAssetIds = [];

  try {
    const { galleryId } = req.params;
    const files = req.files || [];

    if (!files.length) {
      return res.status(400).json({ error: 'Select at least one file.' });
    }

    const gallery = await query(
      'SELECT id FROM media_galleries WHERE id = $1',
      [galleryId]
    );

    if (!gallery.rows.length) {
      return res.status(404).json({ error: 'Gallery not found.' });
    }

    const uploadedAssets = [];

    for (const file of files) {
      const isVideo = file.mimetype.startsWith('video/');

      const result = await uploadBufferToCloudinary(file.buffer, {
        folder: 'urbanservice/media',
        resource_type: isVideo ? 'video' : 'image',
        use_filename: true,
        unique_filename: true,
      });

      uploadedCloudAssets.push({
        public_id: result.public_id,
        resource_type: result.resource_type,
      });

      const assetResult = await query(
        `INSERT INTO media_assets (
           title,
           media_type,
           cloudinary_public_id,
           cloudinary_resource_type,
           cloudinary_format,
           public_url,
           thumbnail_url,
           mime_type,
           file_size,
           width,
           height,
           duration_seconds,
           uploaded_by
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12, $13
         )
         RETURNING *`,
        [
          file.originalname,
          isVideo ? 'VIDEO' : 'IMAGE',
          result.public_id,
          result.resource_type,
          result.format || null,
          result.secure_url,
          isVideo
            ? result.secure_url.replace(
                '/video/upload/',
                '/video/upload/so_0/'
              ).replace(/\.[^/.]+$/, '.jpg')
            : result.secure_url,
          file.mimetype,
          result.bytes,
          result.width || null,
          result.height || null,
          result.duration || null,
          req.user.id,
        ]
      );

      const asset = assetResult.rows[0];
      insertedAssetIds.push(asset.id);

      await query(
        `INSERT INTO media_gallery_items
         (gallery_id, media_id)
         VALUES ($1, $2)
         ON CONFLICT (gallery_id, media_id) DO NOTHING`,
        [galleryId, asset.id]
      );

      uploadedAssets.push(asset);
    }

    res.status(201).json({
      success: true,
      message: `${uploadedAssets.length} media file(s) uploaded.`,
      assets: uploadedAssets,
    });
  } catch (error) {
    // Compensate for a failed upload operation.
    for (const assetId of insertedAssetIds) {
      await query('DELETE FROM media_assets WHERE id = $1', [assetId])
        .catch(() => {});
    }

    for (const asset of uploadedCloudAssets) {
      await deleteCloudinaryAsset(
        asset.public_id,
        asset.resource_type
      ).catch((cleanupError) => {
        console.error('[Cloudinary cleanup failed]', cleanupError);
      });
    }

    next(error);
  }
};

// PATCH /api/admin/media/assets/:mediaId
export const updateMediaAsset = async (req, res, next) => {
  try {
    const { mediaId } = req.params;
    const { title, description, is_active } = req.body;

    const { rows } = await query(
      `UPDATE media_assets
       SET
         title = COALESCE($1, title),
         description = COALESCE($2, description),
         is_active = COALESCE($3, is_active),
         updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [
        title?.trim() ?? null,
        description ?? null,
        typeof is_active === 'boolean' ? is_active : null,
        mediaId,
      ]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }

    res.json({ success: true, asset: rows[0] });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/media/assets/:mediaId
export const deleteMediaAsset = async (req, res, next) => {
  try {
    const { mediaId } = req.params;

    const { rows } = await query(
      `SELECT
         a.cloudinary_public_id,
         a.cloudinary_resource_type,
         COUNT(gi.id)::int AS gallery_count
       FROM media_assets a
       LEFT JOIN media_gallery_items gi ON gi.media_id = a.id
       WHERE a.id = $1
       GROUP BY a.id`,
      [mediaId]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }

    if (rows[0].gallery_count > 0) {
      return res.status(409).json({
        error: 'This media asset is still used in one or more galleries. Remove its gallery associations first.',
      });
    }

    const result = await deleteCloudinaryAsset(
      rows[0].cloudinary_public_id,
      rows[0].cloudinary_resource_type
    );

    if (!['ok', 'not found'].includes(result.result)) {
      return res.status(502).json({
        error: 'Cloudinary did not confirm deletion. Database record was retained.',
      });
    }

    await query('DELETE FROM media_assets WHERE id = $1', [mediaId]);

    res.json({
      success: true,
      message: 'Media asset deleted.',
    });
  } catch (error) {
    next(error);
  }
};