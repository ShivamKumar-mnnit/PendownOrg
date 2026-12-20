import { useEffect, useState } from "react";

// Five seconds between Start and the first question: a small robot explains the rules.

const LINES = ["Hi! Your test is about to begin.", "Do it in one go, there is no pause.", "Don't minimise this window or switch tabs.", "Stay in full screen, or your test may end.", "All the best!"];

export default function Bot({ onDone }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= LINES.length) return;
    const t = setTimeout(() => {
      setN(n + 1);
      if (n + 1 === LINES.length) onDone();
    }, 1000);
    return () => clearTimeout(t);
    // Only the step counts: a new onDone must not start the second again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const i = Math.min(n, LINES.length - 1);
  return (
    <div className="bot">
      <div className="tk-side-grid" aria-hidden="true" />
      <p className="bot-say" key={i} role="status">
        {LINES[i]}
      </p>
      <svg className="bot-svg" viewBox="0 0 220 250" aria-hidden="true">
        <ellipse className="bot-shadow" cx="110" cy="240" rx="52" ry="7" />
        <g className="bot-body">
          <line x1="110" y1="22" x2="110" y2="46" stroke="#c9c2ff" strokeWidth="5" strokeLinecap="round" />
          <circle className="bot-bulb" cx="110" cy="17" r="9" fill="#ffd166" />
          <rect x="24" y="78" width="14" height="34" rx="7" fill="#a79bff" />
          <rect x="182" y="78" width="14" height="34" rx="7" fill="#a79bff" />
          <rect x="36" y="44" width="148" height="102" rx="32" fill="#fff" />
          <rect x="50" y="60" width="120" height="70" rx="22" fill="#1b1f5c" />
          <g className="bot-eyes" fill="#7df3cf">
            <rect x="76" y="78" width="15" height="24" rx="7.5" />
            <rect x="129" y="78" width="15" height="24" rx="7.5" />
          </g>
          <path d="M96 112 Q110 123 124 112" fill="none" stroke="#7df3cf" strokeWidth="4.5" strokeLinecap="round" />
          <g className="bot-arm">
            <rect x="172" y="156" width="17" height="48" rx="8.5" fill="#a79bff" />
            <circle cx="180.5" cy="206" r="11" fill="#fff" />
          </g>
          <rect x="31" y="158" width="17" height="46" rx="8.5" fill="#a79bff" />
          <circle cx="39.5" cy="206" r="11" fill="#fff" />
          <rect x="56" y="152" width="108" height="72" rx="26" fill="#fff" />
          <image href="/anobyt-icon.svg" x="92" y="170" width="36" height="36" />
        </g>
      </svg>
      <div className="bot-count" aria-hidden="true">
        {LINES.map((line, k) => (
          <i key={line} className={k <= i ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
