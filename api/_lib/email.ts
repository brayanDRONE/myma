import { Resend } from "resend";
import type { ConsentRecord } from "./storage.js";
import { BRAND } from "../../src/config/brand.js";

export async function sendConsentPdf(record: ConsentRecord, pdf: Uint8Array) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const recipient = process.env.NOTIFICATION_EMAIL;
  if (!apiKey || !from || !recipient) return false;

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from,
    to: [recipient],
    subject: `${BRAND.name} - Nueva ficha recibida`,
    text: [
      `Hola ${BRAND.professionalName}:`,
      "",
      "Se ha recibido una nueva ficha.",
      `Clienta: ${record.invitation.firstName} ${record.invitation.lastName}`,
      `Identificador: ${record.id}`,
      `Fecha de recepción: ${record.submittedAt}`,
      "El PDF con las respuestas está adjunto.",
    ].join("\n"),
    attachments: [{
      filename: `ficha-${record.id}.pdf`,
      content: Buffer.from(pdf),
    }],
  }, { idempotencyKey: `ficha/${record.id}` });
  return !error && Boolean(data?.id);
}
