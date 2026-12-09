export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

export function resolveImageUrl(imageUrl) {
  if (!imageUrl || /^(https?:|data:|blob:|\/\/)/i.test(imageUrl)) return imageUrl || "";
  return imageUrl.startsWith("/") ? `${API_ORIGIN}${imageUrl}` : imageUrl;
}
