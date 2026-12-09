import ProductCard from "./ProductCard";

export default function ProductRecommendationsSection({
  id,
  eyebrow,
  title,
  subtitle,
  products = [],
  ratingsByProductId = null,
  loading = false,
  error = "",
  hideWhenEmpty = true,
  emptyMessage = "",
  variant = "cream",
}) {
  if (!loading && !error && products.length === 0 && hideWhenEmpty) {
    return null;
  }

  if (!loading && error && hideWhenEmpty) {
    return null;
  }

  return (
    <section
      id={id}
      className={`recommendations-section recommendations-section--${variant}`}
      aria-labelledby={id ? `${id}-heading` : undefined}
    >
      <div className="recommendations-inner">
        <div className="recommendations-heading">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2 id={id ? `${id}-heading` : undefined}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>

        {loading && (
          <p className="recommendations-status">Curating fragrances...</p>
        )}

        {!loading && error && (
          <p className="recommendations-status recommendations-error">{error}</p>
        )}

        {!loading && !error && products.length === 0 && !hideWhenEmpty && (
          <p className="recommendations-status">
            {emptyMessage || "No recommendations available right now."}
          </p>
        )}

        {!loading && !error && products.length > 0 && (
          <div className="recommendations-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                ratingInfo={ratingsByProductId?.get(Number(product.id)) || null}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
