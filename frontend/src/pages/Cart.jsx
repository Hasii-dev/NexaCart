import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  increaseQuantity,
  decreaseQuantity,
  removeFromCart,
  syncCartPrices,
} from "../redux/cartSlice";
import { Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import { API_URL, resolveImageUrl } from "../config/api";
import ProductPrice from "../components/ProductPrice";

function Cart() {
  const dispatch = useDispatch();

  const cartItems = useSelector((state) => state.cart.items);
  const productIds = cartItems.map((item) => item.id).sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!productIds) return;
    let current = true;
    fetch(`${API_URL}/products/pricing?ids=${productIds}`)
      .then((response) => response.json())
      .then((data) => { if (current && data.success) dispatch(syncCartPrices(data.products)); })
      .catch(() => {});
    return () => { current = false; };
  }, [dispatch, productIds]);

  const subtotal = cartItems.reduce(
    (total, item) =>
      total + Number(item.price) * item.quantity,
    0
  );
  const totalSavings = cartItems.reduce((total, item) => total + Math.max(0, Number(item.original_price ?? item.price) - Number(item.price)) * item.quantity, 0);

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      maximumFractionDigits: 0,
    }).format(price);

  if (cartItems.length === 0) {
    return (
      <div className="cart-empty">
        <ShoppingBag size={55} />
        <h2>Your Cart is Empty</h2>
        <p>Discover your signature scent with NexaCart.</p>
        <Link to="/">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <h1>Your Shopping Cart</h1>

      <div className="cart-layout">
        <div className="cart-items">
          {cartItems.map((item) => (
            <div className="cart-item" key={item.id}>
              <img
                src={resolveImageUrl(item.image_url) || "https://placehold.co/240x240?text=Perfume"}
                alt={item.name}
              />

              <div className="cart-item-info">
                <h3>{item.name}</h3>
                <p>{item.brand}</p>
                <ProductPrice
                  price={item.original_price ?? item.price}
                  salePrice={item.sale_id ? item.price : null}
                  discountType={item.discount_type}
                  discountValue={item.discount_value}
                  discountAmount={item.sale_discount_amount}
                  className="cart-product-price"
                />

                <div className="quantity-controls">
                  <button
                    aria-label={`Decrease quantity of ${item.name}`}
                    onClick={() =>
                      dispatch(decreaseQuantity(item.id))
                    }
                  >
                    <Minus size={16} />
                  </button>

                  <span>{item.quantity}</span>

                  <button
                    aria-label={`Increase quantity of ${item.name}`}
                    disabled={item.quantity >= Number(item.stock)}
                    onClick={() =>
                      dispatch(increaseQuantity(item.id))
                    }
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <button
                className="remove-item"
                aria-label={`Remove ${item.name} from cart`}
                onClick={() =>
                  dispatch(removeFromCart(item.id))
                }
              >
                <Trash2 size={19} />
              </button>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <h2>Order Summary</h2>

          <div className="summary-row">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          {totalSavings > 0 && <div className="summary-row cart-savings-row"><span>You save</span><strong>{formatPrice(totalSavings)}</strong></div>}

          <div className="summary-row">
            <span>Shipping</span>
            <strong>Calculated at checkout</strong>
          </div>

          <div className="summary-total">
            <span>Total</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          <Link to="/checkout" className="checkout-button">
  PROCEED TO CHECKOUT
</Link>
        </div>
      </div>
    </div>
  );
}

export default Cart;
