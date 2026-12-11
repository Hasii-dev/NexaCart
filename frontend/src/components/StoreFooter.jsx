import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { footerConfig } from "../config/footerConfig";
import { API_URL } from "../config/api";
import "./StoreFooter.css";

const shopLinks = [
  { label: "All Products", to: "/#shop" },
  { label: "Men’s Perfumes", to: "/?category=Men#shop", category: "Men" },
  { label: "Women’s Perfumes", to: "/?category=Women#shop", category: "Women" },
  { label: "Unisex Fragrances", to: "/?category=Unisex#shop", category: "Unisex" },
  { label: "Oud & Attars", to: "/?category=Oud%20%26%20Attars#shop", category: "Oud & Attars" },
  { label: "Body Mists", to: "/?category=Body%20Mists#shop", category: "Body Mists" },
  { label: "Gift Sets", to: "/?category=Gift%20Sets#shop", category: "Gift Sets" },
  { label: "Best Sellers", to: "/?sort=featured#shop", sort: "featured" },
  { label: "Special Offers", to: "/sale" },
];

const careLinks = [
  ["My Account", "/account"], ["Login / Register", "/login"],
  ["My Orders", "/account#order-history"], ["My Wishlist", "/wishlist"],
  ["Shopping Cart", "/cart"], ["Contact Us", "/info/contact"], ["Frequently Asked Questions", "/info/faq"],
  ["Admin Login", "/admin/login"],
];

const aboutLinks = [
  ["Our Story", "/info/our-story"], ["About Us", "/info/about"], ["Why Choose NexaCart", "/info/why-nexacart"],
  ["Privacy Policy", "/info/privacy"], ["Terms & Conditions", "/info/terms"],
  ["Return & Refund Policy", "/info/returns"], ["Shipping Information", "/info/shipping"],
];

const socials = ["instagram", "facebook", "tiktok", "youtube"];
const socialLabels = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube" };

function SocialIcon({ type }) {
  if (type === "instagram") return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.7" cy="6.6" r=".8" fill="currentColor" stroke="none" /></svg>;
  if (type === "facebook") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.2 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.2H8v3.1h2.8v8" /></svg>;
  if (type === "tiktok") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.2a4.3 4.3 0 1 1-3.5-4.2M14 3c.5 3.2 2.5 5.1 5.5 5.4" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4" /><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none" /></svg>;
}

function FooterLink({ to, category, sort, children }) {
  const handleClick = () => {
    if (!to.includes("#shop")) return;
    window.dispatchEvent(new CustomEvent("nexacart:footer-shop-filter", { detail: { category: category || "All", sort: sort || "featured" } }));
    window.setTimeout(() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }), 120);
  };

  return <Link to={to} onClick={handleClick}>{children}</Link>;
}

function FooterColumn({ title, children }) {
  return <section className="store-footer-column"><h2>{title}</h2><ul>{children}</ul></section>;
}

