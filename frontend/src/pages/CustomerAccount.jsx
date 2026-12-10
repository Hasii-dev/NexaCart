import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, ArrowUpRight, Heart, LogOut, Package, UserRound } from "lucide-react";
import { getCustomerProfile, customerFetch, logoutCustomer } from "../utils/customerAuth";
import { clearWishlist } from "../redux/wishlistSlice";
import { clearCart } from "../redux/cartSlice";

const money = (amount) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(amount) || 0);
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" }) : "Date unavailable";

export default function CustomerAccount() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [customer, setCustomer] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [busy, setBusy] = useState(true);
  const cartItems = useSelector((state) => state.cart.items);
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const [name, setName] = useState(customer?.name || "");
  const [saving, setSaving] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let active = true;
    const readJson = async (response) => {
      try { return await response.json(); } catch { return {}; }
    };

    (async () => {
      try {
        const profile = await getCustomerProfile();
        if (!active) return;
        setCustomer(profile);
        setName(profile?.name || "");
        const ordersResponse = await customerFetch("/orders/my-orders", { method: "GET" });
        const ordersData = await readJson(ordersResponse);
        if (active && ordersResponse.ok) {
          setOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
        } else if (active) {
          setOrdersError(ordersData.message || "Could not load your order history.");
        }
      } catch (error) {
        if (!active) return;
        if (error?.message?.toLowerCase().includes("auth")) {
          setProfileError("");
        } else {
          setProfileError(error.message || "Could not load your account.");
        }
        setCustomer(null);
      } finally {
        if (active) setBusy(false);
        if (active) setAuthChecking(false);
      }
    })();

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!customer) return undefined;

    let active = true;
    let requestInFlight = false;

    const refreshOrders = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        const response = await customerFetch("/orders/my-orders", { method: "GET" });
        const data = await response.json().catch(() => ({}));
        if (active && response.ok && Array.isArray(data.orders)) {
          setOrders(data.orders);
          setOrdersError("");
        }
      } catch {
        // Keep the last known order list if a background refresh fails.
      } finally {
        requestInFlight = false;
      }
    };

    const refreshInterval = window.setInterval(refreshOrders, 15000);
    window.addEventListener("focus", refreshOrders);
    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshOrders);
    };
  }, [customer]);

  useEffect(() => {
    if (busy || location.hash !== "#order-history") return;
    const frame = window.requestAnimationFrame(() => document.getElementById("order-history")?.scrollIntoView({ behavior: "smooth" }));
    return () => window.cancelAnimationFrame(frame);
  }, [busy, location.hash]);

  if (authChecking) {
    return <main className="account-page"><p className="account-notice">Loading your account…</p></main>;
  }

  if (!customer) {
    return <Navigate to="/login" replace />;
  }

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true); setProfileError(""); setMessage("");
    try {
      const response = await customerFetch("/customer/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Profile update failed.");
      setCustomer(data.customer);
      setMessage("Your profile has been updated.");
    } catch (error) { setProfileError(error.message || "Profile update failed."); }
    finally { setSaving(false); }
  };

  const logout = async () => {
    try { await logoutCustomer(); } catch (error) { void error; }
    localStorage.removeItem("nexacart_wishlist");
    localStorage.removeItem("nexacart_cart");
    dispatch(clearWishlist());
    dispatch(clearCart());
    navigate("/", { replace: true });
  };

  return <main className="account-page">
    <div className="account-heading">
      <Link to="/" className="account-back"><ArrowLeft size={16} /> Back to store</Link>
      <div className="account-heading-row"><div><span className="eyebrow">YOUR NEXACART ACCOUNT</span><h1>Welcome, {customer?.name || "Fragrance Lover"}</h1><p>Your account, orders and saved fragrances in one place.</p></div><button className="account-logout" type="button" onClick={logout}><LogOut size={16} /> Sign out</button></div>
    </div>
    <div className="account-summary" aria-label="Account summary">
      <div><span>ORDERS PLACED</span><strong>{busy ? "—" : ordersError ? "—" : orders.length}</strong></div>
      <div><span>SAVED FRAGRANCES</span><strong>{wishlistItems.length}</strong></div>
      <Link to="/cart"><span>SHOPPING BAG</span><strong>{cartItems.reduce((sum, item) => sum + item.quantity, 0)} items <ArrowUpRight size={16} /></strong></Link>
    </div>
    <div className="account-grid">
      <section className="account-card account-profile">
        <h2><UserRound size={19} /> Personal details</h2>
        {profileError && <p className="account-error" role="alert">{profileError}</p>}
        {busy && !customer ? <p className="account-notice">Loading your profile…</p> : <form onSubmit={saveProfile}>
          <label htmlFor="account-name">Full name</label>
          <input id="account-name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} required />
          <label htmlFor="account-email">Email address</label>
          <input id="account-email" type="email" value={customer?.email || ""} readOnly />
          {message && <p className="account-success" role="status">{message}</p>}
          <button className="checkout-button" disabled={saving}>{saving ? "SAVING…" : "SAVE PROFILE"}</button>
        </form>}
      </section>
      <section className="account-card account-orders" id="order-history">
        <div className="account-section-title"><h2><Package size={19} /> Order history</h2><span>{ordersError ? "" : `${orders.length} ${orders.length === 1 ? "order" : "orders"}`}</span></div>
        {ordersError && <div className="account-state account-error" role="alert"><p>{ordersError}</p><button type="button" onClick={() => window.location.reload()}>Try again</button></div>}
        {busy && <p className="account-state">Loading your orders…</p>}
        {!busy && !ordersError && orders.length === 0 && <div className="account-state"><p>Your order history will appear here after checkout.</p><Link to="/" className="account-text-link">Explore fragrances <ArrowUpRight size={15} /></Link></div>}
        {!ordersError && orders.map((order) => <details className="account-order" key={order.id}>
          <summary><span><strong>Order #{order.id}</strong><small>{formatDate(order.created_at)} · {(order.items || []).length} {(order.items || []).length === 1 ? "item" : "items"}</small></span><span className="account-order-summary-end"><b>{order.status || "Status unavailable"}</b><strong>{money(order.total_amount)}</strong></span></summary>
          <div className="account-order-track-row"><Link className="account-track-button" to={`/orders/${order.id}/track`}>Track order <ArrowUpRight size={15} /></Link></div>
          <div className="account-order-detail">
            <div className="account-detail-heading"><span>ITEM</span><span>QTY</span><span>PRICE</span></div>
            {(order.items || []).map((item, index) => <div className="account-detail-item" key={`${order.id}-${item.product_id || index}`}><span>{item.product_name || "Fragrance"}<small>{money(item.unit_price ?? item.price)}</small></span><span>{item.quantity}</span><span>{money(item.subtotal ?? (Number(item.unit_price ?? item.price) * Number(item.quantity)))}</span></div>)}
            <div className="account-delivery"><strong>DELIVERY DETAILS</strong><p>{order.address || "Address unavailable"}{order.city ? `, ${order.city}` : ""}</p>{order.phone && <p>{order.phone}</p>}</div>
            <div className="account-order-total-row"><span>Order total</span><strong>{money(order.total_amount)}</strong></div>
          </div>
        </details>)}
      </section>
    </div>
    <section className="account-card account-saved">
      <div className="account-section-title"><h2><Heart size={19} /> Saved fragrances</h2><Link to="/wishlist" className="account-text-link">View wishlist <ArrowUpRight size={15} /></Link></div>
      {wishlistItems.length === 0 ? <p className="account-notice">Your wishlist is ready for the fragrances you love.</p> : <div className="account-wishlist-list">{wishlistItems.slice(0, 4).map((product) => <Link to={`/products/${product.id}`} key={product.id} className="account-wishlist-item">{product.image_url && <img src={product.image_url} alt="" />}<span>{product.name}</span><ArrowUpRight size={15} /></Link>)}{wishlistItems.length > 4 && <Link to="/wishlist" className="account-text-link">+ {wishlistItems.length - 4} more saved</Link>}</div>}
    </section>
  </main>;
}
