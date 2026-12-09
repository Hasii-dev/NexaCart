function formatPrice(value) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function ProductPrice({ price, salePrice, discountType, discountValue, discountAmount, className = "" }) {
  const originalPrice = Number(price) || 0;
  const discountedPrice = salePrice == null ? null : Number(salePrice);
  const onSale = discountedPrice != null && discountedPrice < originalPrice;

  if (!onSale) return <strong className={`product-price ${className}`}>{formatPrice(originalPrice)}</strong>;

  const badge = discountType === "percentage"
    ? `${Number(discountValue).toLocaleString("en-PK", { maximumFractionDigits: 2 })}% OFF`
    : `${formatPrice(discountAmount ?? originalPrice - discountedPrice)} OFF`;

  return (
    <div className={`product-price sale-product-price ${className}`}>
      <del>{formatPrice(originalPrice)}</del>
      <strong>{formatPrice(discountedPrice)}</strong>
      <span className="sale-discount-badge">{badge}</span>
    </div>
  );
}
