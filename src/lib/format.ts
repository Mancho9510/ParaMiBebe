export function formatCop(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(safe);
}

export const EVENT_TIME_ZONE = 'America/Bogota';

export function formatEventDate(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: EVENT_TIME_ZONE,
  }).format(date);
}

export function buildWhatsappUrl(phone: string, text: string): string {
  const trimmed = phone.trim();
  const hadPlus = trimmed.includes('+');
  let cleanPhone = trimmed.replace(/\D/g, '');
  if (!hadPlus && cleanPhone.startsWith('00') && cleanPhone.length >= 9) {
    cleanPhone = cleanPhone.slice(2);
  }
  if (cleanPhone.startsWith('5757') && cleanPhone.length === 14) {
    cleanPhone = cleanPhone.slice(2);
  }
  let fullPhone = cleanPhone;
  if (!hadPlus && cleanPhone.length <= 10 && !cleanPhone.startsWith('57')) {
    fullPhone = `57${cleanPhone}`;
  }
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`;
}
