import Register from "./pages/Register";
import Login from "./pages/Login";
import VerifyOtp from "./pages/VerifyOtp";
import Wishlist from "./pages/Wishlist";
import { Heart } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { hydrateCart } from "./redux/cartSlice";
import { hydrateWishlist } from "./redux/wishlistSlice";
import ProductDetails from "./pages/ProductDetails";
import AdminOrders from "./pages/AdminOrders";
import EditProduct from "./pages/EditProduct";
import AddProduct from "./pages/AddProduct";
import AdminDashboard from "./pages/AdminDashboard";
import AdminLogin from "./pages/AdminLogin";
import CustomerAccount from "./pages/CustomerAccount";
import OrderTracking from "./pages/OrderTracking";
import StoreLayout from "./components/StoreLayout";
import StoreFooter from "./components/StoreFooter";
import SaleProductCard from "./components/SaleProductCard";
import SaleCountdown from "./components/SaleCountdown";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom";
import Cart from "./pages/Cart";
import SalePage from "./pages/SalePage";
import SalesManagement from "./pages/SalesManagement";
import CustomerInfoPage from "./pages/CustomerInfoPage";
import ShopFilters, { ActiveFilterChips } from "./components/ShopFilters";
import ProductCard from "./components/ProductCard";
import ProductRecommendationsSection from "./components/ProductRecommendationsSection";
import {
  buildRatingsMap,
  dedupeProducts,
  formatPkr,
  getEffectivePrice,
  isProductOnSale,
} from "./utils/productFilters";
import { getCustomerProfile, logoutCustomer, customerFetch, CustomerContext } from "./utils/customerAuth";
import { getAdminProfile } from "./utils/adminAuth";
import { getGuestRecentlyViewed } from "./utils/recentlyViewed";

