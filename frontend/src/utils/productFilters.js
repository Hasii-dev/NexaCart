export function formatPkr(value) {
  return `Rs. ${new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 0,
  }).format(Math.round(Number(value) || 0))}`;
}

export function isProductOnSale(product) {
  if (!product || product.sale_id == null || product.sale_price == null) return false;
  return Number(product.sale_price) < Number(product.price);
}

export function getEffectivePrice(product) {
  if (isProductOnSale(product)) {
    return Number(product.sale_price);
  }
  return Number(product?.price) || 0;
}

export function buildRatingsMap(ratings = []) {
  const map = new Map();
  for (const item of ratings) {
    map.set(Number(item.product_id), {
      averageRating: Number(item.average_rating || 0),
      totalReviews: Number(item.total_reviews || 0),
    });
  }
  return map;
}

export function dedupeProducts(products = [], { excludeId = null, limit = 8 } = {}) {
  if (!Array.isArray(products)) return [];
  const seen = new Set();
  const result = [];
  const excluded = excludeId != null ? Number(excludeId) : null;

  for (const product of products) {
    if (!product) continue;
    const id = Number(product.id);
    if (!Number.isSafeInteger(id) || id < 1 || id === excluded || seen.has(id)) {
      continue;
    }
    seen.add(id);
    result.push(product);
    if (result.length >= limit) break;
  }

  return result;
}

