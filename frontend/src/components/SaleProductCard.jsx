import { Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import { ShoppingBag } from "lucide-react";
import { addToCart } from "../redux/cartSlice";
import { resolveImageUrl } from "../config/api";
import ProductPrice from "./ProductPrice";

export default function SaleProductCard({ product }) {
  const dispatch = useDispatch();
  return (
    <article className="sale-product-card">
      <Link to={`/products/${product.id}`} className="sale-product-image-link">
        <img
          className="sale-product-image"
          src={resolveImageUrl(product.image_url) || "https://placehold.co/600x600?text=Perfume"}
          alt={product.name}
          onError={(event) => { event.currentTarget.src = "https://placehold.co/600x600?text=Perfume"; }}
        />
        <span className="sale-product-tag">{product.discount_type === "percentage" ? `${Number(product.discount_value).toLocaleString("en-PK", { maximumFractionDigits: 2 })}% OFF` : "SPECIAL PRICE"}</span>
      </Link>
      <div className="sale-product-info">
        <span className="sale-product-category">{product.category_name || "FRAGRANCE"}</span>
        <h3><Link to={`/products/${product.id}`}>{product.name}</Link></h3>
        <p>{product.brand}</p>
        <ProductPrice
          price={product.price}
          salePrice={product.sale_price}
          discountType={product.discount_type}
          discountValue={product.discount_value}
          discountAmount={product.sale_discount_amount}
        />
        <button type="button" className="sale-product-add" disabled={product.stock < 1} onClick={() => dispatch(addToCart(product))}>
          <ShoppingBag size={16} /> {product.stock < 1 ? "OUT OF STOCK" : "ADD TO BAG"}
        </button>
      </div>
    </article>
  );
}
