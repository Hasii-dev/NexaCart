
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Heart,
  ShoppingBag,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from "lucide-react";

import { removeFromWishlist } from "../redux/wishlistSlice";
import { addToCart } from "../redux/cartSlice";
import { resolveImageUrl } from "../config/api";
import ProductPrice from "../components/ProductPrice";

function Wishlist() {
  const dispatch = useDispatch();

  const wishlistItems = useSelector(
    (state) => state.wishlist.items
  );

  return (
    <main className="wishlist-page">

      {/* Wishlist Hero */}
      <section className="wishlist-hero">
        <div className="wishlist-hero-content">
          <span className="wishlist-eyebrow">
            <Sparkles size={14} />
            YOUR PERSONAL COLLECTION
          </span>

          <h1>
            Favourites,
            <br />
            <em>beautifully</em> saved.
          </h1>

          <p>
            The fragrances you love, collected in one
            special place. Your next signature scent
            might be waiting here.
          </p>

          <span className="wishlist-count-label">
            {wishlistItems.length} SAVED FRAGRANCES
          </span>
        </div>

        <div className="wishlist-hero-decoration">
          <Heart size={100} strokeWidth={0.7} />
          <span>NEXACART</span>
        </div>
      </section>

      {/* Wishlist Content */}
      <section className="wishlist-content">

        <div className="wishlist-topbar">
          <div>
            <span className="wishlist-section-label">
              YOUR SELECTION
            </span>

            <h2>My Wishlist</h2>
          </div>

          <Link to="/" className="wishlist-back-link">
            <ArrowLeft size={16} />
            Continue Shopping
          </Link>
        </div>

        {wishlistItems.length === 0 ? (
          <div className="wishlist-empty">

            <div className="wishlist-empty-icon">
              <Heart size={38} strokeWidth={1} />
            </div>

            <span className="wishlist-section-label">
              NOTHING SAVED YET
            </span>

            <h2>Your collection awaits.</h2>

            <p>
              Explore our fragrance collection and save
              the scents that speak to you.
            </p>

            <Link to="/" className="wishlist-explore-button">
              EXPLORE FRAGRANCES
              <ArrowRight size={17} />
            </Link>

          </div>
        ) : (
          <>
            <div className="wishlist-grid">

              {wishlistItems.map((product) => (
                <article
                  className="wishlist-card"
                  key={product.id}
                >
                  <div className="wishlist-card-image">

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

                    <button
                      className="wishlist-card-remove"
                      onClick={() =>
                        dispatch(removeFromWishlist(product.id))
                      }
                      aria-label={`Remove ${product.name} from wishlist`}
                      title="Remove from wishlist"
                    >
                      <Trash2 size={17} />
                    </button>

                    <span className="wishlist-saved-label">
                      <Heart size={12} fill="currentColor" />
                      SAVED
                    </span>

                  </div>

                  <div className="wishlist-card-info">

                    <span className="wishlist-product-category">
                      {product.category_name || "FRAGRANCE"}
                    </span>

                    <h3>{product.name}</h3>

                    <p className="wishlist-product-brand">
                      {product.brand}
                    </p>

                    <div className="wishlist-card-bottom">

                      <ProductPrice
                        price={product.price}
                        salePrice={product.sale_price}
                        discountType={product.discount_type}
                        discountValue={product.discount_value}
                        discountAmount={product.sale_discount_amount}
                      />

                      <button
                        className="wishlist-add-button"
                        onClick={() => dispatch(addToCart(product))}
                        disabled={product.stock < 1}
                      >
                        <ShoppingBag size={15} />
                        {product.stock < 1
                          ? "OUT OF STOCK"
                          : "ADD TO BAG"}
                      </button>

                    </div>

                  </div>
                </article>
              ))}

            </div>

            <div className="wishlist-bottom-note">
              <Heart size={17} />
              <p>
                A collection of fragrances chosen by you.
                Keep discovering something special.
              </p>
            </div>
          </>
        )}

      </section>

    </main>
  );
}

export default Wishlist;
