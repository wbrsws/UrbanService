import multer from 'multer';

// IMPORTANT: Vercel Functions default request-body limit is 4.5 MB.
// Keep each file at 4 MB and the complete multipart request below 4.5 MB
// unless the Vercel project is eligible for and configured for the 20 MiB beta.
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
]);

export const uploadMedia = multer({
  storage: multer.memoryStorage(),
  limits: { files: 20, fileSize: MAX_FILE_SIZE },
  fileFilter(req, file, callback) {
    if (!ALLOWED.has(file.mimetype)) {
      return callback(new Error(`Unsupported media type: ${file.mimetype}`));
    }
    callback(null, true);
  },
});
