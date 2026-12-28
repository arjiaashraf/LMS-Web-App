import { useState } from "react";

// Website kholte waqt sirf pehli dafa: naam harf ba harf, phir parda upar.
export default function Loader() {
  const [show] = useState(() => {
    try {
      if (sessionStorage.getItem("c95-intro")) return false;
      sessionStorage.setItem("c95-intro", "1");
    } catch { return false; }
    return true;
  });
  if (!show) return null;
  return (
    <div className="s-loader" aria-hidden="true">
      <p className="s-display">{[..."CAMPUS95"].map((letter, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }} className={i > 5 ? "s-orange" : undefined}>{letter}</span>)}</p>
      <i />
      <small>Success ahead</small>
    </div>
  );
}