import { store } from "./redux/store";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import {
  Search,
  ShoppingBag,
  ArrowRight,
  Menu,
  X,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";

import "./App.css";
import { API_URL } from "./config/api";


const PREFERRED_CATEGORY_ORDER = [
  "Men",
  "Women",
  "Unisex",
  "Oud & Attars",
  "Body Mists",
  "Gift Sets",
  "Best Sellers",
];

function Home() {
  const [products, setProducts] = useState([]);
  const [activeSales, setActiveSales] = useState([]);
  const [heroVideoReady, setHeroVideoReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [selectedCategories, setSelectedCategories] = useState(() => {
    const initialCategory = new URLSearchParams(window.location.search).get("category");
    return initialCategory && initialCategory !== "All" ? [initialCategory] : [];
  });
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedFragranceTypes, setSelectedFragranceTypes] = useState([]);
  const [selectedConcentrations, setSelectedConcentrations] = useState([]);
  const [selectedScentFamilies, setSelectedScentFamilies] = useState([]);  const [customPriceRange, setCustomPriceRange] = useState(null);
  const [minRating, setMinRating] = useState(null);
  const [selectedAvailability, setSelectedAvailability] = useState([]);
  const [selectedDiscounts, setSelectedDiscounts] = useState([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const { customer, handleLogout: contextHandleLogout } = useContext(CustomerContext);
  const handleLogout = contextHandleLogout;
  const dispatch = useDispatch();
  const [sortBy, setSortBy] = useState(() => new URLSearchParams(window.location.search).get("sort") || "featured");
  const [productRatings, setProductRatings] = useState([]);
  const [customerRecentlyViewed, setCustomerRecentlyViewed] = useState({
    customerId: null,
    products: [],
  });
  const customerRecentlyViewedRequestIdRef = useRef(0);
  const [guestRecentlyViewedIds] = useState(() => getGuestRecentlyViewed());
  const wishlistItems = useSelector((state) => state.wishlist.items);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    preference.addEventListener?.("change", updatePreference);
    return () => preference.removeEventListener?.("change", updatePreference);
  }, []);

  const cartItems = useSelector((state) => state.cart.items);

  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => {
    const fetchProductRatings = async () => {
      try {
        const response = await fetch(`${API_URL}/reviews`);

        const data = await response.json();

        if (response.ok) {
          setProductRatings(data.ratings || []);
        }
      } catch (error) {
        console.error("Failed to load product ratings:", error);
      }
    };

    fetchProductRatings();
  }, []);

  // Fetch products dynamically from PostgreSQL API
  useEffect(() => {
    async function fetchProducts() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/products`);

        if (!response.ok) {
          throw new Error("Unable to load products.");
        }

        const data = await response.json();

        setProducts(data.products || []);
      } catch {
        setError("Could not connect to NexaCart. Please check your backend.");
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, []);

  useEffect(() => {
    let current = true;
    fetch(`${API_URL}/sales/active`)
      .then((response) => response.json())
      .then((data) => { if (current && data.success) setActiveSales(data.sales || []); })
      .catch(() => {});
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!customer) {
      queueMicrotask(() => setCustomerRecentlyViewed({ customerId: null, products: [] }));
      return undefined;
    }

    let active = true;
    const requestId = ++customerRecentlyViewedRequestIdRef.current;

    customerFetch("/customer/recently-viewed", { method: "GET" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json().catch(() => ({}));
        if (active && requestId === customerRecentlyViewedRequestIdRef.current) {
          setCustomerRecentlyViewed({
            customerId: customer.id,
            products: Array.isArray(data.products) ? data.products : [],
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [customer, dispatch]);

  const ratingsByProductId = useMemo(
    () => buildRatingsMap(productRatings),
    [productRatings],
  );

  const productsById = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      map.set(Number(product.id), product);
    }
    return map;
  }, [products]);

  const recentlyViewedProducts = useMemo(() => {
    if (customer) {
      return customerRecentlyViewed.customerId === customer.id
        ? dedupeProducts(customerRecentlyViewed.products || [], { limit: 8 })
        : [];
    }
    return dedupeProducts(
      guestRecentlyViewedIds.map((id) => productsById.get(id)).filter(Boolean),
      { limit: 8 },
    );
  }, [customer, customerRecentlyViewed, guestRecentlyViewedIds, productsById]);

  const popularProducts = useMemo(() => {
    return dedupeProducts(
      products
        .filter((product) => Number(product.quantity_sold || 0) > 0 && Number(product.stock) > 0)
        .sort(
          (a, b) =>
            Number(b.quantity_sold || 0) - Number(a.quantity_sold || 0) ||
            Number(b.is_featured) - Number(a.is_featured) ||
            new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
        ),
      { limit: 8 },
    );
  }, [products]);

  const priceBounds = useMemo(() => {
    if (!products.length) return { min: 0, max: 0 };
    const prices = products.map((product) => getEffectivePrice(product));
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices)),
    };
  }, [products]);

  const priceRange = useMemo(() => {
    if (!customPriceRange) return [priceBounds.min, priceBounds.max];
    const min = Math.max(priceBounds.min, Math.min(customPriceRange[0], priceBounds.max));
    const max = Math.min(priceBounds.max, Math.max(customPriceRange[1], min));
    return [min, max];
  }, [customPriceRange, priceBounds]);

  const categoryOptions = useMemo(() => {
    const counts = new Map();
    let bestSellerCount = 0;

    for (const product of products) {
      if (product.category_name) {
        counts.set(product.category_name, (counts.get(product.category_name) || 0) + 1);
      }
      if (Number(product.quantity_sold || 0) > 0 || product.category_name === "Best Sellers") {
        bestSellerCount += 1;
      }
    }

    if (bestSellerCount > 0) {
      counts.set("Best Sellers", bestSellerCount);
    }

    const names = [...counts.keys()].sort((a, b) => {
      const idxA = PREFERRED_CATEGORY_ORDER.indexOf(a);
      const idxB = PREFERRED_CATEGORY_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    return names.map((name) => ({ name, count: counts.get(name) }));
  }, [products]);

  const brandOptions = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      const brand = product.brand?.trim();
      if (brand) counts.set(brand, (counts.get(brand) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  const fragranceTypeOptions = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      const type = typeof product.fragrance_type === "string" ? product.fragrance_type.trim() : "";
      if (type) counts.set(type, (counts.get(type) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  const concentrationOptions = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      const value = typeof product.fragrance_concentration === "string" ? product.fragrance_concentration.trim() : "";
      if (value) counts.set(value, (counts.get(value) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  const scentFamilyOptions = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      const value = typeof product.scent_family === "string" ? product.scent_family.trim() : "";
      if (value) counts.set(value, (counts.get(value) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  const ratingOptions = useMemo(() => {
    return [4, 3, 2].map((threshold) => ({
      threshold,
      count: products.filter((product) => {
        const ratingInfo = ratingsByProductId.get(Number(product.id));
        return ratingInfo && ratingInfo.totalReviews > 0 && ratingInfo.averageRating >= threshold;
      }).length,
    }));
  }, [products, ratingsByProductId]);

  const availabilityCounts = useMemo(() => {
    let inStock = 0;
    let outOfStock = 0;
    for (const product of products) {
      if (Number(product.stock) > 0) inStock += 1;
      else outOfStock += 1;
    }
    return { inStock, outOfStock };
  }, [products]);

  const discountCounts = useMemo(() => {
    let onSale = 0;
    let regular = 0;
    for (const product of products) {
      if (isProductOnSale(product)) onSale += 1;
      else regular += 1;
    }
    return { onSale, regular };
  }, [products]);

  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const urlCategory = params.get("category");
      const urlSort = params.get("sort");
      if (urlCategory) {
        if (urlCategory.toLowerCase() === "all") {
          setSelectedCategories([]);
        } else {
          const matched = categoryOptions.find(
            (cat) => cat.name.toLowerCase() === urlCategory.toLowerCase(),
          );
          setSelectedCategories([matched ? matched.name : urlCategory]);
        }
      }
      if (urlSort) {
        setSortBy(urlSort);
      }
    };
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [categoryOptions]);

  useEffect(() => {
    const applyFooterFilter = (event) => {
      const requestedCategory = event.detail?.category || "All";
      if (requestedCategory === "All") {
        setSelectedCategories([]);
      } else {
        const matchedCategory = categoryOptions.find(
          (cat) => cat.name.toLocaleLowerCase() === requestedCategory.toLocaleLowerCase(),
        );
        setSelectedCategories(matchedCategory ? [matchedCategory.name] : [requestedCategory]);
      }
      setSortBy(event.detail?.sort || "featured");
    };
    window.addEventListener("nexacart:footer-shop-filter", applyFooterFilter);
    return () => window.removeEventListener("nexacart:footer-shop-filter", applyFooterFilter);
  }, [categoryOptions]);

  useEffect(() => {
    if (!mobileFiltersOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileFiltersOpen]);

  const toggleItem = useCallback((setter, value) => {
    setter((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));
  }, []);

  const clearAllFilters = useCallback(() => {
    setSearch("");
    setSelectedCategories([]);
    setSelectedBrands([]);
    setSelectedFragranceTypes([]);
    setSelectedConcentrations([]);
    setSelectedScentFamilies([]);
    setCustomPriceRange(null);
    setMinRating(null);
    setSelectedAvailability([]);
    setSelectedDiscounts([]);
  }, []);

  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    const filtered = products.filter((product) => {
      const effectivePrice = getEffectivePrice(product);
      if (products.length > 0 && (effectivePrice < priceRange[0] || effectivePrice > priceRange[1])) {
        return false;
      }

      if (selectedCategories.length > 0) {
        const matchesAnyCategory = selectedCategories.some((category) => {
          if (category === "Best Sellers") {
            return Number(product.quantity_sold || 0) > 0 || product.category_name === "Best Sellers";
          }
          return product.category_name === category;
        });
        if (!matchesAnyCategory) return false;
      }

      if (selectedBrands.length > 0 && !selectedBrands.includes(product.brand?.trim())) {
        return false;
      }

      if (selectedFragranceTypes.length > 0) {
        const type = typeof product.fragrance_type === "string" ? product.fragrance_type.trim() : "";
        if (!selectedFragranceTypes.includes(type)) return false;
      }

      if (selectedConcentrations.length > 0) {
        const value = typeof product.fragrance_concentration === "string" ? product.fragrance_concentration.trim() : "";
        if (!selectedConcentrations.includes(value)) return false;
      }

      if (selectedScentFamilies.length > 0) {
        const value = typeof product.scent_family === "string" ? product.scent_family.trim() : "";
        if (!selectedScentFamilies.includes(value)) return false;
      }

      if (minRating != null) {
        const ratingInfo = ratingsByProductId.get(Number(product.id));
        if (!ratingInfo || ratingInfo.totalReviews === 0 || ratingInfo.averageRating < minRating) {
          return false;
        }
      }

      if (selectedAvailability.length > 0) {
        const inStock = Number(product.stock) > 0;
        const matchesAvailability =
          (selectedAvailability.includes("in-stock") && inStock) ||
          (selectedAvailability.includes("out-of-stock") && !inStock);
        if (!matchesAvailability) return false;
      }

      if (selectedDiscounts.length > 0) {
        const onSale = isProductOnSale(product);
        const matchesDiscount =
          (selectedDiscounts.includes("on-sale") && onSale) ||
          (selectedDiscounts.includes("regular") && !onSale);
        if (!matchesDiscount) return false;
      }

      if (searchText) {
        const matchesSearch =
          product.name.toLowerCase().includes(searchText) ||
          product.brand.toLowerCase().includes(searchText);
        if (!matchesSearch) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      const aRating = ratingsByProductId.get(Number(a.id)) || { averageRating: 0, totalReviews: 0 };
      const bRating = ratingsByProductId.get(Number(b.id)) || { averageRating: 0, totalReviews: 0 };

      if (sortBy === "low-high") {
        return getEffectivePrice(a) - getEffectivePrice(b);
      }
      if (sortBy === "high-low") {
        return getEffectivePrice(b) - getEffectivePrice(a);
      }
      if (sortBy === "newest") {
        return (
          new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime() ||
          Number(b.id) - Number(a.id)
        );
      }
      if (sortBy === "highest-rated") {
        return (
          bRating.averageRating - aRating.averageRating ||
          bRating.totalReviews - aRating.totalReviews ||
          Number(b.is_featured) - Number(a.is_featured)
        );
      }
      if (sortBy === "most-popular") {
        return (
          Number(b.quantity_sold || 0) - Number(a.quantity_sold || 0) ||
          bRating.averageRating - aRating.averageRating ||
          Number(b.is_featured) - Number(a.is_featured)
        );
      }
      return (
        Number(b.is_featured) - Number(a.is_featured) ||
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
    });

    return filtered;
  }, [
    products,
    priceRange,
    selectedCategories,
    selectedBrands,
    selectedFragranceTypes,
    selectedConcentrations,
    selectedScentFamilies,
    minRating,
    selectedAvailability,
    selectedDiscounts,
    search,
    sortBy,
    ratingsByProductId,
  ]);

  const activeFilterChips = useMemo(() => {
    const chips = [];

    if (search.trim()) {
      chips.push({
        key: "search",
        label: `Search: "${search.trim()}"`,
        onRemove: () => setSearch(""),
      });
    }

    if (
      priceBounds.max > priceBounds.min &&
      (priceRange[0] > priceBounds.min || priceRange[1] < priceBounds.max)
    ) {
      chips.push({
        key: "price",
        label: `Price: ${formatPkr(priceRange[0])} – ${formatPkr(priceRange[1])}`,
        onRemove: () => setCustomPriceRange(null),
      });
    }

    selectedCategories.forEach((cat) => {
      chips.push({
        key: `cat-${cat}`,
        label: `Category: ${cat}`,
        onRemove: () => toggleItem(setSelectedCategories, cat),
      });
    });

    selectedBrands.forEach((brand) => {
      chips.push({
        key: `brand-${brand}`,
        label: `Brand: ${brand}`,
        onRemove: () => toggleItem(setSelectedBrands, brand),
      });
    });

    selectedFragranceTypes.forEach((type) => {
      chips.push({
        key: `type-${type}`,
        label: `Type: ${type}`,
        onRemove: () => toggleItem(setSelectedFragranceTypes, type),
      });
    });

    selectedConcentrations.forEach((value) => {
      chips.push({
        key: `concentration-${value}`,
        label: `Concentration: ${value}`,
        onRemove: () => toggleItem(setSelectedConcentrations, value),
      });
    });

    selectedScentFamilies.forEach((value) => {
      chips.push({
        key: `scent-family-${value}`,
        label: `Scent Family: ${value}`,
        onRemove: () => toggleItem(setSelectedScentFamilies, value),
      });
    });

    if (minRating != null) {
      chips.push({
        key: "rating",
        label: `${minRating}★ & above`,
        onRemove: () => setMinRating(null),
      });
    }

    selectedAvailability.forEach((avail) => {
      chips.push({
        key: `avail-${avail}`,
        label: avail === "in-stock" ? "In stock" : "Out of stock",
        onRemove: () => toggleItem(setSelectedAvailability, avail),
      });
    });

    selectedDiscounts.forEach((disc) => {
      chips.push({
        key: `disc-${disc}`,
        label: disc === "on-sale" ? "On sale" : "Regular price",
        onRemove: () => toggleItem(setSelectedDiscounts, disc),
      });
    });

    return chips;
  }, [
    search,
    priceBounds,
    priceRange,
    selectedCategories,
    selectedBrands,
    selectedFragranceTypes,
    selectedConcentrations,
    selectedScentFamilies,
    minRating,
    selectedAvailability,
    selectedDiscounts,
    toggleItem,
  ]);

  const handleHeroSaleNavigation = () => {
    const saleId = activeSales[0]?.id;
    if (!saleId) return;
    const targetId = `sale-products-${saleId}`;
    let attempts = 0;
    const timer = window.setInterval(() => {
      const target = document.getElementById(targetId);
      if (target) {
        window.clearInterval(timer);
        target.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
      } else if (++attempts >= 100) {
        window.clearInterval(timer);
      }
    }, 100);
  };

  return (
    <div className="app">
      {/* Announcement */}
      <div className="announcement">
        DISCOVER YOUR SIGNATURE SCENT — COMPLIMENTARY DELIVERY ON ORDERS OVER
        RS. 10,000
      </div>

      {/* Navigation */}
      <header className="navbar">
        <button
          className="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <Link to="/" className="logo">
          NEXA<span>CART.</span>
          <small>THE ART OF FRAGRANCE</small>
        </Link>

        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <Link to="/" onClick={() => setMenuOpen(false)}>
            Home
          </Link>
          <a href="#shop" onClick={() => setMenuOpen(false)}>
            Shop
          </a>
          <Link to="/sale" onClick={() => setMenuOpen(false)}>Sale</Link>
          <a href="#collections" onClick={() => setMenuOpen(false)}>
            Collections
          </a>
          <a href="#about" onClick={() => setMenuOpen(false)}>
            Our Story
          </a>
          {customer ? (
            <div className="customer-nav">
              <span className="customer-welcome">
                Welcome,{" "}
                <strong>
                  {customer.name || customer.full_name || "Haseeb Zahid"}
                </strong>
              </span>

              <Link to="/account" onClick={() => setMenuOpen(false)}>My Account</Link>

              <button
                type="button"
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)}>
                Login
              </Link>

              <Link to="/register" onClick={() => setMenuOpen(false)}>
                Register
              </Link>
            </>
          )}
        </nav>

        <Link to="/wishlist" className="nav-link">
          <Heart size={18} />
          Wishlist
          {wishlistItems.length > 0 && (
            <span className="cart-count">{wishlistItems.length}</span>
          )}
        </Link>
        <Link to="/cart" className="nav-link cart-nav-link">
          <ShoppingBag size={18} /> Cart {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
        </Link>
      </header>

      {/* Hero */}
      <section className={`hero${heroVideoReady ? " hero-video-ready" : ""}`}>
        <img className="hero-poster" src="/images/nexacart-fragrance-poster.svg" alt="" aria-hidden="true" fetchPriority="high" />
        {!reducedMotion && <video
          className="hero-video"
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          poster="/images/nexacart-fragrance-poster.svg"
          aria-hidden="true"
          onCanPlay={() => setHeroVideoReady(true)}
          onError={() => setHeroVideoReady(false)}
        >
          <source src="/videos/nexacart-fragrance-hero.mp4" type="video/mp4" />
        </video>}
        <div className="hero-content">
          {activeSales[0] ? <div className="hero-promotion">
            <span className="hero-promotion-kicker"><Sparkles size={13} /> SPECIAL FRAGRANCE OFFER</span>
            <strong>{activeSales[0].name}</strong>
            {(() => {
              const sale = activeSales[0];
              const productDiscount = Math.max(0, ...(sale.products || []).map((product) => Number(product.sale_discount_percent) || 0));
              const discount = sale.discount_type === "percentage" ? Number(sale.discount_value) : productDiscount;
              return discount > 0 ? <span className="hero-promotion-discount">{discount.toLocaleString("en-PK", { maximumFractionDigits: 2 })}% OFF</span> : null;
            })()}
          </div> : <span className="eyebrow"><Sparkles size={15} /> THE SIGNATURE COLLECTION</span>}

          <h1>FIND YOUR<br /><em>SIGNATURE<br className="hero-mobile-break" /> SCENT.</em></h1>
          <p>Discover exceptional fragrances<br className="hero-mobile-break" /> that leave a lasting impression.</p>

          <div className="hero-actions">
            <a href="#shop" className="hero-button hero-button-primary">SHOP COLLECTION <ArrowRight size={16} /></a>
            <Link to={activeSales[0] ? `/sale#sale-products-${activeSales[0].id}` : "/sale"} onClick={handleHeroSaleNavigation} className="hero-button hero-button-secondary">EXPLORE SALE <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      {activeSales[0] && <section className="home-sale-section">
        <div className="home-sale-heading">
          <div>
            <span className="eyebrow"><Sparkles size={14} /> LIMITED-TIME OFFERS</span>
            <h2>{activeSales[0].name}</h2>
            <p>{activeSales[0].description || "A considered collection, offered for a limited time."}</p>
            <div className="home-sale-timer">OFFER ENDS IN <SaleCountdown endsAt={activeSales[0].ends_at} /></div>
          </div>
          <Link to="/sale" className="home-sale-link">EXPLORE ALL OFFERS <ArrowRight size={16} /></Link>
        </div>
        <div className="home-sale-products">{activeSales[0].products.slice(0, 4).map((product) => <SaleProductCard key={product.id} product={product} />)}</div>
      </section>}

      {/* Collections */}
      <section className="collections" id="collections">
        <div className="section-heading">
          <span className="eyebrow">CURATED FOR YOU</span>
          <h2>Explore Our Collections</h2>
        </div>

        <div className="collection-list">
          {["Men", "Women", "Unisex", "Oud & Attars"].map((category) => (
            <button
              className="collection-item"
              key={category}
              onClick={() => {
                setSelectedCategories([category]);
                document.getElementById("shop").scrollIntoView({
                  behavior: "smooth",
                });
              }}
            >
              {category}
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </section>

      {/* Products */}
      <section className="shop-section" id="shop">
        <div className="shop-heading">
          <div>
            <span className="eyebrow">THE NEXACART EDIT</span>
            <h2>Discover Our Fragrances</h2>
            <p>Exceptional scents for every occasion.</p>
          </div>

          <div className="shop-controls">
            <button
              type="button"
              className="mobile-filters-trigger"
              onClick={() => setMobileFiltersOpen(true)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="shop-filters-panel"
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filters</span>
              {activeFilterChips.length > 0 && (
                <span className="filters-count-pill">{activeFilterChips.length}</span>
              )}
            </button>

            <div className="search-box">
              <Search size={18} />

              <input
                type="search"
                placeholder="Search perfumes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="sort-select"
                aria-label="Sort fragrances"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest arrivals</option>
                <option value="low-high">Price: Low to High</option>
                <option value="high-low">Price: High to Low</option>
                <option value="highest-rated">Highest rated</option>
                <option value="most-popular">Most popular</option>
              </select>
            </div>
          </div>
        </div>

        {/* Quick Category Pills */}
        <div className="category-filters">
          <button
            type="button"
            className={selectedCategories.length === 0 ? "filter active" : "filter"}
            onClick={() => setSelectedCategories([])}
          >
            All
          </button>
          {categoryOptions.map((category) => (
            <button
              type="button"
              key={category.name}
              className={
                selectedCategories.includes(category.name) ? "filter active" : "filter"
              }
              onClick={() => toggleItem(setSelectedCategories, category.name)}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="shop-layout">
          <ShopFilters
            mobileOpen={mobileFiltersOpen}
            onCloseMobile={() => setMobileFiltersOpen(false)}
            priceBounds={priceBounds}
            priceRange={priceRange}
            onPriceChange={setCustomPriceRange}
            categoryOptions={categoryOptions}
            selectedCategories={selectedCategories}
            onToggleCategory={(cat) => toggleItem(setSelectedCategories, cat)}
            brandOptions={brandOptions}
            selectedBrands={selectedBrands}
            onToggleBrand={(brand) => toggleItem(setSelectedBrands, brand)}
            fragranceTypeOptions={fragranceTypeOptions}
            selectedFragranceTypes={selectedFragranceTypes}
            onToggleFragranceType={(type) => toggleItem(setSelectedFragranceTypes, type)}
            concentrationOptions={concentrationOptions}
            selectedConcentrations={selectedConcentrations}
            onToggleConcentration={(value) => toggleItem(setSelectedConcentrations, value)}
            scentFamilyOptions={scentFamilyOptions}
            selectedScentFamilies={selectedScentFamilies}
            onToggleScentFamily={(value) => toggleItem(setSelectedScentFamilies, value)}
            ratingOptions={ratingOptions}
            minRating={minRating}
            onSelectRating={setMinRating}
            availabilityCounts={availabilityCounts}
            selectedAvailability={selectedAvailability}
            onToggleAvailability={(avail) => toggleItem(setSelectedAvailability, avail)}
            discountCounts={discountCounts}
            selectedDiscounts={selectedDiscounts}
            onToggleDiscount={(disc) => toggleItem(setSelectedDiscounts, disc)}
            activeFilterCount={activeFilterChips.length}
            matchingCount={filteredProducts.length}
            onClearAll={clearAllFilters}
          />

          <div className="shop-catalog-column">
            {!loading && !error && (
              <div className="shop-results-bar">
                <p className="shop-results-count">
                  Showing <strong>{filteredProducts.length}</strong> of{" "}
                  <strong>{products.length}</strong>{" "}
                  {products.length === 1 ? "fragrance" : "fragrances"}
                </p>
              </div>
            )}

            <ActiveFilterChips
              chips={activeFilterChips}
              onClearAll={clearAllFilters}
            />

            {loading && <p className="status-message">Loading fragrances...</p>}

            {error && <p className="error-message">{error}</p>}

            {!loading && !error && filteredProducts.length === 0 && (
              <div className="shop-empty-state">
                <Sparkles size={28} aria-hidden="true" />
                <h3>No fragrances match your filters</h3>
                <p>
                  Try adjusting your price range, ratings, or selected categories to explore more scents.
                </p>
                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    className="empty-state-clear-btn"
                    onClick={clearAllFilters}
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            )}

            <div className="product-grid">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  ratingInfo={ratingsByProductId.get(Number(product.id)) || null}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <ProductRecommendationsSection
        id="popular-perfumes"
        eyebrow="MOST CHOSEN SCENTS"
        title="Popular Perfumes"
        subtitle="Customer favorites ranked by real orders placed at NexaCart."
        products={popularProducts}
        ratingsByProductId={ratingsByProductId}
        variant="cream"
      />

      <ProductRecommendationsSection
        id="recently-viewed"
        eyebrow="YOUR BROWSING HISTORY"
        title="Recently Viewed"
        subtitle="Fragrances you explored recently, ready to revisit."
        products={recentlyViewedProducts}
        ratingsByProductId={ratingsByProductId}
        variant={popularProducts.length > 0 ? "white" : "cream"}
      />

      {/* About */}
      <section className="about-section" id="about">
        <span className="eyebrow">MORE THAN A FRAGRANCE</span>

        <h2>Your scent. Your story.</h2>

        <p>
          At NexaCart, we believe fragrance is more than a finishing touch. It
          is an expression of personality, elegance and individuality.
        </p>
      </section>

      <StoreFooter />
    </div>
  );
}

// Protect admin pages from unauthorized access
function ProtectedAdminRoute({ children }) {
  // Admin session is an HttpOnly cookie; verify it with the backend.
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;
    getAdminProfile()
      .then((admin) => {
        if (active) setStatus(admin ? "allowed" : "denied");
      })
      .catch(() => {
        if (active) setStatus("denied");
      });
    return () => {
      active = false;
    };
  }, []);

  if (status === "checking") return null;
  if (status !== "allowed") {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

function mergeCartItems(baseItems = [], incomingItems = []) {
  const merged = Array.isArray(baseItems) ? baseItems.map((item) => ({ ...item })) : [];
  for (const incoming of Array.isArray(incomingItems) ? incomingItems : []) {
    if (!incoming || !Number.isInteger(Number(incoming.id))) continue;
    const id = Number(incoming.id);
    const existing = merged.find((entry) => Number(entry.id) === id);
    if (existing) {
      const maxStock = Number(incoming.stock ?? existing.stock) || 1;
      existing.quantity = Math.min(
        (Number(existing.quantity) || 0) + (Number(incoming.quantity) || 1),
        maxStock,
      );
      existing.stock = maxStock;
    } else {
      merged.push({ ...incoming, id });
    }
  }
  return merged;
}

// Main Application with React Router
function App() {
  const dispatch = useDispatch();
  const [customer, setCustomer] = useState(null);
  const [customerLoading, setCustomerLoading] = useState(true);
  const cartItems = useSelector((state) => state.cart.items);
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const cartOwnerRef = useRef(null);
  const isHydratingRef = useRef(false);
  const authVersionRef = useRef(0);

  const updateCustomer = useCallback((nextCustomer) => {
    authVersionRef.current += 1;
    setCustomer(nextCustomer);
    setCustomerLoading(false);
  }, []);
useEffect(() => {
  const version = ++authVersionRef.current;
  let active = true;

  getCustomerProfile()
    .then((profile) => {
      if (active && version === authVersionRef.current) {
        setCustomer(profile);
      }
    })
    .catch((error) => {
      if (active && version === authVersionRef.current && error?.status === 401) {
        setCustomer(null);
      }
    })
    .finally(() => {
      if (active && version === authVersionRef.current) {
        setCustomerLoading(false);
      }
    });

  return () => {
    active = false;
  };
}, []);

const handleLogout = async () => {
  authVersionRef.current += 1;
  try {
    await logoutCustomer();
  } catch (error) {
    void error;
  }
  setCustomer(null);
};


  useEffect(() => {
    if (customerLoading) return;

    const newOwner = customer ? `customer_${customer.id}` : "guest";
    if (newOwner === cartOwnerRef.current) return;

    const previousOwner = cartOwnerRef.current;
    const currentState = store.getState();

    if (previousOwner) {
      try {
        localStorage.setItem(`nexacart_cart_${previousOwner}`, JSON.stringify(currentState.cart.items));
        localStorage.setItem(`nexacart_wishlist_${previousOwner}`, JSON.stringify(currentState.wishlist.items));
      } catch (error) { void error; }
    }

    cartOwnerRef.current = newOwner;
    isHydratingRef.current = true;
    let nextCart = [];
    let nextWishlist = [];
    try {
      nextCart = JSON.parse(localStorage.getItem(`nexacart_cart_${newOwner}`) || "[]");
      nextWishlist = JSON.parse(localStorage.getItem(`nexacart_wishlist_${newOwner}`) || "[]");
    } catch (error) { void error; }

    if (!Array.isArray(nextCart)) nextCart = [];
    if (!Array.isArray(nextWishlist)) nextWishlist = [];

    if (!previousOwner || (previousOwner === "guest" && newOwner.startsWith("customer_"))) {
      nextCart = mergeCartItems(nextCart, currentState.cart.items);
      if (previousOwner === "guest" && newOwner.startsWith("customer_")) {
        try {
          localStorage.removeItem("nexacart_cart_guest");
        } catch (error) { void error; }
      }
    }

    dispatch(hydrateCart(nextCart));
    dispatch(hydrateWishlist(nextWishlist));
    queueMicrotask(() => { isHydratingRef.current = false; });
  }, [customer, customerLoading, dispatch]);

  useEffect(() => {
    if (isHydratingRef.current || !cartOwnerRef.current) return;
    try {
      localStorage.setItem(`nexacart_cart_${cartOwnerRef.current}`, JSON.stringify(cartItems));
    } catch (error) { void error; }
  }, [cartItems]);

  useEffect(() => {
    if (isHydratingRef.current || !cartOwnerRef.current) return;
    try {
      localStorage.setItem(`nexacart_wishlist_${cartOwnerRef.current}`, JSON.stringify(wishlistItems));
    } catch (error) { void error; }
  }, [wishlistItems]);
  const contextValue = { customer, setCustomer: updateCustomer, handleLogout, customerLoading };
  return (
    <CustomerContext.Provider value={contextValue}>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<StoreLayout />}>
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order-success" element={<OrderSuccess />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/sale" element={<SalePage />} />
        <Route path="/info/:slug" element={<CustomerInfoPage />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/account" element={<CustomerAccount />} />
        <Route path="/orders/:id/track" element={<OrderTracking />} />
        </Route>
        <Route path="/admin/login" element={<AdminLogin />} />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedAdminRoute>
              <AdminDashboard />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin/products/add"
          element={
            <ProtectedAdminRoute>
              <AddProduct />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin/products/edit/:id"
          element={
            <ProtectedAdminRoute>
              <EditProduct />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <ProtectedAdminRoute>
              <AdminOrders />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="/admin/sales"
          element={
            <ProtectedAdminRoute>
              <SalesManagement />
            </ProtectedAdminRoute>
          }
        />
      </Routes>
    </BrowserRouter>
    </CustomerContext.Provider>
  );
}

export default App;
