/**
 * Generador de Recibos de Sueldo en PDF (Original + Duplicado, Art. 140 LCT 20.744).
 * Formato A4 apaisado (297mm x 210mm) replicando exactamente la estética del Excel modelo
 * (cabeceras azul marino #1F3864, barras grises #808080, columna BASE sombreada sin grilla
 * interna, caja exterior limpia y gráfico Costo total empleador) duplicado dos veces.
 */

import { jsPDF } from 'jspdf';
import { formatARS, formatDateAR, numeroALetrasARS } from '@/lib/format';
import type { PayrollConceptoLine, PayrollDetalleJson, TipoLiquidacion } from './engine';

export interface PdfReceiptInput {
  empresa: {
    razonSocial: string;
    cuit: string;
    direccion: string;
    provincia: string;
    convenioNombre: string;
  };
  empleado: {
    legajo: string;
    nombre: string;
    apellido: string;
    cuil: string;
    fechaIngreso: Date | string;
    categoria: string;
    banco: string;
    cbu: string;
  };
  liquidacion: {
    periodo: string;
    tipoLiquidacion: TipoLiquidacion;
    fechaPago: Date | string;
    fechaPagoAportes: Date | string;
    diasTrabajados: number;
    totalRemunerativo: number;
    totalNoRemunerativo: number;
    totalDescuentos: number;
    sueldoNeto: number;
    costoTotalEmpleador?: number;
    detalle: PayrollDetalleJson;
  };
}

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
];

const TIPO_SHORT: Record<TipoLiquidacion, string> = {
  MENSUAL: 'M',
  QUINCENA_1: '1Q',
  QUINCENA_2: '2Q',
  SAC: 'SAC',
  VACACIONES: 'VAC',
  FINAL: 'FIN'
};

interface PieSlice {
  label: string;
  value: number;
  color: [number, number, number];
}

function drawPieChartOnly(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  slices: PieSlice[]
) {
  const valid = slices.filter((s) => s.value > 0);
  const total = valid.reduce((acc, s) => acc + s.value, 0);
  if (total <= 0) return;

  let startAngle = -Math.PI / 2;
  for (const slice of valid) {
    const angle = (slice.value / total) * Math.PI * 2;
    const endAngle = startAngle + angle;
    const steps = Math.max(8, Math.ceil((angle / (Math.PI * 2)) * 60));

    doc.setFillColor(slice.color[0], slice.color[1], slice.color[2]);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.3);

    const points: Array<[number, number]> = [];
    let prevX = cx;
    let prevY = cy;
    for (let i = 0; i <= steps; i++) {
      const theta = startAngle + (angle * i) / steps;
      const px = cx + r * Math.cos(theta);
      const py = cy + r * Math.sin(theta);
      points.push([px - prevX, py - prevY]);
      prevX = px;
      prevY = py;
    }
    points.push([cx - prevX, cy - prevY]);
    doc.lines(points, cx, cy, [1, 1], 'FD', true);

    startAngle = endAngle;
  }
}

function drawGrayColumnBar(doc: jsPDF, x: number, y: number, w: number): number {
  const h = 4.0;
  const colUnidCenter = x + w * 0.56;
  const colBaseCenter = x + w * 0.72;

  doc.setFillColor(128, 128, 128);
  doc.rect(x, y, w, h, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.0);
  doc.setTextColor(255);
  doc.text('CONCEPTO', x + w * 0.22, y + 2.8, { align: 'center' });
  doc.text('UNIDAD', colUnidCenter, y + 2.8, { align: 'center' });
  doc.text('BASE', colBaseCenter, y + 2.8, { align: 'center' });
  doc.text('MONTO', x + w - 8, y + 2.8, { align: 'center' });
  doc.setTextColor(20);
  return y + h;
}

function drawSectionBanner(doc: jsPDF, x: number, y: number, w: number, title: string): number {
  const h = 3.5;
  doc.setFillColor(238, 240, 244);
  doc.rect(x, y, w, h, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.7);
  doc.setTextColor(45);
  doc.text(title, x + w / 2, y + 2.5, { align: 'center' });
  return y + h;
}

