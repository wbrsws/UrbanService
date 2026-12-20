import { Readable } from 'node:stream';
import { query, getClient } from '../config/db.js';

const validId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const publicAsset = (row) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  media_type: row.media_type,
  mime_type: row.mime_type,
  original_name: row.original_name,
  file_size: Number(row.file_size),
  is_active: row.is_active,
  created_at: row.created_at,
  public_url: `/api/media/assets/${row.id}/content`,
});

export async function getMediaGalleries(req, res, next) {
  try {
    const result = await query(`
      SELECT g.*,
        COUNT(DISTINCT a.id)::int AS media_count,
        COUNT(DISTINCT a.id) FILTER (WHERE a.media_type = 'IMAGE')::int AS image_count,
        COUNT(DISTINCT a.id) FILTER (WHERE a.media_type = 'VIDEO')::int AS video_count
      FROM media_galleries g
      LEFT JOIN media_gallery_items gi ON gi.gallery_id = g.id
      LEFT JOIN media_assets a ON a.id = gi.media_id
      GROUP BY g.id
      ORDER BY g.created_at DESC;
    `);
    res.json({ success: true, galleries: result.rows });
  } catch (error) { next(error); }
}

export async function createMediaGallery(req, res, next) {
  try {
    const gallery_name = clean(req.body.gallery_name, 150);
    if (!gallery_name) return res.status(400).json({ message: 'Gallery name is required.' });
    const result = await query(`
      INSERT INTO media_galleries (gallery_name, description, category, created_by)
      VALUES ($1,$2,$3,$4) RETURNING *;
    `, [gallery_name, clean(req.body.description, 5000) || null,
      clean(req.body.category, 60) || 'GENERAL', req.user?.id ?? null]);
    res.status(201).json({ success: true, gallery: result.rows[0] });
  } catch (error) { next(error); }
}

