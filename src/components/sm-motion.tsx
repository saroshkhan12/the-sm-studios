"use client";
import { useEffect,useRef,type CSSProperties } from "react";
export const indeterminateVariants=["spinner-arc","bouncing-dots","pulse-rings","indeterminate-bar","skeleton-shimmer","orbit","equalizer-bars","square-morph","dot-grid-wave","infinity-trail","flipping-square","gradient-ring","typing-dots","spoke-spinner","chasing-squares","text-shimmer","bouncing-ball"] as const;
export const determinateVariants=["liquid-fill","percent-bar","battery-charge"] as const;
type Base={label:string;size?:"small"|"medium"|"large";className?:string;decorative?:boolean};
type Props=Base & ({variant:typeof indeterminateVariants[number];progress?:never}|{variant:typeof determinateVariants[number];progress:number});
const counts:Record<string,number>={"bouncing-dots":3,"typing-dots":3,"pulse-rings":3,"equalizer-bars":5,"dot-grid-wave":16,"spoke-spinner":12,"chasing-squares":4,"battery-charge":5};
export function LoadingIndicator(props:Props){
 const {variant,label,size="medium",className="",decorative=false}=props;
 const ref=useRef<HTMLSpanElement>(null);
 const progress=typeof props.progress==="number"&&Number.isFinite(props.progress)?Math.max(0,Math.min(100,props.progress)):0;
 const measured=typeof props.progress==="number";
 useEffect(()=>{const el=ref.current;if(!el)return;let visible=true;const sync=()=>{el.dataset.paused=String(document.hidden||!visible);};const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;sync();}):null;observer?.observe(el);document.addEventListener("visibilitychange",sync);sync();return()=>{observer?.disconnect();document.removeEventListener("visibilitychange",sync);};},[]);
 return <span ref={ref} className={"sm-motion sm-motion-"+size+" "+className} data-sm-motion={variant} role={decorative?undefined:measured?"progressbar":"status"} aria-hidden={decorative||undefined} aria-label={decorative?undefined:label} aria-valuemin={!decorative&&measured?0:undefined} aria-valuemax={!decorative&&measured?100:undefined} aria-valuenow={!decorative&&measured?progress:undefined} style={{"--sm-progress":progress/100} as CSSProperties}>
 <span className="sm-motion-art" aria-hidden="true">
 {variant==="infinity-trail"?<svg viewBox="0 0 80 44"><path d="M40 22C22 -6 2 7 4 22S23 50 40 22S76 -6 76 22S58 50 40 22Z"/></svg>:variant==="text-shimmer"?<span>{label}</span>:Array.from({length:counts[variant]??1},(_,i)=><i key={i} style={{"--sm-i":i,"--sm-segment":Math.max(0,Math.min(1,progress/20-i))} as CSSProperties}/>)}
 </span>{measured&&!decorative&&<span className="sm-motion-value" aria-hidden="true">{Math.round(progress)}%</span>}
 </span>;
}
export function Skeleton({className="",style}:{className?:string;style?:CSSProperties}){return <span aria-hidden="true" className={"sm-skeleton "+className} style={style}/>;}
