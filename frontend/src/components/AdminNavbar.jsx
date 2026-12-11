import { useEffect, useRef, useState } from "react";
import { BadgePercent, LayoutDashboard, LogOut, Menu, Package, ShoppingBag, X } from "lucide-react";

export default function AdminNavbar({ onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = drawerRef.current?.querySelectorAll("a[href], button:not(:disabled)");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleResize = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) setIsOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      else triggerRef.current?.focus();
    };
  }, [isOpen]);

  const closeDrawer = () => setIsOpen(false);

  const handleLogout = () => {
    closeDrawer();
    onLogout();
  };

  return <>
    <button
      ref={triggerRef}
      className="admin-menu-toggle"
      type="button"
      aria-label={isOpen ? "Close admin navigation" : "Open admin navigation"}
      aria-expanded={isOpen}
      aria-controls="admin-navigation"
      onClick={() => setIsOpen((open) => !open)}
    >
      {isOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
    </button>
    {isOpen && <button className="admin-drawer-overlay" type="button" tabIndex={-1} aria-hidden="true" onClick={closeDrawer} />}
    <aside
      ref={drawerRef}
      id="admin-navigation"
      className={`admin-sidebar${isOpen ? " is-open" : ""}`}
      aria-label="Admin navigation"
      aria-modal={isOpen ? "true" : undefined}
      role={isOpen ? "dialog" : undefined}
    >
      <div className="admin-sidebar-heading">
        <div className="admin-sidebar-brand">NEXACART<span>.</span><small>ADMIN PANEL</small></div>
        <button ref={closeRef} className="admin-drawer-close" type="button" aria-label="Close admin navigation" onClick={closeDrawer}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="Admin pages">
        <a href="#overview" className="admin-nav-active" onClick={closeDrawer}><LayoutDashboard size={19} aria-hidden="true"/><span>Dashboard</span></a>
        <a href="#products" onClick={closeDrawer}><Package size={19} aria-hidden="true"/><span>Products</span></a>
        <a href="/admin/orders" onClick={closeDrawer}><ShoppingBag size={19} aria-hidden="true"/><span>Orders</span></a>
        <a href="/admin/sales" onClick={closeDrawer}><BadgePercent size={19} aria-hidden="true"/><span>Sales &amp; Discounts</span></a>
      </nav>
      <button className="admin-logout" type="button" onClick={handleLogout}><LogOut size={18} aria-hidden="true"/><span>Logout</span></button>
    </aside>
  </>;
}
