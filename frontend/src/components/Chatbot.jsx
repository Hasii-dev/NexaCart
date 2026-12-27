import React, { useEffect, useRef, useState } from "react";

const quick = ["Best perfume?", "Price kitni hai?", "Delivery?", "Gift chahiye", "Order kaise karun?"];

function reply(q, ctx) {
  const s = q.toLowerCase();
  const has = (...w) => w.some((x) => s.includes(x));

  if (has("assalam", "salam", "hello", "hi", "hey")) return "Waalaikum Assalam! Main NexaCart assistant hun. Aapko apne liye perfume chahiye ya gift ke liye?";
  if (has("thank", "shukriya", "jazak")) return "Khushi hui madad karke! Aur kuch poochna ho to bata dein.";
  if (has("bye", "allah hafiz")) return "Allah Hafiz! Umeed hai aapko pasandeeda fragrance milegi.";
  if (has("male", "mard", "boy", "men", "ladka")) { ctx.forWhom = "male"; return "Male ke liye strong aur long-lasting fragrances best rehti hain. Budget kitna rakha hai aapne?"; }
  if (has("female", "ladki", "women", "girl", "aurat")) { ctx.forWhom = "female"; return "Female ke liye soft, floral aur elegant fragrances achi lagti hain. Budget kitna hai?"; }
  if (/\d{3,}/.test(s)) { ctx.budget = s.match(/\d[\d,]*/)[0]; return `Rs ${ctx.budget} budget mein shop page par is range ke perfumes dekh lein. Main suggest karunga pehle bestseller aur long-lasting wale try karein. Aapko strong khushbu pasand hai ya halki?`; }
  if (has("strong", "tez")) return "Strong pasand hai to oud, musk ya woody notes wale perfumes lein, ye der tak rehte hain. Shop mein ye search karke dekh lein.";
  if (has("halki", "light", "soft", "fresh")) return "Halki aur fresh khushbu ke liye citrus ya floral notes best hain, rozana use ke liye perfect.";
  if (has("best", "acha", "recommend", "suggest", "konsa", "kaunsa")) return "Best choice aapki pasand par hai. Male ke liye ya female ke liye? Aur budget bata dein, main exact suggest kar dunga.";
  if (has("price", "qimat", "kitna", "cost", "rate")) return "Har perfume ki price uske page par likhi hai, kuch par sale bhi hai. Aap budget bata dein, main us range mein best bata dunga.";
  if (has("delivery", "shipping", "parcel", "pohanch")) return "Delivery Pakistan bhar mein hoti hai, Rs 10,000 se zyada order par complimentary delivery hai. Order ke baad confirmation milegi.";
  if (has("cash", "cod", "payment", "pay")) return "Checkout par payment options dikh jayengi. Order karte waqt name, phone aur address sahi likhein taake delivery asaan ho.";
  if (has("order", "buy", "kharid", "cart")) return "Asaan hai: pasandeeda perfume kholein, Add to Cart dabayein, phir checkout par name, phone aur address dein. Main step by step bhi bata sakta hun.";
  if (has("gift", "tohfa", "birthday", "anniversary")) return "Gift ke liye premium packing wale perfumes best lagte hain. Kis ke liye hai, male ya female? Budget bhi bata dein.";
  if (has("long", "lasting", "der", "stay")) return "Long-lasting ke liye oud, musk aur woody fragrances lein. Kapron par spray karne se khushbu aur der rehti hai.";
  if (has("original", "asli", "fake", "quality")) return "NexaCart par quality fragrances milti hain. Kisi specific perfume ka naam bata dein, main uski detail bata dunga.";
  if (has("return", "exchange", "wapas", "refund")) return "Agar product mein koi masla ho to order detail ke saath contact karein, team madad karegi.";
  if (has("contact", "phone", "whatsapp", "number")) return "Contact ke liye website ke footer ya contact page par details hain. Yahan bhi pooch lein, main jawab dunga.";
  if (has("sale", "discount", "offer", "off")) return "Abhi Winter Sale chal rahi hai, kuch perfumes par 20% tak off hai. Sale page dekh lein.";
  if (has("yes", "han", "ji", "ok", "theek")) return "Bohat khoob! To phir shop page se apni pasand select karein. Budget ya male/female bata dein to main aur guide kar dunga.";
  if (has("no", "nahi", "na")) return "Koi baat nahi. Jab chahiye ho, main yahin hun. Kuch aur poochna hai?";
  return "Samajh gaya. Aap price, delivery, gift ya best perfume ke baare mein pooch sakte hain. Male ke liye chahiye ya female ke liye?";
}

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Assalamualaikum! Main NexaCart assistant hun. Perfume select karne mein madad karun?" }]);
  const [input, setInput] = useState("");
  const [voice, setVoice] = useState(true);
  const [listening, setListening] = useState(false);
  const ctx = useRef({});
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, typing, open]);

  const send = (text) => {
    const q = (text || input).trim();
    if (!q || typing) return;
    setMsgs((m) => [...m, { from: "user", text: q }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      const ans = reply(q, ctx.current); setMsgs((m) => [...m, { from: "bot", text: ans }]); if (voice && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(ans); u.lang = "ur-PK"; u.rate = 0.95; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }
      setTyping(false);
    }, 900);
  };

  return (
    <div style={{ position: "fixed", right: 16, bottom: 16, zIndex: 9999, fontFamily: "sans-serif" }}>
      {open && (
        <div style={{ width: 340, maxWidth: "92vw", background: "#fff", borderRadius: 18, boxShadow: "0 12px 44px rgba(0,0,0,.28)", overflow: "hidden", marginBottom: 10 }}>
          <div style={{ background: "#111", color: "#fff", padding: "12px 14px" }}>
            <div style={{ fontWeight: 700 }}>NexaCart Assistant</div>
            <div style={{ fontSize: 12, opacity: .8 }}>Online • Urdu / English</div>
          </div>
          <div style={{ height: 300, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 8, background: "#fafafa" }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ alignSelf: m.from === "user" ? "flex-end" : "flex-start", background: m.from === "user" ? "#111" : "#fff", color: m.from === "user" ? "#fff" : "#111", padding: "8px 11px", borderRadius: 14, maxWidth: "86%", fontSize: 14, lineHeight: 1.45, boxShadow: "0 1px 4px rgba(0,0,0,.08)" }}>{m.text}</div>
            ))}
            {typing && <div style={{ alignSelf: "flex-start", background: "#fff", padding: "8px 11px", borderRadius: 14, fontSize: 14, color: "#666" }}>likh raha hai…</div>}
            <div ref={endRef} />
          </div>
          <div style={{ display: "flex", gap: 6, padding: "8px 10px", flexWrap: "wrap", borderTop: "1px solid #eee" }}>
            {quick.map((q) => <button key={q} onClick={() => send(q)} style={{ border: "1px solid #ddd", background: "#fff", borderRadius: 999, padding: "5px 10px", fontSize: 12, cursor: "pointer" }}>{q}</button>)}
          </div>
          <div style={{ display: "flex", gap: 6, padding: 10 }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Message likhein..." style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid #ddd" }} />
            <button onClick={() => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { alert("Voice is browser mein nahi, Chrome use karein"); return; } const r = new SR(); r.lang = "ur-PK"; r.onresult = (e) => send(e.results[0][0].transcript); r.onend = () => setListening(false); setListening(true); r.start(); }} style={{ background: listening ? "#c00" : "#eee", color: listening ? "#fff" : "#111", border: 0, borderRadius: 10, padding: "0 12px", cursor: "pointer" }}>{listening ? "Sun raha..." : "🎤"}</button><button onClick={() => { setVoice(!voice); if (voice) window.speechSynthesis?.cancel(); }} style={{ background: "#eee", border: 0, borderRadius: 10, padding: "0 10px", cursor: "pointer" }}>{voice ? "🔊" : "🔇"}</button><button onClick={() => send()} style={{ background: "#111", color: "#fff", border: 0, borderRadius: 10, padding: "0 14px", cursor: "pointer" }}>Send</button>
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} style={{ background: "#111", color: "#fff", border: 0, borderRadius: 999, padding: "12px 18px", cursor: "pointer", boxShadow: "0 8px 24px rgba(0,0,0,.3)" }}>
        {open ? "Close" : "Chat karein"}
      </button>
    </div>
  );
}
