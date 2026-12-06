import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { BRAND } from "../../src/config/brand.js";
import { SECTIONS } from "../../src/config/questions.js";
import type { Section } from "../../src/lib/formTypes.js";
import type { ConsentRecord } from "./storage.js";

function pdfText(value: string) {
  return value
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x00-\xFF]/g, " ");
}

export async function createConsentPdf(record: ConsentRecord, sections: Section[] = SECTIONS) {
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const pageSize = { width: 595.28, height: 841.89 };
  const margin = 48;
  let page = document.addPage([pageSize.width, pageSize.height]);
  let y = pageSize.height - margin;

  const addPage = () => {
    page = document.addPage([pageSize.width, pageSize.height]);
    y = pageSize.height - margin;
  };

  const drawWrapped = (text: string, fontSize = 10, font = regular, indent = 0) => {
    const maxWidth = pageSize.width - margin * 2 - indent;
    const lines: string[] = [];
    for (const paragraph of pdfText(text).split(/\r?\n/)) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth && line) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      lines.push(line);
    }

    for (const wrappedLine of lines) {
      if (y < margin + fontSize + 4) addPage();
      page.drawText(wrappedLine, {
        x: margin + indent,
        y,
        size: fontSize,
        font,
        color: rgb(0.15, 0.15, 0.15),
      });
      y -= fontSize + 5;
    }
  };

  const heading = (text: string) => {
    y -= 8;
    drawWrapped(text, 13, bold);
    y -= 5;
  };

  drawWrapped(`${BRAND.name} - ${BRAND.formTitle}`, 18, bold);
  drawWrapped(`Identificador de la ficha: ${record.id}`, 9);
  drawWrapped(`Fecha y hora de recepción (UTC): ${record.submittedAt}`, 9);
  drawWrapped(`Clienta: ${record.invitation.firstName} ${record.invitation.lastName}`, 10, bold);
  drawWrapped(`RUT: ${record.invitation.rut}`, 10, bold);

  for (const section of sections) {
    heading(section.title);
    for (const question of section.questions) {
      const value = record.answers[question.id];
      const labels = (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(
        (item) => question.options?.find((option) => option.value === item)?.label ?? item,
      );
      drawWrapped(question.text, 9, bold, 0);
      drawWrapped(labels.length ? labels.join(", ") : "Sin respuesta", 9, regular, 8);
      const detail = record.details[question.id];
      if (detail && question.detail) {
        drawWrapped(`${question.detail.label}: ${detail}`, 9, regular, 8);
      }
    }
  }

  heading(`Declaraciones y consentimientos (versión ${record.consentVersion})`);
  for (const item of record.consents) {
    drawWrapped(`${item.title} - ACEPTADO`, 9, bold);
    drawWrapped(item.text, 9, regular, 8);
    y -= 4;
  }
  drawWrapped(`Aceptación electrónica registrada: ${record.acceptedAt}`, 9, bold);

  return document.save();
}
