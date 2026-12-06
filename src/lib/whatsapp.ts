// Devuelve el enlace de WhatsApp o null si no hay un teléfono utilizable.
export function buildWhatsAppUrl(phone: string, message: string, defaultCountryCode = "") {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (!trimmed.startsWith("+") && defaultCountryCode) {
    digits = `${defaultCountryCode.replace(/\D/g, "")}${digits.replace(/^0+/, "")}`;
  }
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
