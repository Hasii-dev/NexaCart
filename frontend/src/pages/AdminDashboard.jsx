import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, ShoppingBag, LogOut, Plus, RefreshCw, BadgePercent, TrendingUp, Users, CircleAlert, Boxes, Pencil, X, Check } from "lucide-react";
import { API_URL, resolveImageUrl } from "../config/api";

const money = (value) => `Rs. ${Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;
const shortDate = (value, options = { month: "short", day: "numeric" }) => new Date(value).toLocaleDateString("en-PK", options);

function TrendChart({ rows, measure, grain }) {
  if (!rows?.length) return <div className="dash-empty">No sales recorded for this period.</div>;
  const values = rows.map((row) => Number(row[measure] || 0));
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => `${30 + (index * 640) / Math.max(values.length - 1, 1)},${188 - (value / max) * 158}`).join(" ");
  const labelOptions = grain === "month" ? { month: "short", year: "2-digit" } : grain === "week" ? { month: "short", day: "numeric" } : { weekday: "short" };
  return <div className="dash-chart-wrap"><div className="dash-chart-value">{measure === "revenue" ? money(values.reduce((sum, value) => sum + value, 0)) : values.reduce((sum, value) => sum + value, 0).toLocaleString("en-PK")} <span>{measure === "revenue" ? "revenue in period" : "orders in period"}</span></div>
    <svg className="dash-chart" viewBox="0 0 700 220" role="img" aria-label={`${measure} trend`} preserveAspectRatio="none">
      {[30, 82, 134, 188].map((y) => <line key={y} x1="30" x2="670" y1={y} y2={y} className="dash-gridline" />)}
      <polygon points={`30,188 ${points} 670,188`} className="dash-area" />
      <polyline points={points} className="dash-line" />
      {values.map((value, index) => <circle key={index} cx={30 + (index * 640) / Math.max(values.length - 1, 1)} cy={188 - (value / max) * 158} r="3.5" className="dash-dot"><title>{shortDate(rows[index].bucket, labelOptions)}: {measure === "revenue" ? money(value) : value} {measure === "orders" ? "orders" : ""}</title></circle>)}
    </svg><div className="dash-chart-labels">{rows.map((row, index) => <span key={row.bucket}>{index % Math.max(1, Math.ceil(rows.length / 7)) === 0 || index === rows.length - 1 ? shortDate(row.bucket, labelOptions) : ""}</span>)}</div>
  </div>;
}

function AdminDashboard() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(() => { try { return JSON.parse(sessionStorage.getItem("adminInfo") || "null"); } catch { return null; } });
  const [data, setData] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grain, setGrain] = useState("day");
  const [measure, setMeasure] = useState("revenue");
  const [editingStock, setEditingStock] = useState(null);
  const [savingStock, setSavingStock] = useState(false);
  const [notice, setNotice] = useState("");
  const token = sessionStorage.getItem("adminToken");

  const fetchDashboard = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const headers = { Authorization: `Bearer ${sessionStorage.getItem("adminToken")}` };
      const [dashboardResponse, productsResponse] = await Promise.all([
        fetch(`${API_URL}/admin/dashboard?grain=${grain}`, { headers }),
        fetch(`${API_URL}/products`, { headers }),
      ]);
      const [dashboard, productData] = await Promise.all([dashboardResponse.json(), productsResponse.json()]);
      if (!dashboardResponse.ok) throw new Error(dashboard.message || "Could not load dashboard data.");
      if (!productsResponse.ok) throw new Error(productData.message || "Could not load inventory.");
      setData(dashboard); setProducts(productData.products || []);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [grain]);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login", { replace: true });
      return undefined;
    }

    // Dashboard fetching is asynchronous; state changes happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDashboard();
    window.addEventListener("focus", fetchDashboard);
    return () => window.removeEventListener("focus", fetchDashboard);
  }, [fetchDashboard, navigate, token]);

  const logout = () => { sessionStorage.removeItem("adminToken"); sessionStorage.removeItem("adminInfo"); setAdmin(null); navigate("/admin/login", { replace: true }); };
  const handleDelete = async (productId, productName) => {
    if (!window.confirm(`Are you sure you want to delete ${productName}?`)) return;
    try {
      const response = await fetch(`${API_URL}/products/${productId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json(); if (!response.ok) throw new Error(result.message || "Failed to delete product.");
      await fetchDashboard();
    } catch (err) { window.alert(err.message); }
  };
  const saveStock = async (product) => {
    const stock = Number(editingStock.value);
    if (!Number.isSafeInteger(stock) || stock < 0) { setNotice("Enter a non-negative whole number."); return; }
    if (!window.confirm(`Update ${product.name} stock from ${product.stock} to ${stock}?`)) return;
    setSavingStock(true); setNotice("");
    try {
      const response = await fetch(`${API_URL}/products/${product.id}/stock`, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ stock }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.message || "Stock update failed.");
      setEditingStock(null); setNotice(`${product.name} stock updated.`); await fetchDashboard();
    } catch (err) { setNotice(err.message); }
    finally { setSavingStock(false); }
  };

  if (!token) return null;
  const stats = data?.stats || {};
  return <div className="admin-dashboard">
    <aside className="admin-sidebar"><div className="admin-sidebar-brand">NEXACART<span>.</span><small>ADMIN PANEL</small></div><nav>
      <a href="#overview" className="admin-nav-active"><LayoutDashboard size={19}/>Dashboard</a><a href="#products"><Package size={19}/>Products</a><a href="/admin/orders"><ShoppingBag size={19}/>Orders</a><a href="/admin/sales"><BadgePercent size={19}/>Sales &amp; Discounts</a>
    </nav><button className="admin-logout" onClick={logout}><LogOut size={18}/>Logout</button></aside>
    <main className="admin-main dash-main" id="overview">
      <header className="admin-topbar dash-topbar"><div><span className="dash-kicker">STORE PERFORMANCE</span><h1>Dashboard</h1><p>Welcome back, {admin?.name || "Admin"}. Here’s your store at a glance.</p></div><button className="admin-refresh" onClick={fetchDashboard} disabled={loading}><RefreshCw size={16} className={loading ? "admin-refresh-spinning" : ""}/>Refresh</button></header>
      {error && <div className="dash-error"><CircleAlert size={18}/><span>{error}</span><button onClick={fetchDashboard}>Try again</button></div>}
      {notice && <div className="dash-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")}><X size={15}/></button></div>}
      <section className="dash-stat-grid" aria-label="Store statistics">
        {[[TrendingUp,"Total revenue",money(stats.revenue),"All orders excluding cancellations"],[ShoppingBag,"Total orders",stats.orders],[Users,"Registered customers",stats.customers],[Package,"Total products",stats.products],[CircleAlert,"Low stock",stats.low_stock,"1–5 units remaining"],[Boxes,"Out of stock",stats.out_of_stock,"Items needing replenishment"]].map(([Icon,label,value,hint]) => <article className="dash-stat-card" key={label}><span className="dash-stat-icon"><Icon size={19}/></span><div><p>{label}</p><strong>{loading && !data ? "—" : value ?? "0"}</strong>{hint && <small>{hint}</small>}</div></article>)}
      </section>
      <section className="dash-panel dash-trend-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">SALES PERFORMANCE</span><h2>Revenue &amp; order trends</h2></div><div className="dash-controls"><div className="dash-segment"><button className={measure === "revenue" ? "selected" : ""} onClick={() => setMeasure("revenue")}>Revenue</button><button className={measure === "orders" ? "selected" : ""} onClick={() => setMeasure("orders")}>Orders</button></div><select aria-label="Trend period" value={grain} onChange={(event) => setGrain(event.target.value)}><option value="day">Daily · 14 days</option><option value="week">Weekly · 12 weeks</option><option value="month">Monthly · 12 months</option></select></div></div>
        {loading && !data ? <div className="dash-loading">Loading sales data…</div> : <TrendChart rows={data?.trend || []} measure={measure} grain={grain}/>}</section>
      <div className="dash-two-col"><section className="dash-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">TOP PERFORMERS</span><h2>Best-selling products</h2></div><span className="dash-subtitle">By units sold</span></div>
        {loading && !data ? <div className="dash-loading">Loading products…</div> : !data?.bestsellers?.length ? <div className="dash-empty">No completed sales yet.</div> : <div className="dash-best-list">{data.bestsellers.map((product,index)=><div className="dash-best-row" key={product.id}><span className="dash-rank">{String(index+1).padStart(2,"0")}</span><img src={resolveImageUrl(product.image_url) || "https://placehold.co/80x80?text=Product"} alt="" onError={(event)=>{event.currentTarget.src="https://placehold.co/80x80?text=Product";}}/><div className="dash-best-name"><strong>{product.name}</strong><small>{Number(product.quantity_sold).toLocaleString("en-PK")} units sold</small></div><b>{money(product.revenue)}</b></div>)}</div>}
      </section><section className="dash-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">CUSTOMER GROWTH</span><h2>Recently registered</h2></div></div>
        {loading && !data ? <div className="dash-loading">Loading customers…</div> : !data?.recentCustomers?.length ? <div className="dash-empty">No registered customers yet.</div> : <div className="dash-simple-list">{data.recentCustomers.map(customer=><div key={customer.id}><span className="dash-avatar">{customer.name?.trim()?.[0]?.toUpperCase() || "C"}</span><strong>{customer.name}</strong><time>{shortDate(customer.created_at,{month:"short",day:"numeric",year:"numeric"})}</time></div>)}</div>}
      </section></div>
      <section className="dash-panel dash-orders-panel"><div className="dash-panel-heading"><div><span className="dash-kicker">LATEST ACTIVITY</span><h2>Recent customer orders</h2></div><button className="dash-text-link" onClick={()=>navigate("/admin/orders")}>All orders <span>→</span></button></div>
        {loading && !data ? <div className="dash-loading">Loading orders…</div> : !data?.recentOrders?.length ? <div className="dash-empty">No orders have been placed yet.</div> : <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{data.recentOrders.map(order=><tr key={order.id}><td>#{order.id}</td><td>{order.customer_name}</td><td>{shortDate(order.created_at,{month:"short",day:"numeric",year:"numeric"})}</td><td><span className={`dash-status ${order.status?.toLowerCase()}`}>{order.status}</span></td><td>{money(order.total_amount)}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="admin-products-section dash-inventory-section" id="products"><div className="admin-section-heading"><div><span className="eyebrow">STORE INVENTORY</span><h2>Manage Products</h2><p>Low-stock and out-of-stock items are highlighted for quick action.</p></div><button className="admin-add-button" onClick={()=>navigate("/admin/products/add")}><Plus size={18}/>Add Product</button></div>
        {loading && !products.length ? <div className="dash-loading">Loading inventory…</div> : error ? null : <div className="admin-table-wrapper"><table className="admin-products-table"><thead><tr><th>Product</th><th>Brand</th><th>Price</th><th>Stock</th><th>Category</th><th>Actions</th></tr></thead><tbody>{products.map(product=><tr key={product.id}><td className="admin-product-cell"><img className="admin-product-thumbnail" src={resolveImageUrl(product.image_url) || "https://placehold.co/80x80?text=Perfume"} alt="" onError={(event)=>{event.currentTarget.src="https://placehold.co/80x80?text=Perfume";}}/>{product.name}</td><td>{product.brand}</td><td>{money(product.price)}</td><td>{editingStock?.id === product.id ? <div className="dash-stock-edit"><input type="number" min="0" step="1" aria-label={`Stock for ${product.name}`} value={editingStock.value} onChange={(event)=>setEditingStock({...editingStock,value:event.target.value})}/><button disabled={savingStock} aria-label="Save stock" onClick={()=>saveStock(product)}><Check size={16}/></button><button aria-label="Cancel" onClick={()=>setEditingStock(null)}><X size={16}/></button></div> : <span className={`dash-stock ${Number(product.stock) === 0 ? "empty" : Number(product.stock) <= 5 ? "low" : ""}`}>{product.stock}{Number(product.stock)===0 ? " · Out" : Number(product.stock)<=5 ? " · Low" : ""}</span>}</td><td>{product.category_name || "Uncategorized"}</td><td><div className="admin-action-buttons"><button className="admin-edit-button" aria-label={`Edit stock for ${product.name}`} onClick={()=>setEditingStock({id:product.id,value:String(product.stock)})}><Pencil size={13}/> Stock</button><button className="admin-edit-button" onClick={()=>navigate(`/admin/products/edit/${product.id}`)}>Edit</button><button className="admin-delete-button" onClick={()=>handleDelete(product.id,product.name)}>Delete</button></div></td></tr>)}</tbody></table></div>}
      </section>
      <section className="admin-orders-placeholder"><ShoppingBag size={22}/><h2>Order Management</h2><p>Review customer purchases and update fulfillment status.</p><button className="admin-add-button" onClick={()=>navigate("/admin/orders")}>Manage Orders</button></section>
    </main></div>;
}

export default AdminDashboard;
