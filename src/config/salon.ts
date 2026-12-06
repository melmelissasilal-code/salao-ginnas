export const SALON_CONFIG = {
  name: 'Salão Ginnas',
  whatsappDigits: '5585988008837',
  whatsappDisplay: '(85) 98800-8837',
  whatsappUrl: 'https://wa.me/5585988008837',
  instagramHandle: '@salaoginnas_',
  instagramUrl: 'https://www.instagram.com/salaoginnas_',
  address: 'Rua Leon Gradvol, 1425 — Fortaleza, CE',
  addressShort: 'Rua Leon Gradvol, 1425',
  openingHours: 'Terça a Sábado · 09h às 18h · Sábado e Domingo também por agendamento',
  mapsUrl: 'https://maps.app.goo.gl/9zxZQWDFw5529egu8',
  wazeUrl: 'https://waze.com/ul?ll=-3.8029378,-38.5689714&navigate=yes',
} as const;

export function buildSalonWhatsAppUrl(text?: string): string {
  if (!text) return SALON_CONFIG.whatsappUrl;
  return `https://api.whatsapp.com/send?phone=${SALON_CONFIG.whatsappDigits}&text=${encodeURIComponent(text)}`;
}
