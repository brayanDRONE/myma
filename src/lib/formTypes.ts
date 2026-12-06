export type Option = { value: string; label: string };

export type QuestionType = "single" | "multiple" | "text";

export type Question = {
  id: string;
  text: string;
  type: QuestionType;
  required: boolean;
  // Subtítulo que se muestra antes de esta pregunta dentro de la sección.
  group?: string;
  options?: Option[];
  // Campo de detalle que aparece cuando la respuesta incluye alguno de los valores.
  detail?: { triggerValues: string[]; label: string; required: boolean };
};

export type Section = {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
};

export type Answers = Record<string, string | string[]>;
export type Details = Record<string, string>;
export type ConsentAcceptance = Record<string, boolean>;

export const MAX_TEXT = 2000;
