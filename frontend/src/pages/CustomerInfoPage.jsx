import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { footerConfig } from "../config/footerConfig";
import "./CustomerInfoPage.css";

const information = {
  "our-story": {
    title: "Our Story",
    intro: "Find Your Signature Scent.",
    paragraphs: [
      "NexaCart is a fragrance store built around a simple idea: a scent can be a personal expression of character and individuality.",
      "The store brings product discovery, fragrance categories, wishlists, shopping bags and order history together in one place.",
    ],
  },
  about: {
    title: "About NexaCart",
    intro: "A considered place to explore fragrance.",
    paragraphs: [
      "NexaCart offers a curated online selection of fragrances. Browse by category, compare product details and save items to a wishlist while you discover a scent that suits you.",
      "Current product, price and availability details are shown on the relevant product pages and during checkout.",
    ],
  },
  "why-nexacart": {
    title: "Why Choose NexaCart",
    intro: "A clear, convenient way to explore your next scent.",
    paragraphs: [
      "Browse fragrance categories, search the collection, review product information, save favourites and manage your shopping bag from your account.",
      "When active offers are available, they are displayed using the current store offer data. Product availability and pricing are shown by the store at the time of browsing and checkout.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "Privacy information is being prepared.",
    paragraphs: [
      "A complete privacy policy has not yet been published for NexaCart. This notice does not describe or change how account, order or other information is handled.",
      "Please check back for the full policy before relying on privacy terms. No privacy commitments are stated on this placeholder page.",
    ],
  },
  terms: {
    title: "Terms & Conditions",
    intro: "Terms are being prepared.",
    paragraphs: [
      "Full terms and conditions have not yet been published for NexaCart. This page is a notice that terms are unavailable; it is not a substitute for the store’s terms of sale.",
      "Please review the completed terms when they are made available before placing an order.",
    ],
  },
  returns: {
    title: "Return & Refund Policy",
    intro: "Return and refund details are not yet available.",
    paragraphs: [
      "NexaCart has not provided return or refund terms in this project. This page does not establish return eligibility, time limits, refund methods or a claims process.",
      "Please review the store’s published policy when it becomes available before ordering.",
    ],
  },
  shipping: {
    title: "Shipping Information",
    intro: "Shipping details are not yet available.",
    paragraphs: [
      "Delivery areas, delivery estimates, fees and fulfilment details have not been provided for this page. No delivery time or shipping promise is made here.",
      "Please check the information presented by the store during checkout and return to this page when full shipping details are published.",
    ],
  },
};

const questions = [
  ["How do I browse fragrances?", "Use the Shop links to browse by category, search the collection or open a product for its details."],
  ["How do I place an order?", "Add available products to your shopping cart and continue to checkout to review the order."],
  ["Where can I see my orders?", "Sign in and open My Account to view the order history connected to your account.", "/account#order-history", "View My Orders"],
  ["Where can I find current offers?", "The Sale page displays active offers and their eligible products when offers are available.", "/sale", "View Special Offers"],
  ["What are the return and shipping terms?", "Full return and shipping information has not yet been provided. The linked pages say what is currently available.", "/info/returns", "Return & Shipping Information"],
];

export default function CustomerInfoPage() {
  const { slug } = useParams();
  const page = information[slug];

  if (slug === "contact") {
    return <main className="customer-info-page">
      <div className="customer-info-inner">
        <Link className="customer-info-back" to="/"><ArrowLeft size={15} /> Back to store</Link>
        <span className="eyebrow">NEXACART CUSTOMER CARE</span>
        <h1>Contact Us</h1>
        <p className="customer-info-intro">We want to make it easy to find the right help.</p>
        <section className="customer-info-card">
          <Mail size={21} />
          <div>
            <h2>Customer support</h2>
            {footerConfig.supportEmail && <p>Email <a href={`mailto:${footerConfig.supportEmail}`}>{footerConfig.supportEmail}</a>.</p>}
            {footerConfig.whatsappNumber && <p><a href={`https://wa.me/${footerConfig.whatsappNumber.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">Contact NexaCart on WhatsApp</a></p>}
            {!footerConfig.supportEmail && !footerConfig.whatsappNumber && <p>A customer support email and WhatsApp number have not been configured for this store yet.</p>}
            <p>Store country: {footerConfig.country}.</p>
          </div>
        </section>
        <Link className="customer-info-action" to="/info/faq">Browse frequently asked questions <ArrowRight size={15} /></Link>
      </div>
    </main>;
  }

  if (slug === "faq") {
    return <main className="customer-info-page">
      <div className="customer-info-inner">
        <Link className="customer-info-back" to="/"><ArrowLeft size={15} /> Back to store</Link>
        <span className="eyebrow">HERE TO HELP</span>
        <h1>Frequently Asked Questions</h1>
        <p className="customer-info-intro">Helpful information about using the NexaCart store.</p>
        <div className="customer-info-faq">{questions.map(([question, answer, to, linkText]) => <section key={question}>
          <h2>{question}</h2><p>{answer}</p>{to && <Link to={to}>{linkText} <ArrowRight size={14} /></Link>}
        </section>)}</div>
      </div>
    </main>;
  }

  if (!page) return <main className="customer-info-page"><div className="customer-info-inner"><span className="eyebrow">NEXACART</span><h1>Information page not found</h1><Link className="customer-info-action" to="/">Return to the store <ArrowRight size={15} /></Link></div></main>;

  return <main className="customer-info-page">
    <div className="customer-info-inner">
      <Link className="customer-info-back" to="/"><ArrowLeft size={15} /> Back to store</Link>
      <span className="eyebrow">NEXACART</span>
      <h1>{page.title}</h1>
      <p className="customer-info-intro">{page.intro}</p>
      <article className="customer-info-copy">{page.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</article>
      <Link className="customer-info-action" to="/#shop">Explore fragrances <ArrowRight size={15} /></Link>
    </div>
  </main>;
}
