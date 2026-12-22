export function formatProduct(product, extras = {}) {
  return {
    ...product,
    effectivePrice: Number(product.discountPrice) > 0 ? Number(product.discountPrice) : Number(product.sellingPrice),
    ...extras,
  };
}
