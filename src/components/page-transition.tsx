"use client";
import { m, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
export function PageTransition({children}:{children:ReactNode}){
 const pathname=usePathname();
 const reduced=useReducedMotion();
 return <m.div key={pathname} initial={reduced?false:{opacity:.97}} animate={{opacity:1}} transition={{duration:reduced?0:.22,ease:[.22,1,.36,1]}}>{children}</m.div>;
}
