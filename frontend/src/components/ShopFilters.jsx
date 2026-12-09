import { useEffect, useState } from "react";
import { ChevronDown, SlidersHorizontal, Star, X } from "lucide-react";
import { formatPkr } from "../utils/productFilters";

function FilterSection({ title, defaultOpen = true, badge = null, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`filter-group${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="filter-group-toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="filter-group-title">
          {title}
          {badge != null && badge > 0 && <span className="filter-group-badge">{badge}</span>}
        </span>
        <ChevronDown size={16} className="filter-group-chevron" aria-hidden="true" />
      </button>
      {open && <div className="filter-group-body">{children}</div>}
    </section>
  );
}

export function ActiveFilterChips({
  chips,
  onClearAll,
}) {
  if (!chips.length) return null;

  return (
    <div className="active-filters-bar" aria-label="Active filters">
      <div className="active-filters-list">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            className="active-filter-chip"
            onClick={chip.onRemove}
            aria-label={`Remove filter ${chip.label}`}
          >
            <span>{chip.label}</span>
            <X size={13} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button type="button" className="clear-filters-link" onClick={onClearAll}>
        Clear All Filters
      </button>
    </div>
  );
}

export default function ShopFilters({
  mobileOpen,
  onCloseMobile,
  priceBounds,
  priceRange,
  onPriceChange,
  categoryOptions,
  selectedCategories,
  onToggleCategory,
  brandOptions,
  selectedBrands,
  onToggleBrand,
  fragranceTypeOptions,
  selectedFragranceTypes,
  onToggleFragranceType,
  concentrationOptions,
  selectedConcentrations,
  onToggleConcentration,
  scentFamilyOptions,
  selectedScentFamilies,
  onToggleScentFamily,
  ratingOptions,
  minRating,
  onSelectRating,
  availabilityCounts,
  selectedAvailability,
  onToggleAvailability,
  discountCounts,
  selectedDiscounts,
  onToggleDiscount,
  activeFilterCount,
  matchingCount,
  onClearAll,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const span = Math.max(1, priceBounds.max - priceBounds.min);
  const minPercent = Math.max(0, Math.min(100, ((priceRange[0] - priceBounds.min) / span) * 100));
  const maxPercent = Math.max(0, Math.min(100, ((priceRange[1] - priceBounds.min) / span) * 100));
  const hasPriceSpan = priceBounds.max > priceBounds.min;
  const priceChanged = hasPriceSpan && (priceRange[0] > priceBounds.min || priceRange[1] < priceBounds.max);

  const handleMinInput = (rawValue) => {
    if (rawValue === "") {
      onPriceChange([priceBounds.min, priceRange[1]]);
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(priceBounds.min, Math.min(parsed, priceRange[1]));
    onPriceChange([clamped, priceRange[1]]);
  };

  const handleMaxInput = (rawValue) => {
    if (rawValue === "") {
      onPriceChange([priceRange[0], priceBounds.max]);
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(priceBounds.max, Math.max(parsed, priceRange[0]));
    onPriceChange([priceRange[0], clamped]);
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="shop-filters-backdrop"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}

      <aside
        id="shop-filters-panel"
        className={`shop-filters-panel${mobileOpen ? " is-mobile-open" : ""}`}
        aria-label="Product filters"
      >
        <div className="filters-panel-header">
          <div className="filters-panel-title">
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>FILTERS</span>
            {activeFilterCount > 0 && (
              <span className="filters-count-pill">{activeFilterCount}</span>
            )}
          </div>

          <div className="filters-panel-actions">
            {activeFilterCount > 0 && (
              <button type="button" className="filters-clear-btn" onClick={onClearAll}>
                Clear all
              </button>
            )}
            <button
              type="button"
              className="filters-close-btn"
              onClick={onCloseMobile}
              aria-label="Close filters"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="filters-panel-scroll">
          {/* A. Price Range */}
          <FilterSection title="Price Range" badge={priceChanged ? 1 : 0}>
            <div className="price-range-readout">
              <span>{formatPkr(priceRange[0])}</span>
              <span className="price-range-dash">—</span>
              <span>{formatPkr(priceRange[1])}</span>
            </div>

            {hasPriceSpan && (
              <div className="price-slider-wrap">
                <div className="price-slider-track" />
                <div
                  className="price-slider-fill"
                  style={{ left: `${minPercent}%`, width: `${Math.max(0, maxPercent - minPercent)}%` }}
                />
                <input
                  type="range"
                  className="price-range-input price-range-input-min"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  value={priceRange[0]}
                  aria-label="Minimum price slider"
                  onChange={(e) => {
                    const nextMin = Math.min(Number(e.target.value), priceRange[1]);
                    onPriceChange([nextMin, priceRange[1]]);
                  }}
                />
                <input
                  type="range"
                  className="price-range-input price-range-input-max"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  value={priceRange[1]}
                  aria-label="Maximum price slider"
                  onChange={(e) => {
                    const nextMax = Math.max(Number(e.target.value), priceRange[0]);
                    onPriceChange([priceRange[0], nextMax]);
                  }}
                />
              </div>
            )}

            <div className="price-inputs-row">
              <label className="price-number-field">
                <span>Min (Rs.)</span>
                <input
                  type="number"
                  min={priceBounds.min}
                  max={priceRange[1]}
                  value={priceRange[0]}
                  onChange={(e) => handleMinInput(e.target.value)}
                />
              </label>
              <label className="price-number-field">
                <span>Max (Rs.)</span>
                <input
                  type="number"
                  min={priceRange[0]}
                  max={priceBounds.max}
                  value={priceRange[1]}
                  onChange={(e) => handleMaxInput(e.target.value)}
                />
              </label>
            </div>
          </FilterSection>

          {/* B. Category */}
          {categoryOptions.length > 0 && (
            <FilterSection title="Category" badge={selectedCategories.length}>
              <div className="filter-options-list">
                {categoryOptions.map((cat) => {
                  const checked = selectedCategories.includes(cat.name);
                  return (
                    <label key={cat.name} className={`filter-option-row${checked ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleCategory(cat.name)}
                      />
                      <span className="filter-option-label">{cat.name}</span>
                      <span className="filter-option-count">{cat.count}</span>
                    </label>
                  );
                })}
              </div>
            </FilterSection>
          )}

          {/* C. Brand */}
          {brandOptions.length > 0 && (
            <FilterSection title="Brand" badge={selectedBrands.length}>
              <div className="filter-options-list">
                {brandOptions.map((brand) => {
                  const checked = selectedBrands.includes(brand.name);
                  return (
                    <label key={brand.name} className={`filter-option-row${checked ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleBrand(brand.name)}
                      />
                      <span className="filter-option-label">{brand.name}</span>
                      <span className="filter-option-count">{brand.count}</span>
                    </label>
                  );
                })}
              </div>
            </FilterSection>
          )}

          {/* D. Fragrance Type (only rendered if real fragrance_type data exists) */}
          {fragranceTypeOptions.length > 0 && (
            <FilterSection title="Fragrance Type" badge={selectedFragranceTypes.length}>
              <div className="filter-options-list">
                {fragranceTypeOptions.map((item) => {
                  const checked = selectedFragranceTypes.includes(item.name);
                  return (
                    <label key={item.name} className={`filter-option-row${checked ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleFragranceType(item.name)}
                      />
                      <span className="filter-option-label">{item.name}</span>
                      <span className="filter-option-count">{item.count}</span>
                    </label>
                  );
                })}
              </div>
            </FilterSection>
          )}

          {/* H. Perfume Concentration */}
          {concentrationOptions.length > 0 && (
            <FilterSection title="Perfume Concentration" badge={selectedConcentrations.length}>
              <div className="filter-options-list">
                {concentrationOptions.map((item) => {
                  const checked = selectedConcentrations.includes(item.name);
                  return (
                    <label key={item.name} className={`filter-option-row${checked ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleConcentration(item.name)}
                      />
                      <span className="filter-option-label">{item.name}</span>
                      <span className="filter-option-count">{item.count}</span>
                    </label>
                  );
                })}
              </div>
            </FilterSection>
          )}

          {/* I. Scent Family */}
          {scentFamilyOptions.length > 0 && (
            <FilterSection title="Scent Family" badge={selectedScentFamilies.length}>
              <div className="filter-options-list">
                {scentFamilyOptions.map((item) => {
                  const checked = selectedScentFamilies.includes(item.name);
                  return (
                    <label key={item.name} className={`filter-option-row${checked ? " is-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleScentFamily(item.name)}
                      />
                      <span className="filter-option-label">{item.name}</span>
                      <span className="filter-option-count">{item.count}</span>
                    </label>
                  );
                })}
              </div>
            </FilterSection>
          )}
          <FilterSection title="Customer Ratings" badge={minRating ? 1 : 0}>
            <div className="filter-options-list">
              {ratingOptions.map((opt) => {
                const selected = minRating === opt.threshold;
                return (
                  <button
                    key={opt.threshold}
                    type="button"
                    className={`filter-rating-btn${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => onSelectRating(selected ? null : opt.threshold)}
                  >
                    <span className="filter-rating-stars" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, idx) => (
                        <Star
                          key={idx}
                          size={13}
                          fill={idx < opt.threshold ? "#b18a54" : "none"}
                          color="#b18a54"
                        />
                      ))}
                    </span>
                    <span className="filter-option-label">{opt.threshold} stars &amp; above</span>
                    <span className="filter-option-count">{opt.count}</span>
                  </button>
                );
              })}
            </div>
          </FilterSection>

          {/* F. Availability */}
          <FilterSection title="Availability" badge={selectedAvailability.length}>
            <div className="filter-options-list">
              <label className={`filter-option-row${selectedAvailability.includes("in-stock") ? " is-selected" : ""}`}>
                <input
                  type="checkbox"
                  checked={selectedAvailability.includes("in-stock")}
                  onChange={() => onToggleAvailability("in-stock")}
                />
                <span className="filter-option-label">In stock</span>
                <span className="filter-option-count">{availabilityCounts.inStock}</span>
              </label>
              <label className={`filter-option-row${selectedAvailability.includes("out-of-stock") ? " is-selected" : ""}`}>
                <input
                  type="checkbox"
                  checked={selectedAvailability.includes("out-of-stock")}
                  onChange={() => onToggleAvailability("out-of-stock")}
                />
                <span className="filter-option-label">Out of stock</span>
                <span className="filter-option-count">{availabilityCounts.outOfStock}</span>
              </label>
            </div>
          </FilterSection>

          {/* G. Discounts */}
          <FilterSection title="Discounts" badge={selectedDiscounts.length}>
            <div className="filter-options-list">
              <label className={`filter-option-row${selectedDiscounts.includes("on-sale") ? " is-selected" : ""}`}>
                <input
                  type="checkbox"
                  checked={selectedDiscounts.includes("on-sale")}
                  onChange={() => onToggleDiscount("on-sale")}
                />
                <span className="filter-option-label">On sale</span>
                <span className="filter-option-count">{discountCounts.onSale}</span>
              </label>
              <label className={`filter-option-row${selectedDiscounts.includes("regular") ? " is-selected" : ""}`}>
                <input
                  type="checkbox"
                  checked={selectedDiscounts.includes("regular")}
                  onChange={() => onToggleDiscount("regular")}
                />
                <span className="filter-option-label">Regular price</span>
                <span className="filter-option-count">{discountCounts.regular}</span>
              </label>
            </div>
          </FilterSection>
        </div>

        <div className="filters-mobile-footer">
          <button type="button" className="filters-mobile-clear" onClick={onClearAll}>
            Clear All
          </button>
          <button type="button" className="filters-mobile-apply" onClick={onCloseMobile}>
            Show {matchingCount} {matchingCount === 1 ? "Fragrance" : "Fragrances"}
          </button>
        </div>
      </aside>
    </>
  );
}
