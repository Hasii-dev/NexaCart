
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import "./Admin.css";
import { API_URL } from "../config/api";
import { FRAGRANCE_CONCENTRATIONS, SCENT_FAMILIES } from "../config/fragranceOptions";
import ProductImageUpload from "../components/ProductImageUpload";


function EditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [imageFile, setImageFile] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    brand: "",
    description: "",
    price: "",
    stock: "",
    image_url: "",
    category_id: "",
    fragrance_concentration: "",
    scent_family: "",
    is_featured: false,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [productResponse, categoryResponse] = await Promise.all([
          fetch(`${API_URL}/products/${id}`),
          fetch(`${API_URL}/categories`),
        ]);

        const productData = await productResponse.json();
        const categoryData = await categoryResponse.json();

        if (!productResponse.ok || !productData.success) {
          throw new Error(productData.message || "Product not found.");
        }

        if (!categoryResponse.ok || !categoryData.success) {
          throw new Error("Could not load categories.");
        }

        const product = productData.product;

        setFormData({
          name: product.name || "",
          brand: product.brand || "",
          description: product.description || "",
          price: product.price || "",
          stock: product.stock ?? "",
          image_url: product.image_url || "",
          category_id: product.category_id || "",
          fragrance_concentration: product.fragrance_concentration || "",
          scent_family: product.scent_family || "",
          is_featured: product.is_featured || false,
        });

        setCategories(categoryData.categories || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const token = sessionStorage.getItem("adminToken");

      if (!token) {
        navigate("/admin/login");
        return;
      }

      const productData = new FormData();
      Object.entries({
        ...formData,
        price: Number(formData.price),
        stock: Number(formData.stock),
        category_id: Number(formData.category_id),
      }).forEach(([key, value]) => productData.append(key, String(value)));
      if (imageFile) productData.append("image", imageFile);

      const response = await fetch(`${API_URL}/products/${id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: productData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Product update failed.");
      }

      setMessage("Product updated successfully!");

      setTimeout(() => {
        navigate("/admin/dashboard");
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p style={{ padding: "40px" }}>Loading product...</p>;
  }

  return (
    <div className="add-product-page">
      <div className="add-product-header">
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <h1>Edit Perfume</h1>
        <p>Update your NexaCart product details.</p>
      </div>

      <form className="add-product-form" onSubmit={handleSubmit}>
        <label>Product Name *</label>
        <input
          name="name"
          value={formData.name}
          onChange={handleChange}
          required
        />

        <label>Brand *</label>
        <input
          name="brand"
          value={formData.brand}
          onChange={handleChange}
          required
        />

        <label>Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows="4"
        />

        <div className="add-product-row">
          <div>
            <label>Price (Rs.) *</label>
            <input
              type="number"
              name="price"
              min="0"
              step="0.01"
              value={formData.price}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label>Stock *</label>
            <input
              type="number"
              name="stock"
              min="0"
              step="1"
              value={formData.stock}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <ProductImageUpload file={imageFile} onChange={setImageFile} onError={setError} currentImage={formData.image_url} />

        <label>Category *</label>
        <select
          name="category_id"
          value={formData.category_id}
          onChange={handleChange}
          required
        >
          <option value="">Select a category</option>

          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <label htmlFor="edit-fragrance-concentration">Perfume Concentration</label>
        <select
          id="edit-fragrance-concentration"
          name="fragrance_concentration"
          value={formData.fragrance_concentration}
          onChange={handleChange}
        >
          <option value="">Select concentration</option>
          {FRAGRANCE_CONCENTRATIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <label htmlFor="edit-scent-family">Scent Family</label>
        <select
          id="edit-scent-family"
          name="scent_family"
          value={formData.scent_family}
          onChange={handleChange}
        >
          <option value="">Select scent family</option>
          {SCENT_FAMILIES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <label className="featured-checkbox">
          <input
            type="checkbox"
            name="is_featured"
            checked={formData.is_featured}
            onChange={handleChange}
          />
          Mark as featured product
        </label>

        {message && <p className="success-message">{message}</p>}
        {error && <p className="error-message">{error}</p>}

        <button type="submit" disabled={saving}>
          <Save size={18} />
          {saving ? "Updating..." : "Update Product"}
        </button>
      </form>
    </div>
  );
}

export default EditProduct;
