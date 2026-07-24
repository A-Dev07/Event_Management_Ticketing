import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

/**
 * Image storage.
 *
 * Cloudinary rather than the local filesystem because Render's disk is
 * ephemeral — anything written to server/uploads/ disappears on the next
 * restart or deploy, silently losing every event image.
 *
 * When unconfigured this returns deterministic placeholder URLs so the
 * whole upload path stays testable without an account. The boot banner
 * shows `cloudinary:stub` in that case.
 */

let configured = false;

function configure() {
  if (configured || !env.cloudinaryEnabled) return;
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

/**
 * Uploads an in-memory buffer.
 *
 * @param {Buffer} buffer
 * @param {object} [options]
 * @param {string} [options.folder]
 * @returns {Promise<{url: string, publicId: string|null, stubbed?: boolean}>}
 */
export function uploadImage(buffer, { folder = 'eventhub/events' } = {}) {
  if (!env.cloudinaryEnabled) {
    // Deterministic per-upload so different events get different pictures
    // in development instead of all sharing one placeholder.
    const seed = Math.random().toString(36).slice(2, 10);
    return Promise.resolve({
      url: `https://picsum.photos/seed/${seed}/1200/675`,
      publicId: null,
      stubbed: true,
    });
  }

  configure();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        // Normalise wildly different source images to one aspect ratio,
        // and let Cloudinary pick the best format/quality per browser.
        transformation: [
          { width: 1200, height: 675, crop: 'fill', gravity: 'auto' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error) return reject(new Error(`Cloudinary upload failed: ${error.message}`));
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );

    stream.end(buffer);
  });
}

/**
 * Deletes a previously uploaded asset.
 *
 * Never throws: a failed cleanup must not fail the update that triggered it.
 * The worst outcome is an orphaned file, which is cheaper than a 500 on an
 * otherwise successful edit.
 */
export async function deleteImage(publicId) {
  if (!publicId || !env.cloudinaryEnabled) return { deleted: false };

  configure();

  try {
    await cloudinary.uploader.destroy(publicId);
    return { deleted: true };
  } catch (err) {
    console.error(`✖ Cloudinary delete failed for ${publicId}: ${err.message}`);
    return { deleted: false, error: err.message };
  }
}
