import React, { useState } from "react";

const answers = [
  { keys: ["price", "qimat", "cost", "kitna"], text: "Perfumes ki prices shop page par hain. Budget bata dein, main best option suggest kar dunga." },
  { keys: ["delivery", "shipping", "parcel"], text: "Delivery Pakistan bhar mein available hai. Order ke baad confirmation milegi." },
  { keys: ["order", "buy", "kharid"], text: "Product select karke Add to Cart karein, phir checkout par name, phone aur address dein." },
  { keys: ["long lasting", "lasting", "der tak"], text: "Long-lasting fragrances ke liye shop mein 'long lasting' search karein ya budget bata dein." },
  { keys: ["gift", "tohfa"], text: "Gift ke liye premium perfumes best hain. Male ya female ke liye chahiye?" },
];

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Assalamualaikum! NexaCart mein khush amdeed. Price, delivery ya order mein madad chahiye?" }]);
  const [input, setInput] = useState("");

  const send = () => {
    const q = input.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    const found = answers.find((a) => a.keys.some((k) => lower.includes(k)));
    setMsgs((m) => [...m, { from: "user", text: q }, { from: "bot", text: found ? found.text : "Samajh gaya. Price, delivery, order ya gift ke baare mein pooch lein, main madad kar dunga." }]);
    setInput("");
  };

  return (
    <div style={{ position: "fixed", right: 16, bottom: 16, zIndex: 9999, fontFamily: "sans-serif" }}>
      {open && (
        <div style={{ width: 320, maxWidth: "90vw", background: "#fff", borderRadius: 16, boxShadow: "0 10px 40px rgba(0,0,0,.25)", overflow: "hidden", marginBottom: 10 }}>
          <div style={{ background: "#111", color: "#fff", padding: 12, fontWeight: 700 }}>NexaCart Assistant</div>
          <div style={{ height: 280, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ alignSelf: m.from === "user" ? "flex-end" : "flex-start", background: m.from === "user" ? "#111" : "#f1f1f1", color: m.from === "user" ? "#fff" : "#111", padding: "8px 10px", borderRadius: 12, maxWidth: "85%", fontSize: 14 }}>{m.text}</div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, padding: 10, borderTop: "1px solid #eee" }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Message likhein..." style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid #ddd" }} />
            <button onClick={send} style={{ background: "#111", color: "#fff", border: 0, borderRadius: 10, padding: "0 14px" }}>Send</button>
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} style={{ background: "#111", color: "#fff", border: 0, borderRadius: 999, padding: "12px 18px", cursor: "pointer", boxShadow: "0 8px 24px rgba(0,0,0,.3)" }}>
        {open ? "Close" : "Chat karein"}
      </button>
    </div>
  );
}