export async function updateMediaGallery(req, res, next) {
  try {
    const id = validId(req.params.galleryId);
    if (!id) return res.status(400).json({ message: 'Invalid gallery ID.' });
    const { gallery_name, description, category, is_active } = req.body;
    const result = await query(`
      UPDATE media_galleries SET
        gallery_name = COALESCE($1, gallery_name),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        is_active = COALESCE($4, is_active),
        updated_at = NOW()
      WHERE id = $5 RETURNING *;
    `, [gallery_name === undefined ? null : clean(gallery_name, 150),
      description === undefined ? null : clean(description, 5000),
      category === undefined ? null : clean(category, 60),
      typeof is_active === 'boolean' ? is_active : null, id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Gallery not found.' });
    res.json({ success: true, gallery: result.rows[0] });
  } catch (error) { next(error); }
}

export async function deleteMediaGallery(req, res, next) {
  try {
    const id = validId(req.params.galleryId);
    if (!id) return res.status(400).json({ message: 'Invalid gallery ID.' });
    const result = await query('DELETE FROM media_galleries WHERE id = $1 RETURNING id;', [id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Gallery not found.' });
    // Only gallery associations are deleted. Assets not linked elsewhere remain.
    res.json({ success: true, message: 'Gallery deleted.' });
  } catch (error) { next(error); }
}

export async function getGalleryMedia(req, res, next) {
  try {
    const galleryId = validId(req.params.galleryId);
    if (!galleryId) return res.status(400).json({ message: 'Invalid gallery ID.' });
    const result = await query(`
  SELECT
    a.id,
    a.title,
    a.description,
    a.media_type,
    a.mime_type,
    a.original_name,
    a.file_size,
    a.is_active,
    a.created_at,
    gi.display_order,
    gi.is_featured
  FROM media_gallery_items gi
  JOIN media_assets a ON a.id = gi.media_id
  WHERE gi.gallery_id = $1
  ORDER BY gi.display_order, gi.id DESC;
`, [galleryId]);
    res.json({ success: true, assets: result.rows.map(publicAsset) });
  } catch (error) { next(error); }
}

export async function uploadGalleryMedia(req, res, next) {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ message: 'Select at least one file.' });
  const galleryId = validId(req.params.galleryId);
  if (!galleryId) return res.status(400).json({ message: 'Invalid gallery ID.' });

  const client = await getClient();
  try {
    await client.query('BEGIN');
    const gallery = await client.query('SELECT id FROM media_galleries WHERE id=$1 FOR UPDATE', [galleryId]);
    if (!gallery.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Gallery not found.' });
    }

    const inserted = [];
    for (const file of files) {
      const isImage = file.mimetype.startsWith('image/');
      const isVideo = file.mimetype.startsWith('video/');
      if ((!isImage && !isVideo) || !file.buffer?.length) {
        throw new Error(`Invalid media file: ${file.originalname}`);
      }
      // Basic file-signature checks. MIME supplied by the browser alone is not trusted.
      const b = file.buffer;
      const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
      const png = b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      const gif = b.subarray(0, 3).toString() === 'GIF';
      const webp = b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP';
      const mp4 = b.length > 12 && b.subarray(4, 8).toString() === 'ftyp';
      const webm = b.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
      if ((isImage && !(jpeg || png || gif || webp)) || (isVideo && !(mp4 || webm))) {
        throw new Error(`File content does not match its declared type: ${file.originalname}`);
      }

      const title = clean(file.originalname.replace(/\.[^.]+$/, ''), 200) || 'Media';
      const asset = await client.query(`
  INSERT INTO media_assets
    (
      title,
      media_type,
      mime_type,
      original_name,
      file_size,
      file_data,
      public_url,
      uploaded_by
    )
  VALUES ($1,$2,$3,$4,$5,$6,'',$7)
  RETURNING id;
`, [
  title,
  isImage ? 'IMAGE' : 'VIDEO',
  file.mimetype,
  clean(file.originalname, 255),
  file.size,
  file.buffer,
  req.user?.id ?? null
]);

const assetId = asset.rows[0].id;

await client.query(`
  UPDATE media_assets
  SET public_url = $1
  WHERE id = $2;
`, [
  `/api/media/assets/${assetId}/content`,
  assetId
]);
      await client.query(`
        INSERT INTO media_gallery_items (gallery_id, media_id)
        VALUES ($1,$2) ON CONFLICT (gallery_id, media_id) DO NOTHING;
      `, [galleryId, asset.rows[0].id]);
      inserted.push(asset.rows[0].id);
    }
    await client.query('COMMIT');
    res.status(201).json({ success: true, uploaded: inserted.length, message: `${inserted.length} file(s) uploaded.` });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally { client.release(); }
}

export async function updateMediaAsset(req, res, next) {
  try {
    const id = validId(req.params.mediaId);
    if (!id) return res.status(400).json({ message: 'Invalid media ID.' });
    const { title, description, is_active } = req.body;
    const result = await query(`
      UPDATE media_assets SET
        title = COALESCE($1,title), description = COALESCE($2,description),
        is_active = COALESCE($3,is_active), updated_at = NOW()
      WHERE id=$4 RETURNING id,title,description,media_type,mime_type,original_name,file_size,is_active,created_at;
    `, [title === undefined ? null : clean(title, 200),
      description === undefined ? null : clean(description, 5000),
      typeof is_active === 'boolean' ? is_active : null, id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Media asset not found.' });
    res.json({ success: true, asset: publicAsset(result.rows[0]) });
  } catch (error) { next(error); }
}

export async function deleteMediaAsset(req, res, next) {
  try {
    const id = validId(req.params.mediaId);
    if (!id) return res.status(400).json({ message: 'Invalid media ID.' });
    const result = await query('DELETE FROM media_assets WHERE id=$1 RETURNING id;', [id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Media asset not found.' });
    res.json({ success: true, message: 'Media asset deleted.' });
  } catch (error) { next(error); }
}

async function sendAsset(req, res, next, adminMode) {
  try {
    const id = validId(req.params.mediaId);
    if (!id) return res.status(400).end();
    const sql = adminMode ? `
      SELECT a.file_data, a.mime_type, a.file_size, a.original_name
      FROM media_assets a WHERE a.id=$1;
    ` : `
      SELECT a.file_data, a.mime_type, a.file_size, a.original_name
      FROM media_assets a
      WHERE a.id=$1 AND a.is_active=TRUE AND EXISTS (
        SELECT 1 FROM media_gallery_items gi
        JOIN media_galleries g ON g.id=gi.gallery_id
        WHERE gi.media_id=a.id AND g.is_active=TRUE
      );
    `;
    const result = await query(sql, [id]);
    if (!result.rowCount) return res.status(404).end();
    const row = result.rows[0];
    const buffer = row.file_data;
    const size = Number(row.file_size);
    const range = req.headers.range;
    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.original_name)}`);
    res.setHeader('Accept-Ranges', 'bytes');
    if (adminMode) {
  res.setHeader('Cache-Control', 'private, no-store');
} else {
  res.setHeader('Cache-Control', 'public, max-age=3600');
}
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) return res.status(416).set('Content-Range', `bytes */${size}`).end();
      let start = match[1] ? Number(match[1]) : 0;
      let end = match[2] ? Number(match[2]) : size - 1;
      if (!match[1] && match[2]) start = Math.max(0, size - Number(match[2]));
      end = Math.min(end, size - 1);
      if (start > end || start >= size) return res.status(416).set('Content-Range', `bytes */${size}`).end();
      const chunk = buffer.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
      res.setHeader('Content-Length', chunk.length);
      return Readable.from(chunk).pipe(res);
    }
    res.setHeader('Content-Length', buffer.length);
    return Readable.from(buffer).pipe(res);
  } catch (error) { next(error); }
}

export function getPublicMediaContent(req, res, next) { return sendAsset(req, res, next, false); }
export function getAdminMediaContent(req, res, next) { return sendAsset(req, res, next, true); }

export async function getPublicMediaGalleries(req, res, next) {
  try {
    const result = await query(`
      SELECT g.id,g.gallery_name,g.description,g.category,
        COUNT(a.id)::int AS media_count,
        COUNT(a.id) FILTER (WHERE a.media_type='IMAGE')::int AS image_count,
        COUNT(a.id) FILTER (WHERE a.media_type='VIDEO')::int AS video_count
      FROM media_galleries g
      JOIN media_gallery_items gi ON gi.gallery_id=g.id
      JOIN media_assets a ON a.id=gi.media_id AND a.is_active=TRUE
      WHERE g.is_active=TRUE
      GROUP BY g.id ORDER BY g.created_at DESC;
    `);
    res.json({ success: true, galleries: result.rows });
  } catch (error) { next(error); }
}

export async function getPublicGalleryMedia(req, res, next) {
  try {
    const galleryId = validId(req.params.galleryId);
    if (!galleryId) return res.status(400).json({ message: 'Invalid gallery ID.' });
    const result = await query(`
      SELECT a.id,a.title,a.description,a.media_type,a.mime_type,a.original_name,a.file_size,a.created_at
      FROM media_galleries g
      JOIN media_gallery_items gi ON gi.gallery_id=g.id
      JOIN media_assets a ON a.id=gi.media_id
      WHERE g.id=$1 AND g.is_active=TRUE AND a.is_active=TRUE
      ORDER BY gi.display_order,gi.id DESC;
    `, [galleryId]);
    res.json({ success: true, assets: result.rows.map(publicAsset) });
  } catch (error) { next(error); }
}
