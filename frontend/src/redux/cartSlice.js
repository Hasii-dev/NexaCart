
import { createSlice } from "@reduxjs/toolkit";

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("nexacart_cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) => item && Number.isInteger(Number(item.id)) && Number(item.id) > 0 && Number.isFinite(Number(item.price)) && Number(item.price) >= 0 && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 && Number.isInteger(Number(item.stock)) && Number(item.stock) >= Number(item.quantity)).map((item) => ({ ...item, id: Number(item.id), quantity: Math.min(Number(item.quantity), Number(item.stock)) }));
  } catch {
    return [];
  }
}

const cartSlice = createSlice({
  name: "cart",
  initialState: {
    items: loadCart(),
  },
  reducers: {
    addToCart: (state, action) => {
      const product = action.payload;
      if (!product || !Number.isInteger(Number(product.id)) || Number(product.stock) < 1) return;
      const id = Number(product.id);
      const stock = Number(product.stock);
      const originalPrice = Number(product.price);
      const salePrice = product.sale_id && product.sale_price != null ? Number(product.sale_price) : null;
      const currentPrice = salePrice != null ? salePrice : originalPrice;
      const existingItem = state.items.find((item) => Number(item.id) === id);

      if (existingItem) {
        Object.assign(existingItem, product, {
          id,
          price: currentPrice,
          original_price: originalPrice,
          sale_discount_amount: salePrice != null ? Number(product.sale_discount_amount) : 0,
          quantity: Math.min(existingItem.quantity + 1, stock),
          stock,
        });
      } else {
        state.items.push({
          ...product,
          id,
          price: currentPrice,
          original_price: originalPrice,
          sale_discount_amount: salePrice != null ? Number(product.sale_discount_amount) : 0,
          quantity: 1,
        });
      }
    },

    removeFromCart: (state, action) => {
      state.items = state.items.filter(
        (item) => item.id !== action.payload
      );
    },

    increaseQuantity: (state, action) => {
      const item = state.items.find((item) => Number(item.id) === Number(action.payload));
      if (item) item.quantity = Math.min(item.quantity + 1, Number(item.stock) || 1);
    },

    decreaseQuantity: (state, action) => {
      const item = state.items.find((item) => Number(item.id) === Number(action.payload));
      if (item && item.quantity > 1) {
        item.quantity -= 1;
      }
    },

    syncCartPrices: (state, action) => {
      for (const product of action.payload || []) {
        const item = state.items.find((entry) => Number(entry.id) === Number(product.id ?? product.product_id));
        if (!item) continue;
        const activeSale = Boolean(product.sale_id);
        const originalPrice = Number(product.original_price ?? product.price);
        const currentPrice = Number(product.sale_price ?? product.current_price ?? product.price);
        item.price = currentPrice;
        item.original_price = originalPrice;
        item.stock = Number(product.stock ?? item.stock);
        item.sale_id = product.sale_id || null;
        item.sale_name = product.sale_name || null;
        item.sale_ends_at = product.sale_ends_at || null;
        item.discount_type = product.discount_type || product.sale_discount_type || null;
        item.discount_value = product.discount_value ?? product.sale_discount_value ?? null;
        item.sale_discount_amount = activeSale
          ? Number(product.sale_discount_amount ?? (originalPrice - currentPrice))
          : 0;
      }
    },

    hydrateCart: (state, action) => {
      state.items = Array.isArray(action.payload) ? action.payload : [];
    },

    clearCart: (state) => {
      state.items = [];
    },
  },
});

export const {
  addToCart,
  removeFromCart,
  increaseQuantity,
  decreaseQuantity,
  syncCartPrices,
  clearCart,
  hydrateCart,
} = cartSlice.actions;

export default cartSlice.reducer;
