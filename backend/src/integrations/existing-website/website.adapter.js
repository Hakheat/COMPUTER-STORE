/**
 * Existing Website integration compatibility bridge.
 * Preserves legacy URL slugs and maps catalog payloads cleanly.
 */
export const existingWebsiteAdapter = {
  name: 'existing-website-adapter',
  mode: process.env.EXISTING_WEBSITE_URL ? 'configured' : 'mock-ready',

  mapProductForStorefront(product) {
    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      nameKm: product.nameKm,
      price: Number(product.discountPrice) > 0 ? Number(product.discountPrice) : Number(product.sellingPrice),
      originalPrice: product.sellingPrice,
      featured: Boolean(product.featured),
      images: product.images || [],
      condition: product.condition,
      warrantyMonths: product.warrantyMonths,
    };
  },
};
