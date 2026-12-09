import { Link, Outlet, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Heart, LogOut, ShoppingBag, UserRound } from "lucide-react";
import StoreFooter from "./StoreFooter";
import { CustomerContext } from "../utils/customerAuth";
import { useContext } from "react";

export default function StoreLayout() {
  const navigate = useNavigate();
  const { customer, handleLogout } = useContext(CustomerContext);
  const signedIn = Boolean(customer);
  const cartCount = useSelector((state) => state.cart.items.reduce((count, item) => count + item.quantity, 0));
  const wishlistCount = useSelector((state) => state.wishlist.items.length);

  const logout = async () => {
    try { await handleLogout(); } catch (error) { void error; }
    navigate("/", { replace: true });
  };

  return <>
    <header className="store-header">
      <Link className="store-brand" to="/">NEXA<span>CART.</span><small>Find Your Signature Scent.</small></Link>
      <nav className="store-nav" aria-label="Store navigation">
        <Link to="/">Shop</Link>
        <Link to="/wishlist"><Heart size={17} /> Wishlist{wishlistCount > 0 && <span className="cart-count">{wishlistCount}</span>}</Link>
        <Link to="/cart"><ShoppingBag size={17} /> Cart{cartCount > 0 && <span className="cart-count">{cartCount}</span>}</Link>
        {signedIn ? <><Link to="/account"><UserRound size={17} /> Account</Link><button type="button" onClick={logout}><LogOut size={16} /> Logout</button></> : <Link to="/login"><UserRound size={17} /> Sign in</Link>}
      </nav>
    </header>
    <Outlet />
    <StoreFooter />
  </>;
}
