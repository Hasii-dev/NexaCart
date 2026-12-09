
import { useCallback, useEffect, useState } from "react";
import { Star, MessageCircle, Send, Sparkles } from "lucide-react";
import { API_URL } from "../config/api";
import { customerFetch, getCustomerProfile } from "../utils/customerAuth";


function ProductReviews({ productId }) {
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchReviews = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_URL}/reviews/${productId}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load reviews.");
      }

      setReviews(data.reviews || []);
      setAverageRating(Number(data.averageRating) || 0);
      setTotalReviews(Number(data.totalReviews) || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    // This effect synchronizes the review view with the selected product.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReviews();
  }, [fetchReviews]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      try {
        await getCustomerProfile();
      } catch {
        setError("Please log in to submit a review.");
        setSubmitting(false);
        return;
      }

      const response = await customerFetch("/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          product_id: Number(productId),
          rating,
          comment,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setError("Please log in to submit a review.");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Review submission failed.");
      }

      setMessage("Thank you! Your review was submitted.");
      setComment("");
      setRating(5);

      setLoading(true);
      await fetchReviews();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="product-reviews">

      <div className="reviews-heading">
        <span className="reviews-eyebrow">
          <Sparkles size={14} />
          REAL EXPERIENCES
        </span>

        <h2>Words from our customers</h2>

        <p>
          Every fragrance has a story. Discover what
          our customers think about theirs.
        </p>
      </div>

      <div className="reviews-summary">
        <div className="reviews-average">
          <strong>{averageRating.toFixed(1)}</strong>

          <div className="reviews-average-stars">
            {Array.from({ length: 5 }, (_, index) => (
              <Star
                key={index}
                size={18}
                fill={index < Math.round(averageRating) ? "#b18a54" : "none"}
                color="#b18a54"
              />
            ))}
          </div>

          <span>BASED ON {totalReviews} REVIEWS</span>
        </div>

        <div className="reviews-summary-divider" />

        <div className="reviews-summary-message">
          <MessageCircle size={25} />
          <p>
            Your experience matters. Share your thoughts
            and help others find their signature scent.
          </p>
        </div>
      </div>

      {loading && (
        <p className="reviews-loading">
          Loading customer experiences...
        </p>
      )}

      {error && (
        <p className="error-message">{error}</p>
      )}

      {!loading && (
        <div className="reviews-list">

          {reviews.length === 0 ? (
            <div className="no-reviews">
              <MessageCircle size={30} />
              <h3>Be the first to share.</h3>
              <p>
                No reviews yet. Tell us what you think
                about this fragrance.
              </p>
            </div>
          ) : (
            reviews.map((review) => (
              <article className="review-card" key={review.id}>

                <div className="review-card-top">
                  <div className="review-customer">
                    <span className="review-avatar">
                      {review.customer_name?.charAt(0)?.toUpperCase() || "C"}
                    </span>

                    <div>
                      <strong>{review.customer_name}</strong>
                      <small>
                        {new Date(review.created_at).toLocaleDateString("en-PK")}
                      </small>
                    </div>
                  </div>

                  <div className="review-stars">
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={15}
                        fill={index < review.rating ? "#b18a54" : "none"}
                        color="#b18a54"
                      />
                    ))}
                  </div>
                </div>

                <p className="review-comment">
                  “{review.comment}”
                </p>

              </article>
            ))
          )}

        </div>
      )}

      <form className="review-form" onSubmit={handleSubmit}>

        <div className="review-form-heading">
          <span className="reviews-eyebrow">
            SHARE YOUR EXPERIENCE
          </span>

          <h3>Write a Review</h3>

          <p>
            We'd love to hear what you think about this fragrance.
          </p>
        </div>

        <label htmlFor="review-rating">YOUR RATING</label>

        <select
          id="review-rating"
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        >
          <option value={5}>5 Stars - Excellent</option>
          <option value={4}>4 Stars - Very Good</option>
          <option value={3}>3 Stars - Good</option>
          <option value={2}>2 Stars - Fair</option>
          <option value={1}>1 Star - Poor</option>
        </select>

        <label htmlFor="review-comment">YOUR REVIEW</label>

        <textarea
          id="review-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your fragrance experience..."
          rows={4}
          required
        />

        {message && (
          <p className="success-message">{message}</p>
        )}

        {error && (
          <p className="error-message">{error}</p>
        )}

        <button type="submit" disabled={submitting}>
          <Send size={16} />
          {submitting ? "SUBMITTING..." : "SUBMIT REVIEW"}
        </button>

      </form>

    </section>
  );
}

export default ProductReviews;
