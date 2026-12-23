import crypto from 'node:crypto';
import { cloudinaryConfig } from '../../config/cloudinary.config.js';
import { ServiceUnavailableError } from '../../common/exceptions/app.error.js';

/**
 * Cloudinary Signed Image Upload Adapter.
 * Uses native fetch + SHA-1 signature. Never exposes API secret.
 */
export const cloudinaryAdapter = {
  isConfigured() {
    return Boolean(
      cloudinaryConfig.cloudName &&
      cloudinaryConfig.apiKey &&
      cloudinaryConfig.apiSecret
    );
  },

  getStatus() {
    return {
      configured: this.isConfigured(),
      cloudName: cloudinaryConfig.cloudName || null,
      folder: cloudinaryConfig.folder,
    };
  },

  async uploadImage({ dataUri, folder = cloudinaryConfig.folder }) {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableError('Cloudinary is not configured in backend/.env');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const targetFolder = String(folder || cloudinaryConfig.folder).replace(/[^a-zA-Z0-9/_-]/g, '');
    const paramsToSign = `folder=${targetFolder}&timestamp=${timestamp}${cloudinaryConfig.apiSecret}`;
    const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

    const form = new FormData();
    form.append('file', dataUri);
    form.append('api_key', cloudinaryConfig.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', targetFolder);
    form.append('signature', signature);

    const url = `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`;
    const res = await fetch(url, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: { message: `Invalid Cloudinary response (${res.status})` } };
    }

    if (!res.ok || data.error) {
      throw new Error(data?.error?.message || `Cloudinary upload failed (${res.status})`);
    }

    return {
      url: data.secure_url,
      publicId: data.public_id,
      width: data.width,
      height: data.height,
      format: data.format,
    };
  },
};
