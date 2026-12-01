import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 12_000;
const recentSubmissions = new Map<string, number>();

function json(message: string, status: number) {
  return NextResponse.json(
    { message },
    { status, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

class PayloadTooLargeError extends Error {}

async function readJsonBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing request body.");

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // The request is already being rejected; cancellation is best-effort.
        }
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) return json("Message is too large.", 413);

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json("Invalid request format.", 415);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return json("Message is too large.", 413);
    return json("Invalid request.", 400);
  }

  if (!body || typeof body !== "object") return json("Invalid request.", 400);
  const data = body as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const subject = typeof data.subject === "string" ? data.subject.trim().replace(/[\r\n]+/g, " ") : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  const honeypot = typeof data.website === "string" ? data.website.trim() : "";

  // Quietly accept automated honeypot submissions without sending email.
  if (honeypot) return json("Message received.", 200);

  if (!name || name.length > 100 || !subject || subject.length > 150 ||
      !message || message.length > 5000 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json("Please check the form fields and try again.", 400);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const lastSent = recentSubmissions.get(ip) || 0;
  if (now - lastSent < 60_000) return json("Please wait a minute before sending another message.", 429);

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const recipients = (process.env.CONTACT_TO_EMAIL || "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);

  if (!host || !user || !pass || !recipients.length || !Number.isFinite(port)) {
    console.error("Contact email is not configured: missing SMTP environment variables.");
    return json("The contact form is temporarily unavailable. Please try again later.", 503);
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    await transporter.sendMail({
      from: { name: "THE SM STUDIOS Website", address: user },
      to: recipients,
      replyTo: { name, address: email },
      subject: `Website enquiry: ${subject}`,
      text: `New contact form enquiry\n\nName: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}`,
    });

    recentSubmissions.set(ip, now);
    for (const [key, timestamp] of recentSubmissions) {
      if (now - timestamp > 10 * 60_000) recentSubmissions.delete(key);
    }
    return json("Your message has been sent.", 200);
  } catch (error) {
    console.error("Contact email delivery failed:", error instanceof Error ? error.message : "Unknown error");
    return json("We couldn't send your message right now. Please try again later.", 502);
  }
}
