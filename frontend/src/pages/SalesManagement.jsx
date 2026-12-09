import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BadgePercent, CalendarClock, Check, CircleOff, Clock3, Plus, RefreshCw, Save, Search, Sparkles, Trash2, TrendingDown, X } from "lucide-react";
import { API_URL } from "../config/api";
import SaleCountdown from "../components/SaleCountdown";
import ProductPrice from "../components/ProductPrice";
import "./Admin.css";

const money = (value) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(value) || 0);
const localDateTime = (value) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};
const makeDefaultForm = () => {
  const start = new Date(Date.now() + 60_000);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { name: "", description: "", discount_type: "percentage", discount_value: "", all_products: false, product_ids: [], starts_at: localDateTime(start), ends_at: localDateTime(end), is_active: true, is_featured: false, banner_image_url: "" };
};

export default function SalesManagement() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem("adminToken");
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(makeDefaultForm);

  const adminHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [salesResponse, summaryResponse, productsResponse] = await Promise.all([
        fetch(`${API_URL}/sales`, { headers: adminHeaders }),
        fetch(`${API_URL}/sales/summary`, { headers: adminHeaders }),
        fetch(`${API_URL}/products`),
      ]);
      const [salesData, summaryData, productsData] = await Promise.all([salesResponse.json(), summaryResponse.json(), productsResponse.json()]);
      const failed = [salesResponse, summaryResponse, productsResponse].find((response) => !response.ok);
      if (failed) throw new Error(salesData.message || summaryData.message || productsData.message || "Could not load sales management data.");
      setSales(salesData.sales || []);
      setSummary(summaryData.summary || null);
      setProducts(productsData.products || []);
    } catch (err) {
      if (err.message.toLowerCase().includes("token") || err.message.toLowerCase().includes("admin")) {
        navigate("/admin/login", { replace: true });
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminHeaders, navigate]);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }
    const timer = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, navigate, token]);

  const filteredSales = useMemo(() => sales.filter((sale) => {
    const matchesSearch = `${sale.name} ${sale.description || ""}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (statusFilter === "all" || sale.status === statusFilter);
  }), [sales, search, statusFilter]);

  const previewProduct = products.find((product) => form.product_ids.includes(Number(product.id))) || products[0];
  const previewPrice = previewProduct ? Math.max(0, Number(previewProduct.price) - (form.discount_type === "percentage"
    ? Number(previewProduct.price) * (Number(form.discount_value) || 0) / 100
    : Number(form.discount_value) || 0)) : 0;

  const openCreate = () => {
    setEditingId(null);
    setForm(makeDefaultForm());
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const openEdit = async (saleId) => {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_URL}/sales/${saleId}`, { headers: adminHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load this sale.");
      const sale = data.sale;
      setEditingId(sale.id);
      setForm({
        name: sale.name,
        description: sale.description || "",
        discount_type: sale.discount_type,
        discount_value: String(sale.discount_value),
        all_products: sale.all_products,
        product_ids: (sale.product_ids || []).map(Number),
        starts_at: localDateTime(sale.starts_at),
        ends_at: localDateTime(sale.ends_at),
        is_active: sale.is_active,
        is_featured: sale.is_featured,
        banner_image_url: sale.banner_image_url || "",
      });
      setShowForm(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const updateForm = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const toggleProduct = (productId) => {
    setForm((current) => ({
      ...current,
      product_ids: current.product_ids.includes(productId)
        ? current.product_ids.filter((id) => id !== productId)
        : [...current.product_ids, productId],
    }));
  };

  const saveSale = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!form.all_products && !form.product_ids.length) {
      setError("Choose one or more products, or select all products.");
      return;
    }
    const startsAt = new Date(form.starts_at);
    const endsAt = new Date(form.ends_at);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
      setError("The sale end must be after its start.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/sales${editingId ? `/${editingId}` : ""}`, {
        method: editingId ? "PUT" : "POST",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          discount_value: Number(form.discount_value),
          product_ids: form.all_products ? [] : form.product_ids,
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
          banner_image_url: form.banner_image_url.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save this sale.");
      setShowForm(false);
      setNotice(data.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (sale) => {
    setError(""); setNotice("");
    try {
      const response = await fetch(`${API_URL}/sales/${sale.id}/status`, {
        method: "PATCH",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !sale.is_active }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not update sale status.");
      setNotice(data.message);
      await loadData();
    } catch (err) { setError(err.message); }
  };

  const deleteSale = async (sale) => {
    if (!window.confirm(`Delete “${sale.name}”? Existing order discounts will remain in the order history.`)) return;
    setError(""); setNotice("");
    try {
      const response = await fetch(`${API_URL}/sales/${sale.id}`, { method: "DELETE", headers: adminHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not delete sale.");
      setNotice(data.message);
      await loadData();
    } catch (err) { setError(err.message); }
  };

  const formatDate = (date) => new Date(date).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });

  return (
    <main className="sales-management-page">
      <header className="sales-management-header">
        <div>
          <Link to="/admin/dashboard" className="sales-back-link"><ArrowLeft size={16} /> Dashboard</Link>
          <span className="eyebrow"><Sparkles size={14} /> PROMOTION CONTROL</span>
          <h1>Sales &amp; Discounts</h1>
          <p>Create and schedule thoughtful offers for your fragrance collection.</p>
        </div>
        <div className="sales-header-actions">
          <button type="button" className="admin-refresh" onClick={loadData} disabled={loading}><RefreshCw size={16} /> Refresh</button>
          <button type="button" className="sales-create-button" onClick={openCreate}><Plus size={17} /> New Sale</button>
        </div>
      </header>

      {summary && <section className="sales-stat-grid">
        <article className="sales-stat-card"><BadgePercent /><span>Active Sales</span><strong>{summary.active_sales}</strong></article>
        <article className="sales-stat-card"><CalendarClock /><span>Upcoming</span><strong>{summary.upcoming_sales}</strong></article>
        <article className="sales-stat-card"><Clock3 /><span>Expired</span><strong>{summary.expired_sales}</strong></article>
        <article className="sales-stat-card"><Sparkles /><span>Products on Sale</span><strong>{summary.products_on_sale}</strong></article>
        <article className="sales-stat-card"><Check /><span>Orders with Discounts</span><strong>{summary.discounted_orders}</strong></article>
        <article className="sales-stat-card"><TrendingDown /><span>Total Savings Given</span><strong>{money(summary.total_discount_amount)}</strong></article>
      </section>}

      {notice && <p className="sales-notice" role="status">{notice}</p>}
      {error && <p className="error-message sales-error" role="alert">{error}</p>}

      <section className="sales-list-panel">
        <div className="sales-list-toolbar">
          <div className="sales-search"><Search size={17} /><input aria-label="Search sales" placeholder="Search sales..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          <select aria-label="Filter sales by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All sales</option><option value="active">Active now</option><option value="upcoming">Upcoming</option><option value="expired">Expired</option><option value="inactive">Inactive</option>
          </select>
        </div>
        {loading ? <div className="sales-empty-state">Loading sales…</div> : filteredSales.length === 0 ? <div className="sales-empty-state"><CircleOff size={28} /><h2>No sales match this view</h2><p>Create a sale or adjust the search and status filter.</p></div> : (
          <div className="sales-table-wrap"><table className="sales-table"><thead><tr><th>Sale</th><th>Discount</th><th>Products</th><th>Schedule</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {filteredSales.map((sale) => <tr key={sale.id}>
              <td><strong>{sale.name}</strong>{sale.is_featured && <span className="sales-featured-chip">FEATURED</span>}<small>{sale.description || "No description"}</small></td>
              <td>{sale.discount_type === "percentage" ? `${Number(sale.discount_value).toLocaleString("en-PK", { maximumFractionDigits: 2 })}%` : money(sale.discount_value)}</td>
              <td>{sale.all_products ? "All products" : `${sale.product_count} selected`}</td>
              <td><span>{formatDate(sale.starts_at)}</span><small>to {formatDate(sale.ends_at)}</small>{sale.status === "active" && <small>Ends in <SaleCountdown endsAt={sale.ends_at} compact /></small>}</td>
              <td><span className={`sales-status sales-status-${sale.status}`}>{sale.status}</span></td>
              <td><div className="sales-row-actions"><button type="button" onClick={() => openEdit(sale.id)}>Edit</button><button type="button" disabled={sale.status === "expired" && !sale.is_active} onClick={() => toggleStatus(sale)}>{sale.is_active ? "Deactivate" : "Activate"}</button><button type="button" className="sales-delete-button" onClick={() => deleteSale(sale)} aria-label={`Delete ${sale.name}`}><Trash2 size={15} /></button></div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>

      {showForm && <div className="sales-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
        <section className="sales-modal" role="dialog" aria-modal="true" aria-labelledby="sale-form-title">
          <header><div><span className="eyebrow">SALE DETAILS</span><h2 id="sale-form-title">{editingId ? "Edit Sale" : "Create a Sale"}</h2></div><button type="button" className="sales-modal-close" aria-label="Close sale form" onClick={() => setShowForm(false)}><X size={20} /></button></header>
          <form onSubmit={saveSale}>
            <label>Sale Name *</label><input name="name" maxLength={160} value={form.name} onChange={updateForm} placeholder="Winter Perfume Sale" required />
            <label>Promotional Description</label><textarea name="description" maxLength={2000} value={form.description} onChange={updateForm} rows={3} placeholder="A short note for your customers" />
            <div className="sales-form-row"><div><label>Discount Type *</label><select name="discount_type" value={form.discount_type} onChange={updateForm}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed Amount (PKR)</option></select></div><div><label>Discount Value *</label><input name="discount_value" type="number" min="0.01" max={form.discount_type === "percentage" ? "100" : undefined} step="0.01" value={form.discount_value} onChange={updateForm} required /></div></div>
            <fieldset className="sales-product-picker"><legend>Products included *</legend><label className="sales-check-row"><input type="checkbox" name="all_products" checked={form.all_products} onChange={(event) => setForm((current) => ({ ...current, all_products: event.target.checked, product_ids: [] }))} /> Apply to all current and future products</label>{!form.all_products && <div className="sales-product-options">{products.map((product) => <label className="sales-check-row" key={product.id}><input type="checkbox" checked={form.product_ids.includes(Number(product.id))} onChange={() => toggleProduct(Number(product.id))} /><span>{product.name}</span><small>{money(product.price)}</small></label>)}</div>}</fieldset>
            <div className="sales-form-row"><div><label>Start Date &amp; Time *</label><input type="datetime-local" name="starts_at" value={form.starts_at} onChange={updateForm} required /></div><div><label>End Date &amp; Time *</label><input type="datetime-local" name="ends_at" value={form.ends_at} onChange={updateForm} required /></div></div>
            <label>Promotional Banner Image URL (optional)</label><input name="banner_image_url" type="url" maxLength={2048} value={form.banner_image_url} onChange={updateForm} placeholder="https://example.com/banner.jpg" />
            <div className="sales-form-options"><label className="sales-check-row"><input type="checkbox" name="is_active" checked={form.is_active} onChange={updateForm} /> Sale enabled</label><label className="sales-check-row"><input type="checkbox" name="is_featured" checked={form.is_featured} onChange={updateForm} /> Feature this offer</label></div>
            {previewProduct && Number(form.discount_value) > 0 && <div className="sales-live-preview"><span>LIVE PRICE PREVIEW · {previewProduct.name}</span><ProductPrice price={previewProduct.price} salePrice={previewPrice} discountType={form.discount_type} discountValue={form.discount_value} discountAmount={Number(previewProduct.price) - previewPrice} /></div>}
            {error && <p className="error-message" role="alert">{error}</p>}
            <footer><button type="button" className="sales-cancel-button" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="sales-save-button" disabled={saving}><Save size={16} />{saving ? "Saving…" : editingId ? "Save Changes" : "Create Sale"}</button></footer>
          </form>
        </section>
      </div>}
    </main>
  );
}
