import crypto from "crypto";
import { cookies } from "next/headers";

export type StaffRole = "ADMIN" | "CASHIER" | "WAITER" | "KITCHEN";

export interface VerifiedStaffSession {
  id: string;
  name: string;
  role: StaffRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = "hema_staff_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12-hour shift

function getSigningSecret(): string {
  const configured = process.env.STAFF_SESSION_SECRET || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "hema-dev-local-secret";
  return crypto.createHash("sha256").update(configured).digest("hex");
}

function toBase64Url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function signStaffSession(staff: { id: string; name: string; role: StaffRole }): string {
  const payload: VerifiedStaffSession = {
    id: staff.id,
    name: staff.name,
    role: staff.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyStaffSessionToken(token: string | undefined): VerifiedStaffSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  try {
    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(fromBase64Url(encoded)) as VerifiedStaffSession;
    if (!parsed?.id || !parsed?.role || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getServerStaffSession(): VerifiedStaffSession | null {
  try {
    const cookieStore = cookies();
    const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifyStaffSessionToken(raw);
  } catch {
    return null;
  }
}
