import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "./types.js";
import type { Answers, Details } from "../../src/lib/formTypes.js";

export type Invitation = {
  id: string;
  firstName: string;
  lastName: string;
  rut: string;
  createdAt: string;
  expiresAt: string;
};

export type ConsentRecord = {
  id: string;
  invitation: Invitation;
  answers: Answers;
  details: Details;
  consents: { id: string; title: string; text: string }[];
  consentVersion: string;
  acceptedAt: string;
  submittedAt: string;
};
export function sendJson(
  response: VercelResponse,
  status: number,
  body: Record<string, unknown>,
) {
  response.setHeader("Cache-Control", "no-store");
  return response.status(status).json(body);
}

export function methodNotAllowed(response: VercelResponse, allowed: string) {
  response.setHeader("Allow", allowed);
  return sendJson(response, 405, { error: "Método no permitido." });
}

export function parseBody(request: VercelRequest): Record<string, unknown> {
  if (request.body && typeof request.body === "object") {
    return request.body as Record<string, unknown>;
  }
  if (typeof request.body === "string") {
    try {
      const parsed: unknown = JSON.parse(request.body);
      return parsed && typeof parsed === "object"
        ? parsed as Record<string, unknown>
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return secret;
}

function sign(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function encryptionKey() {
  return createHash("sha256").update(`invitation-key:${sessionSecret()}`).digest();
}

// El contenido del enlace va cifrado para que el RUT y el nombre no queden visibles en la URL.
export function createInvitationToken(invitation: Invitation) {
  const id = Buffer.from(invitation.id, "base64url");
  const times = Buffer.alloc(8);
  times.writeUInt32BE(Math.floor(new Date(invitation.createdAt).getTime() / 1000), 0);
  times.writeUInt32BE(Math.floor(new Date(invitation.expiresAt).getTime() / 1000), 4);
  const text = Buffer.from([invitation.firstName, invitation.lastName, invitation.rut].join("\n"), "utf8");
  const plain = Buffer.concat([Buffer.from([id.length]), id, times, text]);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  // La etiqueta de GCM ya autentica el contenido; no hace falta una firma adicional.
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function readInvitationToken(token: string): Invitation | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 40) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    const idLength = plain[0];
    const id = plain.subarray(1, 1 + idLength).toString("base64url");
    const createdAt = plain.readUInt32BE(1 + idLength) * 1000;
    const expiresAt = plain.readUInt32BE(5 + idLength) * 1000;
    const [firstName, lastName, rut] = plain.subarray(9 + idLength).toString("utf8").split("\n");
    if (!id || rut === undefined || expiresAt <= Date.now()) return null;
    return {
      id,
      firstName,
      lastName,
      rut,
      createdAt: new Date(createdAt).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
    };
  } catch {
    return null;
  }
}

export function createAdminCookie() {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function isAdminAuthenticated(request: VercelRequest) {
  try {
    const cookie = request.cookies?.ficha_session;
    if (!cookie) return false;
    const [payload, signature] = cookie.split(".");
    if (!payload || !signature) return false;

    const expected = Buffer.from(sign(payload));
    const provided = Buffer.from(signature);
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      return false;
    }

    const data: unknown = JSON.parse(Buffer.from(payload, "base64url").toString());
    return Boolean(
      data &&
      typeof data === "object" &&
      "exp" in data &&
      typeof data.exp === "number" &&
      data.exp > Date.now(),
    );
  } catch {
    return false;
  }
}

export function setAdminCookie(response: VercelResponse) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `ficha_session=${createAdminCookie()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${secure}`,
  );
}

export function clearAdminCookie(response: VercelResponse) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `ficha_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  );
}

export function passwordMatches(candidate: string, rawHash: string) {
  const encodedHash = rawHash
    .trim()
    .replace(/^ADMIN_PASSWORD_HASH\s*=\s*/, "")
    .replace(/^["']|["']$/g, "")
    .trim();
  const [algorithm, saltText, hashText] = encodedHash.split("$");
  if (algorithm !== "scrypt" || !saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    if (salt.length < 16 || expected.length !== 64) return false;
    const actual = scryptSync(candidate, salt, expected.length);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function sameOrigin(request: VercelRequest) {
  const origin = request.headers.origin;
  if (!origin || typeof origin !== "string") return false;
  try {
    const originUrl = new URL(origin);
    const forwarded = request.headers["x-forwarded-host"];
    const hostHeader = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    const host = (hostHeader ?? request.headers.host ?? "").split(",")[0].trim();
    if (host && originUrl.host === host) return true;
    const configuredOrigin = process.env.APP_BASE_URL;
    return Boolean(configuredOrigin) && originUrl.origin === new URL(configuredOrigin as string).origin;
  } catch {
    return false;
  }
}

export function requireAdmin(request: VercelRequest, response: VercelResponse) {
  if (isAdminAuthenticated(request)) return true;
  sendJson(response, 401, { error: "Inicia sesión para continuar." });
  return false;
}

export function safeText(value: unknown, maximum: number) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

export async function readRequestBody(request: VercelRequest) {
  const parsed = parseBody(request);
  if (Object.keys(parsed).length > 0) return parsed;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) return {};
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object"
      ? body as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}
