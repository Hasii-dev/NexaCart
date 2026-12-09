import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../redux/cartSlice";
import { addToWishlist, removeFromWishlist } from "../redux/wishlistSlice";
import { resolveImageUrl } from "../config/api";
import ProductPrice from "./ProductPrice";

export default function ProductCard({ product, ratingInfo = null }) {
  const dispatch = useDispatch();
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const isWishlisted = wishlistItems.some(
    (item) => Number(item.id) === Number(product.id),
  );

  const handleWishlist = () => {
    if (isWishlisted) {
      dispatch(removeFromWishlist(product.id));
    } else {
      dispatch(addToWishlist(product));
    }
  };

  const averageRating = Number(
    ratingInfo?.averageRating ?? product.average_rating ?? 0,
  );
  const totalReviews = Number(
    ratingInfo?.totalReviews ?? product.total_reviews ?? 0,
  );
  const roundedStars = Math.max(0, Math.min(5, Math.round(averageRating)));

  return (
    <article className="product-card">
      <div className="product-image">
        <button
          type="button"
          className={`wishlist-button ${isWishlisted ? "wishlist-active" : ""}`}
          onClick={handleWishlist}
          aria-label="Add or remove from wishlist"
        >
          <Heart
            size={21}
            fill={isWishlisted ? "#c49a6c" : "none"}
            color="#c49a6c"
          />
        </button>

        <Link to={`/products/${product.id}`} className="product-image-link">
          <img
            src={
              resolveImageUrl(product.image_url) ||
              "https://placehold.co/600x600?text=Perfume"
            }
            alt={product.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = "https://placehold.co/600x600?text=Perfume";
            }}
          />
        </Link>

        {product.is_featured && <span className="featured-tag">FEATURED</span>}
      </div>

      <div className="product-info">
        <span className="product-category">
          {product.category_name || "Fragrance"}
        </span>

        <h3>
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>

        <p className="product-brand">{product.brand}</p>

        <div className="product-card-rating">
          <span className="rating-stars">
            {"★".repeat(roundedStars)}
            {"☆".repeat(5 - roundedStars)}
          </span>

          <span className="rating-number">
            {averageRating.toFixed(1)} ({totalReviews} reviews)
          </span>
        </div>

        <div className="product-bottom">
          <ProductPrice
            price={product.price}
            salePrice={product.sale_price}
            discountType={product.discount_type}
            discountValue={product.discount_value}
            discountAmount={product.sale_discount_amount}
          />

          <button
            type="button"
            className="add-button"
            onClick={() => dispatch(addToCart(product))}
            disabled={Number(product.stock) < 1}
          >
            {Number(product.stock) < 1 ? "OUT OF STOCK" : "ADD +"}
          </button>
        </div>

        <Link to={`/products/${product.id}`} className="view-details-link">
          View Details &amp; Reviews →
        </Link>
      </div>
    </article>
  );
}
