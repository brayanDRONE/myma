import {
  MAX_TEXT,
  type Answers,
  type ConsentAcceptance,
  type Details,
  type Question,
  type Section,
} from "./formTypes.js";
import type { ConsentItem } from "../config/consent.js";

export type ValidationResult = {
  ok: boolean;
  errors: Record<string, string>;
  answers: Answers;
  details: Details;
};

export function detailTriggered(question: Question, value: string | string[] | undefined) {
  if (!question.detail || value === undefined) return false;
  const selected = Array.isArray(value) ? value : [value];
  return selected.some((item) => question.detail!.triggerValues.includes(item));
}

function isEmpty(value: unknown) {
  return value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
}

export function validateQuestion(
  question: Question,
  rawValue: unknown,
  rawDetail: unknown,
): { error?: string; value?: string | string[]; detail?: string } {
  if (isEmpty(rawValue)) {
    return question.required ? { error: "Esta pregunta es obligatoria." } : {};
  }

  let value: string | string[];
  if (question.type === "text") {
    if (typeof rawValue !== "string") return { error: "La respuesta no es válida." };
    value = rawValue.trim().slice(0, MAX_TEXT);
    if (!value) return question.required ? { error: "Esta pregunta es obligatoria." } : {};
  } else {
    const allowed = (question.options ?? []).map((option) => option.value);
    if (question.type === "single") {
      if (typeof rawValue !== "string" || !allowed.includes(rawValue)) {
        return { error: "Selecciona una opción válida." };
      }
      value = rawValue;
    } else {
      if (
        !Array.isArray(rawValue) ||
        rawValue.some((item) => typeof item !== "string" || !allowed.includes(item)) ||
        new Set(rawValue).size !== rawValue.length
      ) {
        return { error: "Selecciona opciones válidas." };
      }
      value = rawValue as string[];
    }
  }

  if (!detailTriggered(question, value)) return { value };

  const detail = typeof rawDetail === "string" ? rawDetail.trim().slice(0, MAX_TEXT) : "";
  if (!detail && question.detail!.required) {
    return { error: `Completa: ${question.detail!.label}`, value };
  }
  return { value, detail: detail || undefined };
}

// Validación compartida entre navegador y servidor.
export function validateSections(
  sections: Section[],
  rawAnswers: unknown,
  rawDetails: unknown,
): ValidationResult {
  const errors: Record<string, string> = {};
  const answers: Answers = {};
  const details: Details = {};
  const answersInput =
    rawAnswers && typeof rawAnswers === "object" && !Array.isArray(rawAnswers)
      ? (rawAnswers as Record<string, unknown>)
      : null;
  const detailsInput =
    rawDetails && typeof rawDetails === "object" && !Array.isArray(rawDetails)
      ? (rawDetails as Record<string, unknown>)
      : {};

  if (!answersInput) {
    return { ok: false, errors: { _form: "Las respuestas enviadas no son válidas." }, answers, details };
  }

  const known = new Set(sections.flatMap((section) => section.questions.map((q) => q.id)));
  if (Object.keys(answersInput).some((id) => !known.has(id))) {
    errors._form = "Las respuestas enviadas no son válidas.";
  }

  for (const section of sections) {
    for (const question of section.questions) {
      const result = validateQuestion(question, answersInput[question.id], detailsInput[question.id]);
      if (result.error) errors[question.id] = result.error;
      if (result.value !== undefined) answers[question.id] = result.value;
      if (result.detail) details[question.id] = result.detail;
    }
  }
  return { ok: Object.keys(errors).length === 0, errors, answers, details };
}

export function validateConsents(items: ConsentItem[], accepted: unknown) {
  const input =
    accepted && typeof accepted === "object" && !Array.isArray(accepted)
      ? (accepted as ConsentAcceptance)
      : {};
  return items.every((item) => input[item.id] === true);
}
