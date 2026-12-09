import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ShoppingBag,
  Sparkles,
  PackageCheck,
  Heart,
} from "lucide-react";
import { useDispatch } from "react-redux";
import { addToCart } from "../redux/cartSlice";
import { addToWishlist, removeFromWishlist } from "../redux/wishlistSlice";
import { useSelector } from "react-redux";
import ProductReviews from "../components/ProductReviews";
import ProductRecommendationsSection from "../components/ProductRecommendationsSection";
import { API_URL, resolveImageUrl } from "../config/api";
import ProductPrice from "../components/ProductPrice";
import SaleCountdown from "../components/SaleCountdown";
import { buildRatingsMap, dedupeProducts } from "../utils/productFilters";
import { recordGuestProductView } from "../utils/recentlyViewed";
import { customerFetch } from "../utils/customerAuth";


function ProductDetails() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const isWishlisted = useSelector((state) => state.wishlist.items.some((item) => Number(item.id) === Number(id)));

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [productRatings, setProductRatings] = useState([]);
  const [recsState, setRecsState] = useState({
    productId: null,
    youMayAlsoLike: [],
    frequentlyBoughtTogether: [],
    error: "",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/reviews`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data?.ratings) {
          setProductRatings(data.ratings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/products/${id}`, {
          signal: controller.signal,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Product not found.");
        }

        if (!active) return;

        setProduct(data.product);
          customerFetch("/customer/recently-viewed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ product_id: data.product.id }),
          })
            .then((response) => {
              if (!response.ok) recordGuestProductView(data.product.id);
            })
            .catch(() => recordGuestProductView(data.product.id));
      } catch (err) {
        if (err.name === "AbortError") return;
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProduct();

    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch(`${API_URL}/products/${id}/recommendations`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Could not load recommendations.");
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        setRecsState({
          productId: String(id),
          youMayAlsoLike: dedupeProducts(data.you_may_also_like || [], {
            excludeId: id,
            limit: 8,
          }),
          frequentlyBoughtTogether: dedupeProducts(
            data.frequently_bought_together || [],
            { excludeId: id, limit: 8 },
          ),
          error: "",
        });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (active) {
          setRecsState({
            productId: String(id),
            youMayAlsoLike: [],
            frequentlyBoughtTogether: [],
            error: err.message || "Could not load recommendations.",
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);

  const isCurrentRecs = recsState.productId === String(id);
  const recsLoading = !isCurrentRecs;
  const youMayAlsoLike = isCurrentRecs ? recsState.youMayAlsoLike : [];
  const frequentlyBoughtTogether = isCurrentRecs
    ? recsState.frequentlyBoughtTogether
    : [];
  const recsError = isCurrentRecs ? recsState.error : "";
  const ratingsByProductId = useMemo(
    () => buildRatingsMap(productRatings),
    [productRatings],
  );

  if (loading) {
    return (
      <div className="product-details-message">
        <Sparkles size={25} />
        <p>Discovering your fragrance...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="product-details-message">
        <h2>Fragrance unavailable</h2>
        <p>{error || "Product not found."}</p>
        <Link to="/">Return to Shop</Link>
      </div>
    );
  }

  return (
    <main className="product-details-page">

      <div className="details-top-navigation">
        <Link to="/" className="back-to-home">
          <ArrowLeft size={16} />
          BACK TO COLLECTION
        </Link>
        <span>NEXACART / FRAGRANCES / {product.name}</span>
      </div>

      <section className="product-details-content">

        <div className="product-details-image">
          <img
            src={
              resolveImageUrl(product.image_url) ||
              "https://placehold.co/600x600?text=Perfume"
            }
            alt={product.name}
            onError={(e) => {
              e.currentTarget.src =
                "https://placehold.co/600x600?text=Perfume";
            }}
          />

          <div className="details-image-caption">
            <Sparkles size={14} />
            THE NEXACART COLLECTION
          </div>
        </div>

        <div className="product-details-info">

          <span className="product-category">
            {product.category_name || "FRAGRANCE"}
          </span>

          <div className="details-title-line">
            <h1>{product.name}</h1>
            <button className="details-wishlist-button" type="button" aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"} onClick={() => dispatch(isWishlisted ? removeFromWishlist(product.id) : addToWishlist(product))}>
              <Heart size={22} fill={isWishlisted ? "currentColor" : "none"} />
            </button>
          </div>

          <p className="product-brand">
            {product.brand}
          </p>

          <div className="details-divider" />

          <span className="details-price-label">
            {product.sale_id ? "LIMITED-TIME SALE PRICE" : "OUR PRICE"}
          </span>

          <ProductPrice
            price={product.price}
            salePrice={product.sale_price}
            discountType={product.discount_type}
            discountValue={product.discount_value}
            discountAmount={product.sale_discount_amount}
            className="details-product-price"
          />
          {product.sale_id && <div className="details-sale-note"><span>{product.sale_name}</span><span>Ends in <SaleCountdown endsAt={product.sale_ends_at} /></span></div>}

          <p className="product-details-description">
            {product.description ||
              "Discover this beautiful fragrance, carefully selected for your collection."}
          </p>

          <div className="details-stock">
            <PackageCheck size={18} />
            <span>
              {product.stock > 0
                ? `${product.stock} items available`
                : "Currently out of stock"}
            </span>
          </div>

          <button
            className="add-button details-add-button"
            onClick={() => dispatch(addToCart(product))}
            disabled={product.stock < 1}
          >
            <ShoppingBag size={18} />
            {product.stock < 1 ? "OUT OF STOCK" : "ADD TO CART"}
          </button>

          <div className="details-trust-note">
            <Sparkles size={16} />
            <p>
              Find your signature scent with NexaCart.
            </p>
          </div>

        </div>
      </section>

      <ProductReviews productId={product.id} />

      <ProductRecommendationsSection
        id="frequently-bought-together"
        eyebrow="PERFECT PAIRINGS"
        title="Frequently Bought Together"
        subtitle="Fragrances often chosen together by our customers."
        products={frequentlyBoughtTogether}
        ratingsByProductId={ratingsByProductId}
        loading={false}
        error=""
        hideWhenEmpty
        variant="cream"
      />

      <ProductRecommendationsSection
        id="you-may-also-like"
        eyebrow="CURATED RECOMMENDATIONS"
        title="You May Also Like"
        subtitle="Explore complementary scents from this collection and house."
        products={youMayAlsoLike}
        ratingsByProductId={ratingsByProductId}
        loading={recsLoading}
        error={recsError}
        hideWhenEmpty={!recsError}
        variant={frequentlyBoughtTogether.length > 0 ? "white" : "cream"}
      />

    </main>
  );
}

export default ProductDetails;
