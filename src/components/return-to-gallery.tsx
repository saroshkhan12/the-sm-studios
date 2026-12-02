"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function ReturnToGallery() {
  const [href, setHref] = useState("/shop");
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("sm-shop-return");
      if (!saved) return;
      const url = new URL(saved, window.location.origin);
      if (url.origin === window.location.origin && url.pathname === "/shop") {
        setHref(url.pathname + url.search);
      }
    } catch {}
  }, []);
  return <Link href={href}>Shop</Link>;
}
