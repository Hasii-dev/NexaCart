
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import "./Admin.css";
import { API_URL } from "../config/api";
import { FRAGRANCE_CONCENTRATIONS, SCENT_FAMILIES } from "../config/fragranceOptions";
import ProductImageUpload from "../components/ProductImageUpload";


function AddProduct() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [imageFile, setImageFile] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    brand: "",
    description: "",
    price: "",
    stock: "",
    category_id: "",
    fragrance_concentration: "",
    scent_family: "",
    is_featured: false,
  });

  useEffect(() => {
    fetch(`${API_URL}/categories`)
      .then((response) => response.json())
      .then((data) => {
        if (data.success) {
          setCategories(data.categories);
        }
      })
      .catch(() => setError("Could not load categories."));
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!imageFile) {
      setError("Choose a product image before saving.");
      return;
    }
    setLoading(true);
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
      productData.append("image", imageFile);

      const response = await fetch(`${API_URL}/products`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: productData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Product creation failed.");
      }

      setMessage("Product added successfully!");

      setTimeout(() => {
        navigate("/admin/dashboard");
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-product-page">
      <div className="add-product-header">
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <h1>Add New Perfume</h1>
        <p>Add a product to your NexaCart inventory.</p>
      </div>

      <form className="add-product-form" onSubmit={handleSubmit}>
        <label>Product Name *</label>
        <input
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="e.g. Royal Oud"
          required
        />

        <label>Brand *</label>
        <input
          name="brand"
          value={formData.brand}
          onChange={handleChange}
          placeholder="e.g. Nexa Luxe"
          required
        />

        <label>Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Describe the fragrance..."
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

        <ProductImageUpload file={imageFile} onChange={setImageFile} onError={setError} required />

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

        <label htmlFor="add-fragrance-concentration">Perfume Concentration</label>
        <select
          id="add-fragrance-concentration"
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

        <label htmlFor="add-scent-family">Scent Family</label>
        <select
          id="add-scent-family"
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

        <button type="submit" disabled={loading}>
          <Save size={18} />
          {loading ? "Saving..." : "Save Product"}
        </button>
      </form>
    </div>
  );
}

export default AddProduct;
