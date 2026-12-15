import multer from 'multer';
import path from 'path';
import { ApiError } from './errorHandler.js';

const ALLOWED_EXTENSIONS = new Set(['.xlsx', '.xls', '.csv']);

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new ApiError(400, 'Invalid file type. Only .xlsx, .xls, and .csv files are supported.')
    );
  }
  cb(null, true);
}

export const uploadSpreadsheet = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});
