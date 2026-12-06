import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "./_lib/types.js";
import { CONSENT } from "../src/config/consent.js";
import { SECTIONS } from "../src/config/questions.js";
import { validateConsents, validateSections } from "../src/lib/validate.js";
import { sendConsentPdf } from "./_lib/email.js";
import { createConsentPdf } from "./_lib/pdf.js";
import {
  methodNotAllowed,
  readInvitationToken,
  readRequestBody,
  safeText,
  sendJson,
  type ConsentRecord,
} from "./_lib/storage.js";
import { claim, release, usageStoreAvailable } from "./_lib/usage.js";

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== "POST") return methodNotAllowed(response, "POST");
  const body = await readRequestBody(request);
  const token = safeText(body.token, 2000);
  const invitation = readInvitationToken(token);
  if (!invitation) {
    return sendJson(response, 404, { error: "El enlace no es válido o ya venció." });
  }
  if (!CONSENT.approved || SECTIONS.length === 0 || !usageStoreAvailable()) {
    return sendJson(response, 503, { error: "El formulario aún no está disponible." });
  }
  if (body.consentVersion !== CONSENT.version || !validateConsents(CONSENT.items, body.consents)) {
    return sendJson(response, 400, { error: "Debes aceptar todas las declaraciones antes de enviar." });
  }

  const result = validateSections(SECTIONS, body.answers, body.details);
  if (!result.ok) {
    return sendJson(response, 400, {
      error: "Revisa las respuestas marcadas.",
      fields: result.errors,
    });
  }

  let claimed = false;
  try {
    claimed = await claim(invitation.id, invitation.expiresAt);
  } catch {
    console.error("usage_store_unavailable");
    return sendJson(response, 503, { error: "No se pudo verificar el enlace. Inténtalo nuevamente." });
  }
  if (!claimed) {
    return sendJson(response, 410, { error: "Este enlace ya fue utilizado." });
  }

  const now = new Date().toISOString();
  const record: ConsentRecord = {
    id: randomBytes(8).toString("hex"),
    invitation,
    answers: result.answers,
    details: result.details,
    consents: CONSENT.items,
    consentVersion: CONSENT.version,
    acceptedAt: now,
    submittedAt: now,
  };

  try {
    const pdf = await createConsentPdf(record);
    if (!(await sendConsentPdf(record, pdf))) throw new Error("email_not_sent");
    return sendJson(response, 200, { ok: true, message: "Formulario recibido. ¡Gracias!" });
  } catch {
    console.error("submission_failed");
    try {
      await release(invitation.id);
    } catch {
      console.error("release_failed");
    }
    return sendJson(response, 503, {
      error: "No se pudo enviar el formulario. Tus respuestas siguen aquí: inténtalo nuevamente.",
    });
  }
}
