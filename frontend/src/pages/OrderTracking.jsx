import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, CircleAlert, Package, Truck } from "lucide-react";
import { resolveImageUrl } from "../config/api";
import { customerFetch } from "../utils/customerAuth";
import "./OrderTracking.css";

const stages = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered"];
const money = (amount) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(amount) || 0);
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" }) : "Date unavailable";

export default function OrderTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    let refreshQueued = false;
    let hasLoadedOrder = false;

    const loadOrder = async () => {
      if (requestInFlight) {
        refreshQueued = true;
        return;
      }
      requestInFlight = true;

      try {
        const response = await customerFetch(`/orders/${encodeURIComponent(id)}/track`, {
          method: "GET",
          cache: "no-store",
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) throw new Error(response.status === 404 ? "We couldn’t find that order in your account." : data.message || "Could not load order tracking.");
        if (active && data.order) {
          setOrder(data.order);
          setError("");
          hasLoadedOrder = true;
        }
      } catch (requestError) {
        if (active && !hasLoadedOrder) setError(requestError.message || "Could not load order tracking.");
      } finally {
        requestInFlight = false;
        if (active) {
          setLoading(false);
          if (refreshQueued) {
            refreshQueued = false;
            void loadOrder();
          }
        }
      }
    };

    loadOrder();
    const refreshInterval = window.setInterval(() => { void loadOrder(); }, 5000);
    const refreshOnFocus = () => { void loadOrder(); };
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [id, navigate]);

  const status = String(order?.status || "").toLowerCase();
  const currentIndex = stages.findIndex((stage) => stage.toLowerCase() === status);
  const cancelled = status === "cancelled";
  const isLoading = loading || Boolean(order && String(order.id) !== String(id));

  return <main className="order-track-page">
    <div className="order-track-shell">
      <div className="order-track-navigation"><Link to="/account#order-history"><ArrowLeft size={15} /> Back to My Orders</Link><Link to="/account">Account dashboard <ArrowUpRight size={14} /></Link></div>
      {isLoading ? <section className="order-track-state"><span className="order-track-spinner" /><p>Loading your order details…</p></section>
        : error ? <section className="order-track-state order-track-error"><CircleAlert size={25} /><h1>Order unavailable</h1><p>{error}</p><Link to="/account#order-history">Return to My Orders</Link></section>
          : order && <>
            <header className="order-track-heading"><span className="order-track-eyebrow">NEXACART ORDER CARE</span><h1>Track your order</h1><p>Order #{order.id} <span>·</span> Placed {formatDate(order.created_at)}</p></header>
            <section className={`order-track-status-card${cancelled ? " is-cancelled" : ""}`}>
              <div className="order-track-status-icon">{cancelled ? <CircleAlert size={22} /> : status === "delivered" ? <Check size={22} /> : <Truck size={22} />}</div>
              <div><span>CURRENT STATUS</span><h2>{order.status || "Status unavailable"}</h2><p>{cancelled ? "This order has been cancelled." : status === "delivered" ? "Your order has been delivered." : "Your order progress is shown below."}</p></div>
              <strong>{money(order.total_amount)}</strong>
            </section>

            {cancelled ? <section className="order-track-cancelled"><CircleAlert size={20} /><div><h2>Order cancelled</h2><p>This order will not continue through the delivery stages. If you have questions, please contact customer care.</p></div></section>
              : currentIndex >= 0 ? <section className="order-track-progress"><div className="order-track-section-title"><div><span>DELIVERY PROGRESS</span><h2>We’ll keep you posted</h2></div><Package size={21} /></div>
                <ol className="order-track-timeline">{stages.map((stage, index) => {
                  const state = index < currentIndex ? "complete" : index === currentIndex ? "current" : "upcoming";
                  return <li className={`order-track-step ${state}`} key={stage}><span className="order-track-node">{state === "complete" ? <Check size={15} /> : index + 1}</span><div><strong>{stage}</strong>{state === "current" && <small>Current step</small>}</div></li>;
                })}</ol>
              </section> : <section className="order-track-progress order-track-unknown"><div className="order-track-section-title"><div><span>DELIVERY PROGRESS</span><h2>Status update</h2></div></div><p>The latest order status is <strong>{order.status || "unavailable"}</strong>. Check back for updates.</p></section>}

            <div className="order-track-details-grid"><section className="order-track-card"><div className="order-track-card-heading"><h2>Items in this order</h2><span>{(order.items || []).length} {(order.items || []).length === 1 ? "item" : "items"}</span></div>
              {(order.items || []).length ? <div className="order-track-items">{order.items.map((item, index) => <article className="order-track-item" key={`${item.product_id || item.product_name}-${index}`}><img src={resolveImageUrl(item.image_url) || "https://placehold.co/96x96?text=Fragrance"} alt={item.product_name || "Ordered fragrance"} onError={(event) => { event.currentTarget.src = "https://placehold.co/96x96?text=Fragrance"; }} /><div><h3>{item.product_name || "Fragrance"}</h3><p>Quantity: {item.quantity}</p><small>{money(item.unit_price)} each</small></div><strong>{money(item.subtotal ?? Number(item.unit_price) * Number(item.quantity))}</strong></article>)}</div> : <p className="order-track-empty">No item details are available for this order.</p>}
              <div className="order-track-total"><span>Order total</span><strong>{money(order.total_amount)}</strong></div>
            </section><section className="order-track-card order-track-address"><div className="order-track-card-heading"><h2>Shipping address</h2></div><p>{order.address || "Address unavailable"}</p>{order.city && <p>{order.city}</p>}</section></div>
          </>}
    </div>
  </main>;
}
