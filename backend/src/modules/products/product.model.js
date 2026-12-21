export function formatProduct(product, extras = {}) {
  return {
    ...product,
    effectivePrice: product.discountPrice ?? product.sellingPrice,
    ...extras,
  };
}