export default function StoreFooter() {
  const [email, setEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [newsletterError, setNewsletterError] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);

  const subscribe = async (event) => {
    event.preventDefault();
    setNewsletterMessage("");
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setNewsletterError(true);
      setNewsletterMessage("Enter a valid email address.");
      return;
    }

    setNewsletterLoading(true);
    setNewsletterError(false);
    try {
      const response = await fetch(`${API_URL}/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "We could not save your subscription. Please try again later.");
      }

      setEmail("");
      setNewsletterMessage(data.status === "already_subscribed"
        ? "This email is already subscribed. No email was sent."
        : "Thanks for subscribing. Your opt-in is saved; no email was sent.");
    } catch (error) {
      setNewsletterError(true);
      setNewsletterMessage(error instanceof TypeError
        ? "We could not reach the subscription service. Please try again later."
        : error.message || "We could not save your subscription. Please try again later.");
    } finally {
      setNewsletterLoading(false);
    }
  };

  const emailHref = footerConfig.supportEmail ? `mailto:${footerConfig.supportEmail}` : "";
  const whatsappDigits = footerConfig.whatsappNumber.replace(/\D/g, "");

  return <footer className="store-footer" id="site-footer">
    <div className="store-footer-inner">
      <section className="store-footer-newsletter" aria-labelledby="footer-newsletter-title">
        <div>
          <span className="store-footer-kicker">A NOTE FROM NEXACART</span>
          <h2 id="footer-newsletter-title">JOIN THE NEXACART<br className="store-footer-mobile-break" /> COMMUNITY</h2>
          <p>Be the first to discover new fragrances, new arrivals<br className="store-footer-mobile-break" /> and exclusive offers.</p>
        </div>
        <form className="store-footer-newsletter-form" onSubmit={subscribe}>
          <label className="store-footer-sr-only" htmlFor="footer-newsletter-email">Email address</label>
          <div className="store-footer-email-row">
            <input id="footer-newsletter-email" type="email" autoComplete="email" maxLength={254} placeholder="Your email address" value={email} onChange={(event) => setEmail(event.target.value)} required aria-describedby="footer-newsletter-status" />
            <button type="submit" disabled={newsletterLoading}>{newsletterLoading ? "SUBSCRIBING…" : "SUBSCRIBE"} <ArrowRight size={15} /></button>
          </div>
          <p id="footer-newsletter-status" className={`store-footer-newsletter-status${newsletterError ? " is-error" : newsletterMessage ? " is-success" : ""}`} role="status" aria-live="polite">
            {newsletterMessage || "Subscribe to opt in. No marketing emails are sent by this feature yet."}
          </p>
        </form>
      </section>

      <div className="store-footer-main">
        <section className="store-footer-brand">
          <Link to="/" className="store-footer-logo">NEXA<span>CART</span></Link>
          <p className="store-footer-tagline">Find Your Signature Scent.</p>
          <p className="store-footer-description">Discover exceptional fragrances that express your personality and leave a lasting impression.</p>
          <div className="store-footer-socials" aria-label="NexaCart social media">
            {socials.map((key) => {
              const label = socialLabels[key];
              const url = footerConfig.socialLinks[key]?.trim();
              return url
                ? <a key={key} href={url} target="_blank" rel="noreferrer" aria-label={`NexaCart on ${label}`}><SocialIcon type={key} /></a>
                : <span key={key} title={`${label} account not configured`} aria-label={`${label} account not configured`}><SocialIcon type={key} /></span>;
            })}
          </div>
          <small className="store-footer-social-note">Official social links will appear here when configured.</small>
        </section>

        <FooterColumn title="SHOP">
          {shopLinks.map((item) => <li key={item.label}><FooterLink to={item.to} category={item.category} sort={item.sort}>{item.label}</FooterLink></li>)}
        </FooterColumn>

        <FooterColumn title="CUSTOMER CARE">
          {careLinks.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}
        </FooterColumn>

        <FooterColumn title="ABOUT NEXACART">
          {aboutLinks.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}
        </FooterColumn>

        <section className="store-footer-column store-footer-contact">
          <h2>CONTACT</h2>
          <p>Customer care</p>
          {emailHref
            ? <a className="store-footer-contact-link" href={emailHref}>{footerConfig.supportEmail}</a>
            : <span className="store-footer-unconfigured">Support email not configured</span>}
          <p className="store-footer-country">Country <strong>{footerConfig.country}</strong></p>
          <Link className="store-footer-contact-cta" to="/info/contact">CONTACT US <ArrowUpRight size={14} /></Link>
          {whatsappDigits
            ? <a className="store-footer-contact-link store-footer-whatsapp" href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noreferrer">WhatsApp support</a>
            : <span className="store-footer-unconfigured store-footer-whatsapp">WhatsApp is not configured</span>}
        </section>
      </div>

      <div className="store-footer-bottom">
        <span>© {new Date().getFullYear()} NexaCart. All rights reserved.</span>
        <div><Link to="/info/privacy">Privacy Policy</Link><Link to="/info/terms">Terms &amp; Conditions</Link></div>
        <span className="store-footer-made">Made for fragrance lovers</span>
      </div>
      <small className="store-footer-attribution">Designed &amp; developed by Hasib Zahid</small>
    </div>
  </footer>;
}
