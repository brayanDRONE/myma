export type ConsentItem = {
  id: string;
  title: string;
  text: string;
};

// Mientras `approved` sea false, el envío real queda bloqueado en el servidor.
// Solo la profesional puede confirmar que los textos fueron revisados.
export const CONSENT = {
  approved: true, // texto revisado y confirmado por la profesional
  version: "2026-11-11-summary-v1",
  items: [
    {
      id: "terms",
      title: "Declaración y consentimiento",
      text: "Declaro que la información entregada es completa y verídica, y que he informado antecedentes relevantes. Comprendo que ciertas condiciones pueden influir en mi comodidad, la retención, duración o resultado del servicio, y que la profesional puede recomendar postergarlo, modificarlo o rechazarlo si considera que existe un riesgo para mis ojos, párpados o pestañas. Si la profesional determina que es seguro y decido continuar voluntariamente, entiendo que las variaciones atribuibles a antecedentes que informé no garantizan la repetición gratuita del servicio ni la devolución del dinero.",
    },
  ] as ConsentItem[],
  privacyNotice: "",
};
