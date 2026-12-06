import type { VercelRequest, VercelResponse } from "./_lib/types.js";
import { methodNotAllowed, readInvitationToken, sendJson } from "./_lib/storage.js";
import { isUsed } from "./_lib/usage.js";
import { SECTIONS } from "../src/config/questions.js";

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== "GET") return methodNotAllowed(response, "GET");
  const token = typeof request.query.token === "string" ? request.query.token : "";
  const invitation = token.length <= 2000 ? readInvitationToken(token) : null;
  if (!invitation) {
    return sendJson(response, 404, { error: "El enlace no es válido o ya venció." });
  }
  try {
    if (await isUsed(invitation.id)) {
      return sendJson(response, 410, { error: "Este enlace ya fue utilizado." });
    }
  } catch {
    console.error("usage_store_unavailable");
    return sendJson(response, 503, { error: "No se pudo verificar el enlace. Inténtalo nuevamente." });
  }
  return sendJson(response, 200, {
    invitation: { firstName: invitation.firstName, lastName: invitation.lastName },
    configured: SECTIONS.length > 0,
  });
}
