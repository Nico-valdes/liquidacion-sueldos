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

const UNIDADES = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE'
];

const DECENAS = [
  '',
  '',
  '',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA'
];

const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS'
];

function convertirGrupo(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c > 0) partes.push(CENTENAS[c]);
  if (resto > 0) {
    if (resto < 30) {
      partes.push(UNIDADES[resto]);
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      partes.push(u > 0 ? `${DECENAS[d]} Y ${UNIDADES[u]}` : DECENAS[d]);
    }
  }
  return partes.join(' ');
}

function enteroALetras(num: number): string {
  if (num === 0) return 'CERO';
  const millones = Math.floor(num / 1_000_000);
  const miles = Math.floor((num % 1_000_000) / 1000);
  const cientos = num % 1000;
  const partes: string[] = [];

  if (millones === 1) {
    partes.push('UN MILLÓN');
  } else if (millones > 1) {
    partes.push(`${convertirGrupo(millones)} MILLONES`);
  }

  if (miles === 1) {
    partes.push('MIL');
  } else if (miles > 1) {
    partes.push(`${convertirGrupo(miles)} MIL`);
  }

  if (cientos > 0) {
    partes.push(convertirGrupo(cientos));
  }

  return partes.join(' ');
}

/**
 * Convierte un importe en pesos a su expresión en letras (ej: 560 -> "QUINIENTOS SESENTA PESOS").
 */
export function numeroALetrasARS(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const entero = Math.floor(safe + 1e-6);
  const centavos = Math.round((safe - entero) * 100);
  const letras = enteroALetras(entero);
  if (centavos > 0) {
    return `${letras} PESOS CON ${String(centavos).padStart(2, '0')}/100`;
  }
  return `${letras} PESOS`;
}
