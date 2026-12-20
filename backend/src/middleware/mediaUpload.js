import multer from 'multer';

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
];

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  if (!allowedMimeTypes.includes(file.mimetype)) {
    return callback(
      new Error(`Unsupported file type: ${file.originalname}`)
    );
  }

  callback(null, true);
};

export const uploadMedia = multer({
  storage,
  fileFilter,
  limits: {
    files: 20,
    fileSize: 20 * 1024 * 1024,
  },
});