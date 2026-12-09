import { useEffect, useState } from "react";

function remainingTime(endDate, now) {
  const milliseconds = Math.max(0, new Date(endDate).getTime() - now);
  const seconds = Math.floor(milliseconds / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return { days, hours, minutes, seconds: remainder, expired: milliseconds === 0 };
}

export default function SaleCountdown({ endsAt, compact = false }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return <span className="sale-countdown" aria-hidden="true">--:--:--</span>;
  const time = remainingTime(endsAt, now);
  if (time.expired) return <span className="sale-countdown expired">Sale ended</span>;
  const pad = (value) => String(value).padStart(2, "0");

  return (
    <span className={`sale-countdown${compact ? " compact" : ""}`} aria-label={`${time.days} days, ${time.hours} hours, ${time.minutes} minutes remaining`}>
      {time.days > 0 && <><b>{time.days}</b><small>d</small> </>}
      <b>{pad(time.hours)}</b><small>h</small> <b>{pad(time.minutes)}</b><small>m</small> <b>{pad(time.seconds)}</b><small>s</small>
    </span>
  );
}
