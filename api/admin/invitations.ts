import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "../_lib/types.js";
import {
  createInvitationToken,
  methodNotAllowed,
  readRequestBody,
  requireAdmin,
  safeText,
  sameOrigin,
  sendJson,
  type Invitation,
} from "../_lib/storage.js";
import { usageStoreAvailable } from "../_lib/usage.js";
import { PANEL_FIELDS } from "../../src/config/brand.js";
import { normalizeRut } from "../../src/lib/rut.js";

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method === "GET") {
    if (!requireAdmin(request, response)) return;
    return sendJson(response, 200, { ok: true });
  }
  if (request.method !== "POST") return methodNotAllowed(response, "GET, POST");
  if (!requireAdmin(request, response)) return;
  if (!sameOrigin(request)) return sendJson(response, 403, { error: "Origen no permitido." });
  if (!usageStoreAvailable()) {
    return sendJson(response, 503, {
      error: "El control de uso único no está configurado (UPSTASH_REDIS_REST_URL / TOKEN).",
    });
  }

  const body = await readRequestBody(request);
  const values: Record<string, string> = {};
  for (const field of PANEL_FIELDS) {
    values[field.id] = safeText(body[field.id], field.maxLength);
    if (field.required && !values[field.id]) {
      return sendJson(response, 400, { error: "Completa todos los datos obligatorios." });
    }
    if (field.id === "rut") {
      const rut = normalizeRut(values.rut);
      if (!rut) return sendJson(response, 400, { error: "El RUT no es válido. Revisa el número y el dígito verificador." });
      values.rut = rut;
    }
  }

  let origin: string;
  try {
    origin = new URL(process.env.APP_BASE_URL ?? "").origin;
  } catch {
    return sendJson(response, 503, { error: "APP_BASE_URL no es una URL válida." });
  }
  const ttl = Number(process.env.INVITATION_TTL_DAYS ?? 7);
  const ttlDays = Number.isInteger(ttl) && ttl >= 1 && ttl <= 30 ? ttl : 7;
  const createdAt = new Date();
  const invitation: Invitation = {
    id: randomBytes(24).toString("base64url"),
    firstName: values.firstName,
    lastName: values.lastName,
    rut: values.rut,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + ttlDays * 86400000).toISOString(),
  };

  return sendJson(response, 201, {
    invitation: { expiresAt: invitation.expiresAt },
    link: `${origin}/formulario/${createInvitationToken(invitation)}`,
  });
}
