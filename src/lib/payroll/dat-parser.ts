/**
 * Parser de archivos legados de SUEL2 (`CONCEPTO.DAT` y `PERSONAL.DAT`).
 * Permite importar empresas, categorías/básicos y legajos reales.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

export interface ParsedEmpresaDat {
  folder: string;
  razonSocial: string;
  cuit: string;
  direccion: string;
  provincia: string;
  banco: string;
  ultimoPeriodo: string;
  convenioNombre: string;
  nombreSindicato: string;
  porcentajeSindicato: number;
  porcentajeSindicatoNoAfiliado: number;
  porcentajeFaecys: number;
  alicuotaArt: number;
  categorias: Map<string, { valor: number; cargo: string; esHora: boolean }>;
  esUom: boolean;
  esComercio: boolean;
}

export interface ParsedEmpleadoDat {
  legajo: string;
  apellido: string;
  nombre: string;
  dni: string;
  cuil: string;
  domicilio: string;
  categoria: string;
  cargo: string;
  sexo: string;
  fechaIngreso: Date;
  fechaEgreso: Date | null;
  fechaNacimiento: Date | null;
  nacionalidad: string;
  modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
  sueldoBasico: number;
  banco: string;
  activo: boolean;
}

function decodeTpReal(buf: Buffer, off: number): number {
  const exp = buf[off];
  if (!exp) return 0;
  const sign = buf[off + 5] & 0x80 ? -1 : 1;
  let m = 0;
  for (let i = 1; i <= 4; i++) {
    m += buf[off + i] * Math.pow(2, (i - 1) * 8);
  }
  m += (buf[off + 5] & 0x7f) * Math.pow(2, 32);
  return sign * (1 + m / Math.pow(2, 39)) * Math.pow(2, exp - 129);
}

function readPascalString(buf: Buffer, off: number, maxLen: number): string {
  const len = Math.min(buf[off] ?? 0, maxLen);
  if (len <= 0) return '';
  return buf
    .subarray(off + 1, off + 1 + len)
    .toString('latin1')
    .replace(/\0/g, '')
    .trim();
}

function parseYyMmDd(raw: number): Date | null {
  const n = Math.round(raw);
  if (!n || n <= 0) return null;
  const s = String(n).padStart(6, '0');
  if (s.length !== 6) return null;
  const yy = Number(s.slice(0, 2));
  const mm = Number(s.slice(2, 4));
  const dd = Number(s.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const year = yy >= 30 ? 1900 + yy : 2000 + yy;
  return new Date(Date.UTC(year, mm - 1, dd));
}

function splitApellidoNombre(raw: string): { apellido: string; nombre: string } {
  if (raw.includes(',')) {
    const [ap, nom] = raw.split(',', 2);
    return {
      apellido: ap.trim(),
      nombre: (nom ?? '').trim() || ap.trim()
    };
  }
  const parts = raw.trim().split(/\s+/);
  if (parts.length >= 2) {
    return {
      apellido: parts[0],
      nombre: parts.slice(1).join(' ')
    };
  }
  return { apellido: raw.trim(), nombre: raw.trim() };
}

function extractDniDigits(dniText: string): string {
  return dniText.replace(/\D/g, '');
}

export async function parseEmpresaFolder(folderPath: string): Promise<{
  empresa: ParsedEmpresaDat;
  empleados: ParsedEmpleadoDat[];
}> {
  const folder = path.basename(folderPath);
  const conceptoTxt = await fs.readFile(path.join(folderPath, 'CONCEPTO.DAT'), 'latin1');
  const lines = conceptoTxt.split(/\r?\n/);

  const leyendas = new Map<number, string>();
  const categorias = new Map<string, { valor: number; cargo: string; esHora: boolean }>();

  let pctSindicato = 0.02;
  let pctFaecys = 0;
  let nombreSindicato = 'Sindicato';
  let esUom = false;
  let esComercio = false;

  for (const line of lines) {
    const lMatch = /^L\s+(\d+)\s+(.*)$/.exec(line);
    if (lMatch) {
      const code = Number(lMatch[1]);
      // Quitar comentario a la derecha (2+ espacios o columna > 38)
      const val = lMatch[2].slice(0, 35).trim();
      if (val) leyendas.set(code, val);
    }

    const catMatch = /^([MH]-[A-Z0-9]+)\s+([\d.]+)\s+(.*)$/.exec(line.trim());
    if (catMatch) {
      const codigo = catMatch[1].trim();
      const valor = Number(catMatch[2]);
      const cargo = catMatch[3].trim();
      if (Number.isFinite(valor) && valor > 0) {
        categorias.set(codigo, {
          valor,
          cargo,
          esHora: codigo.startsWith('H-')
        });
      }
    }

    if (!line.startsWith('*')) {
      const sindMatch = /Sindicato(?:\s+([A-Z.]+))?=([\d.]+)/i.exec(line);
      if (sindMatch) {
        const rate = Number(sindMatch[2]);
        if (Number.isFinite(rate)) pctSindicato = rate;
        if (sindMatch[1]?.toUpperCase().includes('U.O.M')) {
          esUom = true;
          nombreSindicato = 'Sindicato U.O.M.';
        }
      }
      const faecysMatch = /F\.A\.E\.C\.Y\.S\.=([\d.]+)/i.exec(line);
      if (faecysMatch) {
        const rate = Number(faecysMatch[1]);
        if (Number.isFinite(rate)) {
          pctFaecys = rate;
          esComercio = true;
          nombreSindicato = 'Sindicato Empleados de Comercio';
        }
      }
    }
  }

  const razonSocial = leyendas.get(1) ?? folder;
  const dom1 = leyendas.get(2) ?? '';
  const dom2 = leyendas.get(3) ?? '';
  const direccion = [dom1, dom2].filter(Boolean).join(' ') || 'Sin domicilio';
  const provincia = leyendas.get(24)?.replace(/-$/, '').trim() || 'Buenos Aires';
  const banco = leyendas.get(10) ?? '';
  const ultimoPeriodo = leyendas.get(11) ?? '';

  const cuitRaw = (leyendas.get(30) ?? leyendas.get(5) ?? '').replace(/^CUIT\s*/i, '').trim();
  const cuit = cuitRaw || `00-${folder}-0`;

  const convenioNombre = esUom
    ? 'CCT 260/75 - U.O.M.'
    : esComercio
      ? 'CCT 130/75 - Comercio'
      : 'CCT General';

  const empresa: ParsedEmpresaDat = {
    folder,
    razonSocial,
    cuit,
    direccion,
    provincia,
    banco,
    ultimoPeriodo,
    convenioNombre,
    nombreSindicato,
    porcentajeSindicato: pctSindicato,
    porcentajeSindicatoNoAfiliado: esComercio ? 0.02 : pctSindicato,
    porcentajeFaecys: pctFaecys,
    alicuotaArt: 0.03,
    categorias,
    esUom,
    esComercio
  };

  // Parsear PERSONAL.DAT (registros de 2200 bytes)
  const personalBuf = await fs.readFile(path.join(folderPath, 'PERSONAL.DAT'));
  const empleados: ParsedEmpleadoDat[] = [];
  const defaultHourlyRate =
    Array.from(categorias.values()).find((c) => c.esHora)?.valor ?? 5000;
  const defaultMonthlyRate =
    Array.from(categorias.values()).find((c) => !c.esHora)?.valor ?? 900000;

  let idx = 1;
  for (let off = 0; off + 2200 <= personalBuf.length; off += 2200) {
    const rec = personalBuf.subarray(off, off + 2200);
    const rawNombre = readPascalString(rec, 0, 30);
    if (!rawNombre) continue;

    const { apellido, nombre } = splitApellidoNombre(rawNombre);
    const dniRaw = readPascalString(rec, 31, 18);
    const dniDigits = extractDniDigits(dniRaw);
    const domicilio = readPascalString(rec, 50, 32);
    const categoria = readPascalString(rec, 83, 6) || 'GENERAL';
    const cargo = readPascalString(rec, 90, 23);
    const sexo = readPascalString(rec, 114, 1);
    const nacionalidad = readPascalString(rec, 2067, 10) || 'Argentina';

    const fechaIngreso =
      parseYyMmDd(decodeTpReal(rec, 872)) ?? new Date('2020-01-01T00:00:00.000Z');
    const fechaEgreso = parseYyMmDd(decodeTpReal(rec, 878));
    const fechaNacimiento = parseYyMmDd(decodeTpReal(rec, 884));
    const basicoRaw = Math.round(decodeTpReal(rec, 890) * 100) / 100;
    const totalCobradoUltimo = Math.round(decodeTpReal(rec, 1754) * 100) / 100;
    const activo = !fechaEgreso && totalCobradoUltimo > 0;

    const catRule = categorias.get(categoria);
    const esHora = catRule?.esHora ?? categoria.startsWith('H-');
    const modalidadPago: 'MENSUAL' | 'JORNAL_HORA' = esHora ? 'JORNAL_HORA' : 'MENSUAL';

    let sueldoBasico = basicoRaw;
    if (sueldoBasico <= 0) {
      sueldoBasico = catRule?.valor ?? (esHora ? defaultHourlyRate : defaultMonthlyRate);
    }

    const cuil = dniDigits ? `20-${dniDigits}-0` : `00-00000000-${idx}`;

    empleados.push({
      legajo: String(idx).padStart(3, '0'),
      apellido,
      nombre,
      dni: dniDigits || dniRaw,
      cuil,
      domicilio,
      categoria,
      cargo: cargo || catRule?.cargo || '',
      sexo,
      fechaIngreso,
      fechaEgreso,
      fechaNacimiento,
      nacionalidad,
      modalidadPago,
      sueldoBasico,
      banco,
      activo
    });
    idx++;
  }

  return { empresa, empleados };
}
