
import { Link, useLocation } from "react-router-dom";
import { CheckCircle, ShoppingBag } from "lucide-react";

function OrderSuccess() {
  const location = useLocation();
  const order = location.state?.order;

  if (!order) {
    return (
      <div className="cart-empty">
        <h2>No order information found.</h2>
        <Link to="/">Return to Homepage</Link>
      </div>
    );
  }

  return (
    <div className="order-success-page">
      <div className="success-icon">
        <CheckCircle size={65} />
      </div>

      <span className="eyebrow">THANK YOU FOR SHOPPING WITH US</span>

      <h1>Order Placed Successfully!</h1>

      <p>
        Your fragrance journey starts here. We've received your order
        and will prepare it for delivery.
      </p>

      <div className="success-order-details">
        <div>
          <span>Order Number</span>
          <strong>#{order.id}</strong>
        </div>

        <div>
          <span>Order Total</span>
          <strong>
            Rs. {Number(order.total_amount).toLocaleString("en-PK")}
          </strong>
        </div>

        <div>
          <span>Order Status</span>
          <strong>{order.status}</strong>
        </div>

        <div>
          <span>Payment Method</span>
          <strong>Cash on Delivery</strong>
        </div>
      </div>

      <p className="delivery-message">
        Thank you for choosing NexaCart. Your order is being processed.
      </p>

      <div className="success-actions">
        <Link to="/" className="success-home-button">
          <ShoppingBag size={17} />
          CONTINUE SHOPPING
        </Link>
      </div>
    </div>
  );
}

export default OrderSuccess;