function drawCleanRows(
  doc: jsPDF,
  x: number,
  startY: number,
  w: number,
  items: PayrollConceptoLine[],
  maxY: number,
  rowH = 3.0
): number {
  let y = startY;
  const unidCenter = x + w * 0.56;
  const baseBandX = x + w * 0.63;
  const baseBandW = w * 0.19;
  const baseCenter = baseBandX + baseBandW / 2;

  doc.setFontSize(5.9);

  for (const item of items) {
    if (item.monto === 0) continue;
    if (y + rowH > maxY) break;

    const desc =
      item.descripcion.length > 38 ? `${item.descripcion.slice(0, 35)}...` : item.descripcion;
    const unid = item.unidad ?? item.cantidad ?? '';
    const baseStr = typeof item.base === 'number' && item.base !== 0 ? formatARS(item.base) : '';

    // Sombreado sutil celeste en columna BASE (igual al Excel)
    doc.setFillColor(237, 242, 248);
    doc.rect(baseBandX, y, baseBandW, rowH, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(20);
    doc.text(desc, x + 1.5, y + 2.2);

    if (unid) {
      doc.setTextColor(31, 78, 120);
      doc.text(unid, unidCenter, y + 2.2, { align: 'center' });
    }
    if (baseStr) {
      doc.setTextColor(31, 78, 120);
      doc.text(baseStr, baseCenter, y + 2.2, { align: 'center' });
    }

    doc.setTextColor(20);
    doc.text(formatARS(item.monto), x + w - 1.5, y + 2.2, { align: 'right' });

    y += rowH;
  }
  return y;
}

function drawNavyBar(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  label: string,
  amount?: number,
  centeredLabel = false
): number {
  const h = 4.0;
  doc.setFillColor(31, 56, 100);
  doc.rect(x, y, w, h, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(255);
  if (centeredLabel) {
    doc.text(label, x + w * 0.42, y + 2.8, { align: 'center' });
  } else {
    doc.text(label, x + 1.5, y + 2.8);
  }
  if (typeof amount === 'number') {
    doc.text(formatARS(amount), x + w - 1.5, y + 2.8, { align: 'right' });
  }
  doc.setTextColor(20);
  return y + h;
}

function drawSubtotalBand(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  label: string,
  amount: number
): number {
  const h = 3.9;
  doc.setFillColor(220, 230, 241);
  doc.rect(x, y, w, h, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.0);
  doc.setTextColor(20);
  doc.text(label, x + w * 0.42, y + 2.75, { align: 'center' });
  doc.text(formatARS(amount), x + w - 1.5, y + 2.75, { align: 'right' });
  return y + h;
}

function fmtNumPlain(val: number): string {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val);
}

function drawCompositionBlock(
  doc: jsPDF,
  x: number,
  y: number,
  colW: number,
  title: string,
  totalVal: number,
  emplVal: number,
  trabVal?: number
) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(20);
  doc.text(title, x, y);
  doc.text(fmtNumPlain(totalVal), x + colW, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(45);
  doc.text('Empleador', x, y + 3.2);
  doc.text(fmtNumPlain(emplVal), x + colW, y + 3.2, { align: 'right' });

  if (typeof trabVal === 'number') {
    doc.text('Trabajador', x, y + 6.4);
    doc.text(fmtNumPlain(trabVal), x + colW, y + 6.4, { align: 'right' });
  }
}

function drawReceiptHalf(
  doc: jsPDF,
  offsetX: number,
  width: number,
  copyLabel: string,
  signatureLabel: string,
  input: PdfReceiptInput
) {
  const { empresa, empleado, liquidacion } = input;
  const { detalle } = liquidacion;
  const x = offsetX + 5.5;
  const w = width - 11;
  const topY = 5;
  let y = topY;

  // R1: Título blanco con borde fino (igual al Excel)
  doc.setFillColor(246, 248, 250);
  doc.setDrawColor(90);
  doc.setLineWidth(0.22);
  doc.rect(x, y, w, 4.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(20);
  doc.text('Recibo de Haberes Ley 20.744', x + w / 2, y + 3.1, { align: 'center' });
  y += 4.4;

  // R2-R4: Bloque Empresa (limpio, sin grilla interna)
  doc.setFillColor(255, 255, 255);
  doc.rect(x, y, w, 9.6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(20);
  doc.text(empresa.razonSocial.toUpperCase(), x + 2, y + 3.2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.7);
  doc.setTextColor(45);
  doc.text(copyLabel, x + w - 2, y + 3.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  doc.text(`${empresa.direccion} - ${empresa.provincia}`, x + 2, y + 6.0);
  doc.text(`C.U.I.T. EMPRESA: ${empresa.cuit}`, x + 2, y + 8.6);
  doc.text(empresa.convenioNombre, x + w - 2, y + 8.6, { align: 'right' });
  y += 9.6;

  // R6-R9: Cabecera Empleado en 2 bandas azul marino + valores blancos (sin líneas verticales)
  const [yrStr, moStr] = liquidacion.periodo.split('-');
  const mesNombre = MESES_ES[Number(moStr) - 1] ?? moStr;
  const mesCap = mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);
  const sueldoBruto = Number(
    (liquidacion.totalRemunerativo + liquidacion.totalNoRemunerativo).toFixed(2)
  );

  // Banda azul 1
  doc.setFillColor(31, 56, 100);
  doc.rect(x, y, w, 3.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(255);
  doc.text('Q.', x + 2, y + 2.6);
  doc.text('MES / AÑO', x + 15, y + 2.6);
  doc.text('APELLIDO Y NOMBRE', x + 46, y + 2.6);
  doc.text('N° LEGAJO', x + 83, y + 2.6);
  doc.text('SUELDO BRUTO', x + 101, y + 2.6);
  doc.text('ANTIGÜEDAD', x + w - 2, y + 2.6, { align: 'right' });
  y += 3.8;

  // Valores fila 1
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  doc.setTextColor(20);
  doc.text(TIPO_SHORT[liquidacion.tipoLiquidacion] ?? 'M', x + 2, y + 2.7);
  doc.text(`${mesCap}  ${yrStr}`, x + 15, y + 2.7);
  doc.setFont('helvetica', 'bold');
  doc.text(`${empleado.apellido}, ${empleado.nombre}`.slice(0, 26), x + 42, y + 2.7);
  doc.setFont('helvetica', 'normal');
  doc.text(empleado.legajo, x + 87, y + 2.7, { align: 'center' });
  doc.text(formatARS(sueldoBruto), x + 109, y + 2.7, { align: 'center' });
  doc.text(
    `${detalle.aniosAntiguedad} ${detalle.aniosAntiguedad === 1 ? 'año' : 'años'}`,
    x + w - 2,
    y + 2.7,
    { align: 'right' }
  );
  y += 3.8;

  // Banda azul 2
  doc.setFillColor(31, 56, 100);
  doc.rect(x, y, w, 3.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(255);
  doc.text('FECHA INGRESO', x + 2, y + 2.6);
  doc.text('CATEGORÍA LABORAL', x + 31, y + 2.6);
  doc.text('C.U.I.L.', x + 65, y + 2.6);
  doc.text('BANCO', x + 85, y + 2.6);
  doc.text('PERÍODO', x + 102, y + 2.6);
  doc.text('F.PAGO APORTES', x + w - 2, y + 2.6, { align: 'right' });
  y += 3.8;

  // Valores fila 2
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  doc.setTextColor(20);
  doc.text(formatDateAR(empleado.fechaIngreso), x + 2, y + 2.7);
  doc.text(empleado.categoria.slice(0, 21), x + 31, y + 2.7);
  doc.text(empleado.cuil, x + 65, y + 2.7);
  doc.text((empleado.banco || '-').slice(0, 11), x + 85, y + 2.7);
  doc.text(liquidacion.periodo, x + 102, y + 2.7);
  doc.text(formatDateAR(liquidacion.fechaPagoAportes), x + w - 2, y + 2.7, { align: 'right' });
  y += 3.9;

  // R10-R22: COSTO TOTAL EMPLEADOR + SUELDO BRUTO (oscuro)
  const contribItems = (detalle.contribuciones?.items ?? []).filter((i) => i.monto !== 0);
  const costoTotal =
    typeof liquidacion.costoTotalEmpleador === 'number' && liquidacion.costoTotalEmpleador > 0
      ? liquidacion.costoTotalEmpleador
      : Number((sueldoBruto + (detalle.contribuciones?.subTotal ?? 0)).toFixed(2));

  y = drawNavyBar(doc, x, y, w, 'COSTO TOTAL EMPLEADOR', costoTotal, true);
  y = drawGrayColumnBar(doc, x, y, w);
  y = drawCleanRows(doc, x, y, w, contribItems, 82, 2.9);
  y = drawSubtotalBand(
    doc,
    x,
    y,
    w,
    'SUB TOTAL CONTRIBUCIONES EMPLEADOR',
    detalle.contribuciones?.subTotal ?? 0
  );
  y = drawNavyBar(doc, x, y, w, 'SUELDO BRUTO', sueldoBruto, true);

  // R23-R42: RECIBO DE HABERES (Remunerativo / No Remunerativo / Descuentos)
  y = drawGrayColumnBar(doc, x, y, w);

  const remItems = (detalle.remunerativos?.items ?? []).filter((i) => i.monto !== 0);
  if (remItems.length > 0) {
    y = drawSectionBanner(doc, x, y, w, 'REMUNERATIVO');
    y = drawCleanRows(doc, x, y, w, remItems, 128, 2.95);
  }

  const nrItems = (detalle.noRemunerativos?.items ?? []).filter((i) => i.monto !== 0);
  if (nrItems.length > 0) {
    y = drawSectionBanner(doc, x, y, w, 'NO REMUNERATIVO');
    y = drawCleanRows(doc, x, y, w, nrItems, 128, 2.95);
  }

  const descItems = (detalle.descuentos?.items ?? []).filter((i) => i.monto !== 0);
  if (descItems.length > 0) {
    y = drawSectionBanner(doc, x, y, w, 'DESCUENTOS');
    y = drawCleanRows(doc, x, y, w, descItems, 128, 2.95);
  }

  // R41-R42: COMPOSICIÓN SALARIAL + SUELDO NETO $
  const compY = Math.max(y + 0.5, 124);
  doc.setFillColor(220, 230, 241);
  doc.rect(x, compY, w, 4.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.7);
  doc.setTextColor(20);
  doc.text('COMPOSICIÓN SALARIAL:', x + 1.5, compY + 2.9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Remunerativo: ${formatARS(liquidacion.totalRemunerativo)}   |   No Rem: ${formatARS(
      liquidacion.totalNoRemunerativo
    )}   |   Desc: ${formatARS(liquidacion.totalDescuentos)}`,
    x + w - 1.5,
    compY + 2.9,
    { align: 'right' }
  );

  const netoY = drawNavyBar(doc, x, compY + 4.2, w, 'SUELDO NETO $', liquidacion.sueldoNeto, true);

  // R43-R47: Recibí en letras + Depositado + Fecha + Espacio de Firma
  const enLetras = `Recibí la suma de: ${numeroALetrasARS(liquidacion.sueldoNeto)}.`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(25);
  const letrasLines = doc.splitTextToSize(enLetras, w - 4) as string[];
  let footY = netoY + 3.2;
  for (const line of letrasLines.slice(0, 2)) {
    doc.text(line, x + 2, footY);
    footY += 2.9;
  }

  const leftFooterY = footY + 0.8;
  doc.text(
    `Depositado en: ${empleado.banco || '-'}${empleado.cbu ? ` - CBU: ${empleado.cbu}` : ''}`,
    x + 2,
    leftFooterY
  );
  const fechaPagoDate = new Date(liquidacion.fechaPago);
  const diaPago = String(fechaPagoDate.getUTCDate()).padStart(2, '0');
  const mesPago = (MESES_ES[fechaPagoDate.getUTCMonth()] ?? '').toUpperCase();
  const anioPago = fechaPagoDate.getUTCFullYear();
  doc.setFont('helvetica', 'italic');
  doc.text(`${empresa.provincia}, ${diaPago} de ${mesPago} ${anioPago}.`, x + 2, leftFooterY + 3.4);

  // Espacio amplio para firma a la derecha
  const signLineY = leftFooterY + 8.6;
  doc.setFont('helvetica', 'bold');
  doc.setDrawColor(70);
  doc.setLineWidth(0.22);
  doc.line(x + w - 46, signLineY, x + w - 2, signLineY);
  doc.setFontSize(5.8);
  doc.text(signatureLabel, x + w - 24, signLineY + 3.1, { align: 'center' });

  const bodyEndY = Math.max(signLineY + 4.5, 156);

  // Caja exterior única englobando todo el recibo superior (igual al Excel)
  doc.setDrawColor(90);
  doc.setLineWidth(0.25);
  doc.rect(x, topY, w, bodyEndY - topY);

  // R48+: Detalle de la composición salarial | Costo total empleador (sin divisiones internas)
  const boxY = bodyEndY + 0.8;
  const boxH = 205.5 - boxY;
  if (boxH >= 38) {
    const leftW = w * 0.61;
    const rightW = w - leftW;
    const rightX = x + leftW;

    doc.setFillColor(220, 230, 241);
    doc.setDrawColor(90);
    doc.setLineWidth(0.22);
    doc.rect(x, boxY, leftW, 4.3, 'FD');
    doc.rect(rightX, boxY, rightW, 4.3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(20);
    doc.text('Detalle de la composición salarial', x + leftW / 2, boxY + 2.95, { align: 'center' });
    doc.text('Costo total empleador', rightX + rightW / 2, boxY + 2.95, { align: 'center' });

    const bodyY = boxY + 4.3;
    const bodyH = boxH - 4.3;
    doc.rect(x, bodyY, leftW, bodyH);
    doc.rect(rightX, bodyY, rightW, bodyH);

    const sindEmpl =
      (detalle.contribuciones?.inacap ?? 0) +
      (detalle.contribuciones?.seguroRetiro ?? 0) +
      (detalle.contribuciones?.seguroVidaCCT ?? 0);
    const sindTrab = (detalle.descuentos?.sindicato ?? 0) + (detalle.descuentos?.faecys ?? 0);
    const sindTotal = sindEmpl + sindTrab;

    const ssEmpl = detalle.contribuciones?.contribucionSipa ?? 0;
    const ssTrab = detalle.descuentos?.jubilacion ?? 0;
    const ssTotal = ssEmpl + ssTrab;

    const osEmpl =
      (detalle.contribuciones?.contribucionObraSocial ?? 0) +
      (detalle.contribuciones?.contribucionOsecac ?? 0);
    const osTrab = detalle.descuentos?.obraSocial ?? 0;
    const osTotal = osEmpl + osTrab;

    const inssjpTrab = detalle.descuentos?.ley19032 ?? 0;
    const inssjpEmpl = 0;
    const inssjpTotal = inssjpEmpl + inssjpTrab;

    const artTotal = detalle.contribuciones?.artYfep ?? 0;
    const scvoTotal = detalle.contribuciones?.scvo ?? 0;

    const subColW = leftW / 2 - 4;
    const c1X = x + 2;
    const c2X = x + leftW / 2 + 2;

    drawCompositionBlock(doc, c1X, bodyY + 3.8, subColW, 'Total Costo Sindical', sindTotal, sindEmpl, sindTrab);
    drawCompositionBlock(doc, c1X, bodyY + 14.8, subColW, 'Total Seguridad Social', ssTotal, ssEmpl, ssTrab);
    drawCompositionBlock(doc, c1X, bodyY + 25.8, subColW, 'Total Obra Social:', osTotal, osEmpl, osTrab);

    drawCompositionBlock(doc, c2X, bodyY + 3.8, subColW, 'Total costo INSSJP:', inssjpTotal, inssjpEmpl, inssjpTrab);
    drawCompositionBlock(doc, c2X, bodyY + 14.8, subColW, 'Total costo ART:', artTotal, artTotal);
    drawCompositionBlock(doc, c2X, bodyY + 25.8, subColW, 'Total Costo SCVO:', scvoTotal, scvoTotal);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.0);
    doc.setTextColor(60);
    doc.text(
      'Nota: Seguridad social del empleador incluye SIPA, FNE y Asignaciones Familiares',
      c1X,
      bodyY + bodyH - 1.5
    );

    const slices: PieSlice[] = [
      { label: 'Sueldo Neto', value: liquidacion.sueldoNeto, color: [79, 129, 189] },
      { label: 'Seg. Social Empl.', value: ssTotal, color: [192, 80, 77] },
      { label: 'Costo Sindical', value: sindTotal, color: [155, 187, 89] },
      { label: 'Obra Social', value: osTotal, color: [128, 100, 162] },
      { label: 'PAMI', value: inssjpTotal, color: [75, 172, 198] },
      { label: 'ART', value: artTotal, color: [247, 150, 70] }
    ];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.3);
    const legColW = (rightW - 4) / 2;
    slices.forEach((s, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = rightX + 2.5 + col * legColW;
      const ly = bodyY + 3.8 + row * 3.3;
      doc.setFillColor(s.color[0], s.color[1], s.color[2]);
      doc.rect(lx, ly - 1.9, 2.0, 2.0, 'F');
      doc.setTextColor(25);
      doc.text(s.label, lx + 2.7, ly);
    });

    const chartTopY = bodyY + 13;
    const availH = bodyY + bodyH - chartTopY - 1.5;
    const radius = Math.max(8, Math.min(13.2, availH / 2, (rightW - 6) / 2));
    drawPieChartOnly(doc, rightX + rightW / 2, chartTopY + availH / 2, radius, slices);
  }
}

function renderReceiptPage(doc: jsPDF, input: PdfReceiptInput) {
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const halfWidth = pageWidth / 2;

  // Línea de corte central punteada
  doc.setDrawColor(140);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(halfWidth, 5, halfWidth, pageHeight - 5);
  doc.setLineDashPattern([], 0);

  drawReceiptHalf(doc, 0, halfWidth, 'ORIGINAL - EMPLEADOR', 'Firma del Empleado', input);
  drawReceiptHalf(
    doc,
    halfWidth,
    halfWidth,
    'DUPLICADO - EMPLEADO',
    'Firma del Empleador',
    input
  );
}

export function generarReciboPdf(input: PdfReceiptInput): Buffer {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  renderReceiptPage(doc, input);

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}

export function generarLoteRecibosPdf(inputs: PdfReceiptInput[]): Buffer {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  inputs.forEach((input, idx) => {
    if (idx > 0) {
      doc.addPage('a4', 'landscape');
    }
    renderReceiptPage(doc, input);
  });

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
