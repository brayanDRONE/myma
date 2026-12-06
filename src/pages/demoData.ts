import type { ConsentItem } from "../config/consent";
import type { Section } from "../lib/formTypes";

// Datos ficticios solo para la página /demo y las pruebas. No son las preguntas
// ni los textos reales de la profesional.
export const DEMO_PERSON = "Persona de Ejemplo";

export const DEMO_SECTIONS: Section[] = [
  {
    id: "demo-s1",
    title: "Sección de ejemplo 1",
    description: "Pregunta ficticia para mostrar cómo funciona el formulario.",
    questions: [
      {
        id: "demo-q1",
        type: "single",
        required: true,
        text: "Pregunta de ejemplo de selección única",
        options: [
          { value: "a", label: "Opción A" },
          { value: "b", label: "Opción B (muestra un campo de detalle)" },
        ],
        detail: { triggerValues: ["b"], label: "Detalle de ejemplo", required: true },
      },
      {
        id: "demo-q2",
        type: "multiple",
        required: false,
        text: "Pregunta de ejemplo de selección múltiple",
        options: [
          { value: "x", label: "Opción X" },
          { value: "y", label: "Opción Y" },
          { value: "z", label: "Opción Z" },
        ],
      },
    ],
  },
  {
    id: "demo-s2",
    title: "Sección de ejemplo 2",
    questions: [
      { id: "demo-q3", type: "text", required: false, text: "Pregunta de ejemplo de texto libre" },
    ],
  },
];

export const DEMO_CONSENTS: ConsentItem[] = [
  {
    id: "demo-c1",
    title: "Consentimiento de ejemplo",
    text: "Texto ficticio de demostración. No es un consentimiento real.",
  },
];
