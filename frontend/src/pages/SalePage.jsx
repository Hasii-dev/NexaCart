import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Snowflake, Sparkles } from "lucide-react";
import { API_URL, resolveImageUrl } from "../config/api";
import SaleCountdown from "../components/SaleCountdown";
import SaleProductCard from "../components/SaleProductCard";

function SaleEventBanner({ sale }) {
  const productImage = sale.products?.find((product) => product.image_url)?.image_url;
  const campaignImage = sale.banner_image_url ? resolveImageUrl(sale.banner_image_url) : "";
  const resolvedProductImage = productImage ? resolveImageUrl(productImage) : "";
  const [artwork, setArtwork] = useState(() => ({
    src: campaignImage || resolvedProductImage,
    kind: campaignImage ? "campaign" : "product",
  }));

  const handleArtworkError = () => {
    if (artwork.kind === "campaign" && resolvedProductImage && resolvedProductImage !== artwork.src) {
      setArtwork({ src: resolvedProductImage, kind: "product" });
      return;
    }
    setArtwork({ src: "", kind: "fallback" });
  };

  return (
    <div className="sale-event-banner">
      <Snowflake className="sale-banner-flake sale-banner-flake-one" aria-hidden="true" />
      <Snowflake className="sale-banner-flake sale-banner-flake-two" aria-hidden="true" />
      <div className="sale-event-banner-copy">
        <span className="sale-banner-kicker"><Sparkles size={13} /> {sale.is_featured ? "FEATURED OFFER" : "THE SEASONAL EDIT"}</span>
        <h2>{sale.name}</h2>
        {sale.description && <p>{sale.description}</p>}
        <div className="sale-banner-offer">
          {sale.discount_type === "percentage"
            ? <><strong>{Number(sale.discount_value).toLocaleString("en-PK", { maximumFractionDigits: 2 })}%</strong><span>OFF<br />SELECT FRAGRANCES</span></>
            : <><strong>PKR {Number(sale.discount_value).toLocaleString("en-PK", { maximumFractionDigits: 2 })}</strong><span>OFF<br />EACH FRAGRANCE</span></>}
        </div>
        <a className="sale-banner-button" href={`#sale-products-${sale.id}`}>
          SHOP SALE <ArrowRight size={16} />
        </a>
        <div className="sale-event-meta">
          <span>{sale.product_count} {Number(sale.product_count) === 1 ? "fragrance" : "fragrances"}</span>
          <span>ENDS IN <SaleCountdown endsAt={sale.ends_at} /></span>
        </div>
      </div>
      <div className="sale-event-artwork" aria-label={artwork.src ? `Fragrance image for ${sale.name}` : undefined}>
        <div className="sale-banner-orbit" aria-hidden="true" />
        {!artwork.src && (
          <div className="sale-banner-bottle-fallback" aria-hidden="true">
            <span className="sale-bottle-cap" />
            <span className="sale-bottle-neck" />
            <span className="sale-bottle-body"><i>N</i><small>NEXACART<br />PARFUM</small></span>
          </div>
        )}
        {artwork.src && (
          <img
            className={`sale-banner-image is-${artwork.kind}-image`}
            src={artwork.src}
            alt={`${sale.name} fragrance`}
            loading="lazy"
            decoding="async"
            onError={handleArtworkError}
          />
        )}
        <span className="sale-artwork-caption" aria-hidden="true">A MOMENT OF FRAGRANCE</span>
      </div>
    </div>
  );
}

export default function SalePage() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Current Offers | NexaCart";
    let current = true;
    fetch(`${API_URL}/sales/active`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load current offers.");
        if (current) setSales(data.sales || []);
      })
      .catch((err) => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  return (
    <main className="sale-page">
      <header className="sale-page-heading">
        <span className="eyebrow"><Sparkles size={14} /> THE NEXACART PRIVATE SALE</span>
        <h1>Rare scents.<br /><em>Exceptional offers.</em></h1>
        <p>Explore limited-time prices on fragrances chosen for your collection.</p>
      </header>
      {loading && <p className="sale-page-message">Gathering the current offers…</p>}
      {error && <p className="sale-page-message sale-page-error">{error}</p>}
      {!loading && !error && sales.length === 0 && (
        <section className="sale-page-empty">
          <Sparkles size={30} />
          <h2>No active offers right now</h2>
          <p>Our next fragrance event is being curated. Explore the full collection in the meantime.</p>
          <Link to="/" className="sale-page-link">SHOP THE COLLECTION <ArrowRight size={16} /></Link>
        </section>
      )}
      {sales.map((sale) => {
        return (
        <section className="sale-event" key={sale.id}>
          <SaleEventBanner sale={sale} />
          <div className="sale-event-products" id={`sale-products-${sale.id}`}>
            {sale.products.map((product) => <SaleProductCard key={product.id} product={product} />)}
          </div>
        </section>
        );
      })}
    </main>
  );
}
