import { useEffect, useRef } from "react";
import { configured } from "./dexo-account-config.js";

/** The dexo.games account button. The sign-in module loads on its own, after the page. */
export function AccountButton() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!configured) return;
    let off = () => {}, gone = false;
    void import("./dexo-account.js").then((m) => {
      if (!gone && box.current) off = m.mountAccount(box.current, { why: "Keep your studio on every device." });
    }).catch(() => {});
    return () => { gone = true; off(); };
  }, []);
  return configured ? <div ref={box} className="front-account" /> : null;
}
