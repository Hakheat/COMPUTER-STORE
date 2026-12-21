import { BadRequestError } from '../../common/exceptions/app.error.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { cloudinaryAdapter } from '../../integrations/cloudinary/cloudinary.adapter.js';

export const uploadController = {
  async status(_req, res) {
    return sendSuccess(res, cloudinaryAdapter.getStatus());
  },

  async uploadImage(req, res) {
    const { image, folder } = req.body || {};
    if (!image || typeof image !== 'string' || !image.startsWith('data:image/')) {
      throw new BadRequestError('Please provide a valid base64 data:image/* string');
    }
    const uploaded = await cloudinaryAdapter.uploadImage({
      dataUri: image,
      folder: folder || 'electro-erp/products',
    });
    return sendSuccess(res, uploaded, 'Image uploaded to Cloudinary', 201);
  },
};
