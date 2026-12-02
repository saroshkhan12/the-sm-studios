import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

export function GET(_: Request, { params }: { params: { size: string } }) {
  const size = Number(params.size);
  if (![180, 192, 512].includes(size)) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#121110" }}>
      <svg width={size} height={size} viewBox="0 0 512 512">
        <rect width="512" height="512" fill="#211b17" />
        <rect x="68" y="68" width="376" height="376" rx="88" fill="none" stroke="#816b4e" strokeWidth="2"/>
        <path d="M215 185c-22-30-83-29-86 10-3 29 36 32 58 42 28 12 40 28 36 54-7 48-79 55-112 21" fill="none" stroke="#d9bc8e" strokeWidth="24" strokeLinecap="round"/>
        <path d="M237 326V178l70 94 70-94v148" fill="none" stroke="#d9bc8e" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M211 368h90" stroke="#c9aa7c" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    </div>,
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400" } }
  );
}
export function generateStaticParams() {
  return [{ size: "180" }, { size: "192" }, { size: "512" }];
}
