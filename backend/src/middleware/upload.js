const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/apiError');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function createUploadMiddleware(folderName = 'foods') {
  const safeFolder = ['categories', 'foods', 'restaurants'].includes(folderName) ? folderName : 'foods';
  const uploadDir = path.resolve(__dirname, '../../uploads', safeFolder);
  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.png';
      const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
      cb(null, uniqueName);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: env.uploadMaxFileSizeBytes
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
        return cb(new ApiError(400, 'Only JPG, PNG, and WEBP images are allowed', 'INVALID_FILE_TYPE'));
      }
      cb(null, true);
    }
  });
}

module.exports = {
  createUploadMiddleware
};
