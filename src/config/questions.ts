import type { Option, Question, Section } from "../lib/formTypes.js";

// Todas las preguntas son de selección única Sí/No y obligatorias.
// Responder "Sí" en las preguntas con detalle abre un campo de texto obligatorio.
const YES_NO: Option[] = [
  { value: "yes", label: "Sí" },
  { value: "no", label: "No" },
];

const yesNo = (id: string, text: string, detailLabel?: string): Question => ({
  id,
  text,
  type: "single",
  required: true,
  options: YES_NO,
  ...(detailLabel ? { detail: { triggerValues: ["yes"], label: detailLabel, required: true } } : {}),
});

const MEDICATION_DETAIL = "Cuéntanos más detalles";
const SENSITIVITY_DETAIL = "Cuéntanos más detalles";

export const SECTIONS: Section[] = [
  {
    id: "general",
    title: "Antecedentes generales",
    description: "Queremos conocerte un poquito más, esto nos ayuda a realizar un servicio seguro y personalizado para ti. ♡",
    questions: [
      yesNo("period", "¿Estás en tu período menstrual o próxima a comenzarlo?"),
      yesNo("alcohol", "¿Has consumido alcohol?"),
      yesNo("energyDrinks", "¿Has consumido bebidas energéticas?"),
      yesNo("caffeine", "¿Has consumido una cantidad elevada de café u otras fuentes de cafeína?"),
      yesNo("recreationalSubstances", "¿Has consumido drogas o sustancias recreativas?"),
      yesNo("respiratorySymptoms", "¿Estás resfriada, congestionada o presentas síntomas respiratorios leves?"),
      yesNo("frequentCough", "¿Presentas tos frecuente que pueda dificultar permanecer acostada con los ojos cerrados?"),
      yesNo("stressOrSleep", "¿Estás atravesando un período de estrés elevado, ansiedad o falta importante de sueño?"),
    ],
  },
  {
    id: "medication",
    title: "Medicamentos y antecedentes hormonales",
    description: "Responde según tu situación actual.",
    questions: [
      yesNo("antibiotics", "¿Estás tomando antibióticos actualmente?", MEDICATION_DETAIL),
      yesNo("regularMedication", "¿Utilizas medicamentos de forma habitual o te encuentras bajo algún tratamiento médico?", MEDICATION_DETAIL),
      yesNo("eyeMedication", "¿Utilizas gotas oftálmicas o medicamentos/productos aplicados en la zona ocular?", MEDICATION_DETAIL),
      yesNo("hormonalConditions", "¿Tienes antecedentes de alteraciones hormonales?"),
      yesNo("thyroidConditions", "¿Tienes antecedentes de alteraciones de la tiroides?"),
      yesNo("hormonalChanges", "¿Estás atravesando cambios hormonales importantes?"),
      yesNo("pregnancyOrNursing", "¿Estás embarazada o en período de lactancia?"),
    ],
  },
  {
    id: "eyes",
    title: "Ojos, párpados y sensibilidad",
    description: "Responde según tu situación actual y tus antecedentes.",
    questions: [
      yesNo("sensitiveEyes", "¿Tienes ojos especialmente sensibles?"),
      yesNo("tearing", "¿Presentas lagrimeo frecuente o excesivo?"),
      yesNo("oilySkin", "¿Tienes piel o párpados muy grasos?"),
      yesNo(
        "environmentalAllergies",
        "¿Sueles presentar alergias estacionales o ambientales, aunque actualmente no tengas una reacción activa?",
        SENSITIVITY_DETAIL,
      ),
      yesNo(
        "previousServiceSensitivity",
        "¿Has presentado anteriormente sensibilidad o molestias durante o después de un servicio de pestañas?",
        SENSITIVITY_DETAIL,
      ),
      yesNo("eyeProducts", "¿Utilizas frecuentemente cremas, aceites, sérums u otros productos alrededor de los ojos?"),
    ],
  },
  {
    id: "lashes",
    title: "Pestañas naturales y procedimientos anteriores",
    description: "Cuéntanos sobre tus pestañas y procedimientos recientes.",
    questions: [
      { ...yesNo("weakLashes", "¿Tus pestañas naturales son finas, débiles o quebradizas?"), group: "Antecedentes de las pestañas naturales" },
      yesNo("lashFall", "¿Presentas una caída de pestañas mayor a la habitual?"),
      yesNo("extensionRetention", "¿Has presentado anteriormente baja retención o caída prematura de extensiones?"),
      yesNo("liftingDuration", "¿Has presentado anteriormente poca duración o pérdida temprana del efecto de un lifting?"),
      yesNo("overprocessedLashes", "¿Has presentado pestañas resecas, quebradizas o sobreprocesadas después de un lifting?"),
      yesNo("lashSerum", "¿Utilizas actualmente algún sérum u otro producto para estimular el crecimiento de las pestañas?"),
      { ...yesNo("recentLifting", "¿Te has realizado recientemente un lifting de pestañas?"), group: "Procedimientos recientes" },
      yesNo("recentExtensions", "¿Has utilizado extensiones de pestañas recientemente?"),
      yesNo("recentTint", "¿Te has realizado recientemente un tinte de pestañas?"),
      yesNo("recentEyeTreatment", "¿Te has realizado algún tratamiento facial o procedimiento cosmético cerca de la zona ocular?"),
    ],
  },
];
