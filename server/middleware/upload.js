import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

/**
 * Multipart parsing for image uploads.
 *
 * memoryStorage, not diskStorage: the buffer is streamed straight to
 * Cloudinary, so nothing ever touches Render's ephemeral filesystem and
 * there are no temp files to clean up. Safe because the size limit is small.
 */
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, file, cb) {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    cb(
      ApiError.badRequest(
        `Unsupported file type "${file.mimetype}". Use JPEG, PNG or WebP.`,
        { code: 'INVALID_FILE_TYPE' },
      ),
    );
  },
});

/**
 * Accepts one optional image on the given field.
 *
 * The upload is optional at this layer — a controller that requires an image
 * checks `req.file` itself, so the "no file" error reads as a validation
 * message rather than a multipart parsing failure.
 */
export const uploadSingleImage = (field = 'image') => upload.single(field);

/**
 * The mimetype in a multipart header is supplied by the client and trivially
 * spoofed. This re-checks the actual bytes, so a .exe renamed to .jpg is
 * rejected before it reaches storage.
 *
 * Magic numbers:
 *   JPEG  FF D8 FF
 *   PNG   89 50 4E 47
 *   WEBP  52 49 46 46 ....  57 45 42 50   ("RIFF" + "WEBP" at offset 8)
 */
export function verifyImageBytes(req, res, next) {
  if (!req.file?.buffer) return next();

  const b = req.file.buffer;
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isWebp =
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;

  if (!isJpeg && !isPng && !isWebp) {
    return next(
      ApiError.badRequest('That file is not a valid JPEG, PNG or WebP image.', {
        code: 'INVALID_FILE_CONTENT',
      }),
    );
  }

  next();
}
