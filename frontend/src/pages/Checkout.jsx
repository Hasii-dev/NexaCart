
import { useContext, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { clearCart, syncCartPrices } from "../redux/cartSlice";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { API_URL } from "../config/api";
import { customerFetch, CustomerContext } from "../utils/customerAuth";
import ProductPrice from "../components/ProductPrice";


function Checkout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { customer, setCustomer, customerLoading } = useContext(CustomerContext);

  const cartItems = useSelector((state) => state.cart.items);
  const productIds = cartItems.map((item) => item.id).sort((a, b) => a - b).join(",");
  const cartPricingSignature = cartItems
    .map((item) => `${item.id}:${item.price}`)
    .sort()
    .join(",");

  const [formData, setFormData] = useState({
    customer_name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [priceNotice, setPriceNotice] = useState("");

  useEffect(() => {
    if (!customerLoading && !customer) {
      navigate("/login", {
        replace: true,
        state: { from: "/checkout" },
      });
    }
  }, [customer, customerLoading, navigate]);

  useEffect(() => {
    if (!productIds || customerLoading || !customer) return;
    let current = true;
    fetch(`${API_URL}/products/pricing?ids=${productIds}`)
      .then((response) => response.json())
      .then((data) => {
        if (!current || !data.success) return;
        const changed = data.products.some((product) => {
          const item = cartItems.find((entry) => Number(entry.id) === Number(product.id));
          const currentPrice = product.sale_id ? Number(product.sale_price) : Number(product.price);
          return item && Math.abs(Number(item.price) - currentPrice) >= 0.005;
        });
        dispatch(syncCartPrices(data.products));
        if (changed) setPriceNotice("Current promotions and prices have been refreshed. Review the updated total before placing your order.");
      })
      .catch(() => {});
    return () => { current = false; };
  }, [dispatch, productIds, cartItems, cartPricingSignature, customerLoading, customer]);

  const total = cartItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  const formatPrice = (price) =>
    Number(price).toLocaleString("en-PK", {
      style: "currency",
      currency: "PKR",
      maximumFractionDigits: 0,
    });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (customerLoading) {
      return;
    }

    if (!customer) {
      navigate("/login", {
        replace: true,
        state: { from: "/checkout" },
      });
      return;
    }

    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    try {
      setLoading(true);

      const response = await customerFetch("/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          items: cartItems.map((item) => ({
            product_id: item.id,
            quantity: item.quantity,
            expected_unit_price: Number(item.price),
          })),
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setCustomer(null);
        navigate("/login", {
          replace: true,
          state: { from: "/checkout" },
        });
        return;
      }

      if (response.status === 409 && data.priceUpdates) {
        dispatch(syncCartPrices(data.priceUpdates));
        setPriceNotice(data.message || "Prices changed. Review the new total before placing your order.");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to place order.");
      }

      dispatch(clearCart());

      navigate("/order-success", {
        state: {
          order: data.order,
        },
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (customerLoading) {
    return (
      <div className="cart-empty">
        <h2>Checking your account</h2>
        <p>Please wait while we verify your session.</p>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="cart-empty">
        <h2>Sign in required</h2>
        <p>Redirecting you to sign in before checkout...</p>
        <Link to="/login" state={{ from: "/checkout" }}>
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="cart-empty">
        <h2>Your cart is empty</h2>
        <p>Add some fragrances before checkout.</p>
        <Link to="/">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <Link to="/cart" className="back-link">
        <ArrowLeft size={17} /> Back to Cart
      </Link>

      <h1>Secure Checkout</h1>
      <p className="checkout-subtitle">
        Complete your details to place your NexaCart order.
      </p>

      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <h2>Delivery Information</h2>

          <label>Full Name *</label>
          <input
            type="text"
            name="customer_name"
            value={formData.customer_name}
            onChange={handleChange}
            placeholder="Enter your full name"
            required
          />

          <label>Phone Number *</label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="03XXXXXXXXX"
            required
          />

          <label>Email Address</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="example@email.com"
          />

          <label>Delivery Address *</label>
          <textarea
            name="address"
            value={formData.address}
            onChange={handleChange}
            placeholder="House number, street, area..."
            rows="4"
            required
          />

          <label>City *</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
            placeholder="Enter your city"
            required
          />

          {priceNotice && <p className="price-update-message" role="status">{priceNotice}</p>}
          {error && (
            <p className="error-message">{error}</p>
          )}

          <button
            type="submit"
            className="checkout-button"
            disabled={loading}
          >
            {loading ? "PLACING ORDER..." : "PLACE ORDER"}
          </button>
        </form>

        <div className="checkout-summary">
          <h2>Your Order</h2>

          {cartItems.map((item) => (
            <div className="checkout-item" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <p>Quantity: {item.quantity}</p>
              </div>

              <ProductPrice
                price={Number(item.original_price ?? item.price) * item.quantity}
                salePrice={item.sale_id ? Number(item.price) * item.quantity : null}
                discountType={item.discount_type}
                discountValue={item.discount_value}
                discountAmount={Number(item.sale_discount_amount || 0) * item.quantity}
                className="checkout-product-price"
              />
            </div>
          ))}

          <div className="summary-total">
            <span>Total</span>
            <strong>{formatPrice(total)}</strong>
          </div>

          {cartItems.some((item) => Number(item.original_price ?? item.price) > Number(item.price)) && (
            <p className="checkout-savings">You save {formatPrice(cartItems.reduce((sum, item) => sum + Math.max(0, Number(item.original_price ?? item.price) - Number(item.price)) * item.quantity, 0))}</p>
          )}

          <p className="payment-note">
            Payment method: Cash on Delivery
          </p>
        </div>
      </div>
    </div>
  );
}

export default Checkout;
