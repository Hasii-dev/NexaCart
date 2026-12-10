
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  ShoppingBag,
  Package,
  Clock,
  Truck,
  CheckCircle,
  XCircle,
  MapPin,
  Phone,
  Mail,
  CalendarDays,
  User,
} from "lucide-react";

import "./Admin.css";
import { API_URL } from "../config/api";

const nextOrderStatuses = {
  Pending: ["Processing", "Confirmed", "Cancelled"],
  Processing: ["Confirmed", "Cancelled"],
  Confirmed: ["Packed", "Cancelled"],
  Packed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};

function AdminOrders() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrders, setUpdatingOrders] = useState(() => new Set());
  const updatingOrderIdsRef = useRef(new Set());

  const token = sessionStorage.getItem("adminToken");

  const fetchOrders = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/orders`, {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem("adminToken")}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load orders.");
      }

      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    // This effect loads orders after checking the admin session.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchOrders();
  }, [fetchOrders, navigate, token]);

  const updateStatus = async (orderId, status) => {
    const orderKey = String(orderId);
    if (updatingOrderIdsRef.current.has(orderKey)) return;

    updatingOrderIdsRef.current.add(orderKey);
    setUpdatingOrders((current) => new Set(current).add(orderKey));

    try {
      const response = await fetch(
        `${API_URL}/orders/${orderId}/status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("adminToken")}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Status update failed.");
      }

      const savedOrder = data.order;
      if (String(savedOrder?.id) !== orderKey || typeof savedOrder?.status !== "string") {
        throw new Error("The server did not return the saved order status.");
      }

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          String(order.id) === orderKey ? { ...order, status: savedOrder.status } : order
        )
      );
      await fetchOrders();

      alert("Order status updated successfully!");
    } catch (err) {
      // Reconcile in case the server committed the update but the response failed,
      // or another admin changed the order while this page was open.
      await fetchOrders();
      alert(err.message);
    } finally {
      updatingOrderIdsRef.current.delete(orderKey);
      setUpdatingOrders((current) => {
        const next = new Set(current);
        next.delete(orderKey);
        return next;
      });
    }
  };

  const formatPrice = (price) =>
    `Rs. ${Number(price).toLocaleString("en-PK")}`;

  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "pending":
        return "status-pending";
      case "confirmed":
        return "status-confirmed";
      case "processing":
        return "status-processing";
      case "packed":
        return "status-packed";
      case "shipped":
        return "status-shipped";
      case "delivered":
        return "status-delivered";
      case "cancelled":
        return "status-cancelled";
      default:
        return "status-default";
    }
  };

  const pendingCount = orders.filter(
    (order) => order.status?.toLowerCase() === "pending"
  ).length;

  const processingCount = orders.filter(
    (order) => order.status?.toLowerCase() === "processing"
  ).length;

  const deliveredCount = orders.filter(
    (order) => order.status?.toLowerCase() === "delivered"
  ).length;

  if (!token) return null;

  return (
    <div className="admin-orders-page">

      {/* Header */}
      <header className="admin-orders-header">

        <Link to="/admin/dashboard" className="admin-orders-back">
          <ArrowLeft size={17} />
          BACK TO DASHBOARD
        </Link>

        <div className="admin-orders-title">
          <div>
            <span className="admin-orders-eyebrow">
              NEXACART / ADMINISTRATION
            </span>

            <h1>Order Management</h1>

            <p>
              Manage customer purchases and track every order.
            </p>
          </div>

          <button
            className="admin-refresh"
            onClick={fetchOrders}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "admin-refresh-spinning" : ""}
            />
            {loading ? "Loading..." : "Refresh Orders"}
          </button>
        </div>

      </header>

      <main className="admin-orders-content">

        {/* Summary Cards */}
        <section className="admin-order-stats">

          <div className="admin-order-stat">
            <div className="admin-stat-icon">
              <ShoppingBag size={21} />
            </div>

            <div>
              <span>TOTAL ORDERS</span>
              <h2>{orders.length}</h2>
            </div>
          </div>

          <div className="admin-order-stat">
            <div className="admin-stat-icon pending-icon">
              <Clock size={21} />
            </div>

            <div>
              <span>PENDING</span>
              <h2>{pendingCount}</h2>
            </div>
          </div>

          <div className="admin-order-stat">
            <div className="admin-stat-icon processing-icon">
              <Package size={21} />
            </div>

            <div>
              <span>PROCESSING</span>
              <h2>{processingCount}</h2>
            </div>
          </div>

          <div className="admin-order-stat">
            <div className="admin-stat-icon delivered-icon">
              <CheckCircle size={21} />
            </div>

            <div>
              <span>DELIVERED</span>
              <h2>{deliveredCount}</h2>
            </div>
          </div>

        </section>

        {/* Orders Heading */}
        <div className="admin-orders-section-heading">
          <div>
            <span>YOUR STORE ACTIVITY</span>
            <h2>Customer Orders</h2>
          </div>

          <span className="admin-orders-count">
            {orders.length} ORDERS
          </span>
        </div>

        {loading && (
          <div className="admin-orders-message">
            <RefreshCw size={25} />
            <p>Loading customer orders...</p>
          </div>
        )}

        {error && (
          <div className="admin-orders-error">
            <XCircle size={20} />
            <p>{error}</p>
            <button onClick={fetchOrders}>Try Again</button>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="admin-no-orders">
            <div className="admin-no-orders-icon">
              <ShoppingBag size={35} />
            </div>

            <h2>No Orders Yet</h2>

            <p>
              Customer orders will appear here when someone
              purchases a fragrance.
            </p>
          </div>
        )}

        {/* Order Cards */}
        {!loading && !error && orders.length > 0 && (
          <div className="admin-orders-list">

            {orders.map((order) => (
              <section className="admin-order-card" key={order.id}>

                {/* Order Header */}
                <div className="admin-order-card-header">

                  <div className="admin-order-number">
                    <span>ORDER REFERENCE</span>
                    <h2>#{order.id}</h2>
                  </div>

                  <div className="admin-order-total">
                    <span>ORDER TOTAL</span>
                    <strong>
                      {formatPrice(order.total_amount)}
                    </strong>
                  </div>

                  <div className="admin-order-status-display">
                    <span className={`admin-status-badge ${getStatusClass(order.status)}`}>
                      {order.status}
                    </span>
                  </div>

                </div>

                {/* Customer Information */}
                <div className="admin-order-details-grid">

                  <div className="admin-order-detail">
                    <User size={17} />
                    <div>
                      <span>CUSTOMER</span>
                      <strong>{order.customer_name}</strong>
                    </div>
                  </div>

                  <div className="admin-order-detail">
                    <Phone size={17} />
                    <div>
                      <span>PHONE</span>
                      <strong>{order.phone}</strong>
                    </div>
                  </div>

                  <div className="admin-order-detail">
                    <Mail size={17} />
                    <div>
                      <span>EMAIL</span>
                      <strong>{order.email || "Not provided"}</strong>
                    </div>
                  </div>

                  <div className="admin-order-detail">
                    <CalendarDays size={17} />
                    <div>
                      <span>ORDER DATE</span>
                      <strong>
                        {new Date(order.created_at).toLocaleString("en-PK")}
                      </strong>
                    </div>
                  </div>

                  <div className="admin-order-detail admin-order-address">
                    <MapPin size={17} />
                    <div>
                      <span>DELIVERY ADDRESS</span>
                      <strong>
                        {order.address}, {order.city}
                      </strong>
                    </div>
                  </div>

                </div>

                {/* Products */}
                <div className="admin-order-products">

                  <div className="admin-order-products-heading">
                    <Package size={18} />
                    <h3>Ordered Products</h3>
                  </div>

                  <div className="admin-order-items">

                    {order.items.map((item, index) => (
                      <div className="admin-order-item" key={index}>

                        <div className="admin-item-info">
                          <span className="admin-item-number">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <div>
                            <strong>{item.product_name}</strong>
                            <span>Quantity: {item.quantity}</span>
                          </div>
                        </div>

                        <strong className="admin-item-price">
                          {formatPrice(item.subtotal)}
                        </strong>

                      </div>
                    ))}

                  </div>
                </div>

                {/* Status Management */}
                <div className="admin-order-management">

                  <div className="admin-management-label">
                    <Truck size={19} />
                    <div>
                      <strong>Update Order Status</strong>
                      <span>Manage this order's delivery progress.</span>
                    </div>
                  </div>

                  <select
                    className="admin-order-status-select"
                    value={order.status}
                    disabled={updatingOrders.has(String(order.id))}
                    onChange={(e) =>
                      updateStatus(order.id, e.target.value)
                    }
                  >
                    {[order.status, ...(nextOrderStatuses[order.status] || [])].filter((value, index, all) => value && all.indexOf(value) === index).map((status) => <option value={status} key={status}>{status}</option>)}
                  </select>

                  {updatingOrders.has(String(order.id)) && (
                    <span className="admin-status-saving">
                      Updating...
                    </span>
                  )}

                </div>

              </section>
            ))}

          </div>
        )}

      </main>
    </div>
  );
}

export default AdminOrders;
