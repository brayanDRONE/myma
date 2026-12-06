// Contenido específico de la profesional. Todo valor "[PENDIENTE: ...]" debe
// ser reemplazado con los datos entregados por ella antes del uso real.
export const BRAND = {
  name: "myma,",
  professionalName: "[PENDIENTE: nombre de la profesional]",
  formTitle: "Ficha de antecedentes · Lifting de pestañas",
  formIntro: "Antes de tu cita, responde estas preguntas.",
  themeColor: "#f1e4da",
  // Rutas dentro de /public para imágenes estáticas proporcionadas por la
  // profesional. null = no hay imagen disponible (se usa un fondo   sobrio).
  images: {
      formBackground: "/images/fondo-formulario.jpg" as string | null,
    logo: "/images/logo-myma.png" as string | null, // círculo del logo recortado de la imagen de bienvenida
    welcome: "/images/bienvenida.jpg" as string | null,
  },
};

// Datos que se piden en el panel para crear el enlace y que aparecen en el PDF.
export const PANEL_FIELDS = [
  { id: "firstName", label: "Nombre", required: true, maxLength: 100 },
  { id: "lastName", label: "Apellido", required: true, maxLength: 100 },
  { id: "rut", label: "RUT (ej. 12345678-9)", required: true, maxLength: 12 },
] as const;

export const PHONE_FIELD = {
  label: "Teléfono (opcional, para WhatsApp)",
  // Código de país por defecto si la clienta escribe un número local.
  // [PENDIENTE: confirmar país / código]
  defaultCountryCode: "",
};
