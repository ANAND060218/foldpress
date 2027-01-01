"use client";
import { useEffect, useState } from "react";
export function Offline() {
  const [off, set] = useState(false);
  useEffect(() => {
    const update = () => set(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return off ? (
    <div role="status" className="offlineFlag">
      Offline · Local drafts only
    </div>
  ) : null;
}
