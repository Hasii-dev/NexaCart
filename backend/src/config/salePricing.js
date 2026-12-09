export function salePriceExpression(productAlias = "p", saleAlias = "sale") {
  return `CASE
    WHEN ${saleAlias}.id IS NULL THEN NULL
    ELSE GREATEST(
      0::numeric,
      ${productAlias}.price - CASE
        WHEN ${saleAlias}.discount_type = 'percentage'
          THEN ROUND(${productAlias}.price * ${saleAlias}.discount_value / 100, 2)
        ELSE ${saleAlias}.discount_value
      END
    )
  END`;
}

export function saleDiscountAmountExpression(productAlias = "p", saleAlias = "sale") {
  return `CASE
    WHEN ${saleAlias}.id IS NULL THEN 0::numeric
    ELSE ${productAlias}.price - ${salePriceExpression(productAlias, saleAlias)}
  END`;
}

export const activeSaleJoin = `
  LEFT JOIN LATERAL (
    SELECT s.id, s.name, s.description, s.discount_type, s.discount_value,
           s.ends_at, s.banner_image_url, s.is_featured
    FROM sales s
    WHERE s.is_active = TRUE
      AND s.starts_at <= CURRENT_TIMESTAMP
      AND s.ends_at > CURRENT_TIMESTAMP
      AND (
        s.all_products = TRUE
        OR EXISTS (
          SELECT 1 FROM sale_products sp
          WHERE sp.sale_id = s.id AND sp.product_id = p.id
        )
      )
    ORDER BY s.is_featured DESC, s.ends_at ASC, s.id ASC
    LIMIT 1
  ) sale ON TRUE
`;
