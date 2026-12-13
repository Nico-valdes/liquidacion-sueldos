export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions = {}
) {
  if (!date) return '';

  try {
    return new Intl.DateTimeFormat('es-AR', {
      month: opts.month ?? '2-digit',
      day: opts.day ?? '2-digit',
      year: opts.year ?? 'numeric',
      ...opts
    }).format(new Date(date));
  } catch {
    return '';
  }
}

/**
 * Formatea un número o string numérico como moneda ARS: `$ 1.108.122,00`.
 */
export function formatARS(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : (value ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safeNum);
  return `$ ${formatted}`;
}

/**
 * Formatea un porcentaje decimal (ej. 0.11 -> "11,00%" o 0.025 -> "2,50%").
 */
export function formatPercent(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : (value ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safeNum * 100);
  return `${formatted}%`;
}

/**
 * Formatea una fecha como DD/MM/YYYY.
 */
export function formatDateAR(date: Date | string | number | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Devuelve el período actual en formato YYYY-MM.
 */
export function getCurrentPeriodo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}
