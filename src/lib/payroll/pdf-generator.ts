/**
 * Generador de Recibos de Sueldo en PDF (Original + Duplicado, Art. 140 LCT 20.744).
 * Formato A4 apaisado (297mm x 210mm) replicando exactamente la estructura del Excel
 * (incluyendo el gráfico circular de Costo Total Empleador) duplicada dos veces para recortar.
 */

import { jsPDF } from 'jspdf';
import { formatARS, formatDateAR } from '@/lib/format';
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

function drawPieChart(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  slices: PieSlice[],
  legendX: number,
  legendY: number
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
    doc.setLineWidth(0.25);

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

  // Leyenda al costado con color, porcentaje y monto
  let ly = legendY;
  doc.setFontSize(5.7);
  for (const slice of valid) {
    const pct = ((slice.value / total) * 100).toFixed(1).replace('.', ',');
    doc.setFillColor(slice.color[0], slice.color[1], slice.color[2]);
    doc.rect(legendX, ly - 2.1, 2.4, 2.4, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(35);
    doc.text(`${slice.label} (${pct}%)`, legendX + 3.5, ly);
    doc.setFont('helvetica', 'bold');
    doc.text(formatARS(slice.value), legendX + 68, ly, { align: 'right' });
    ly += 4.3;
  }
}

function drawExcelTableHeader(doc: jsPDF, x: number, y: number, w: number): number {
  doc.setFillColor(228, 232, 238);
  doc.setDrawColor(130);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, 4.1, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(25);
  doc.text('CONCEPTO', x + 1.5, y + 2.9);
  doc.text('UNIDAD', x + w * 0.56, y + 2.9, { align: 'right' });
  doc.text('BASE', x + w * 0.77, y + 2.9, { align: 'right' });
  doc.text('MONTO', x + w - 1.5, y + 2.9, { align: 'right' });
  return y + 4.1;
}

function drawExcelSectionBand(doc: jsPDF, x: number, y: number, w: number, title: string): number {
  doc.setFillColor(242, 244, 247);
  doc.setDrawColor(160);
  doc.setLineWidth(0.18);
  doc.rect(x, y, w, 3.6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.6);
  doc.setTextColor(35);
  doc.text(title, x + 1.5, y + 2.6);
  return y + 3.6;
}

function drawExcelRows(
  doc: jsPDF,
  x: number,
  startY: number,
  w: number,
  items: PayrollConceptoLine[],
  maxY: number,
  rowH = 3.2
): number {
  let y = startY;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(30);

  for (const item of items) {
    if (item.monto === 0) continue;
    if (y + rowH > maxY) break;
    const desc =
      item.descripcion.length > 42 ? `${item.descripcion.slice(0, 39)}...` : item.descripcion;
    const unid = item.unidad ?? item.cantidad ?? '';
    const baseStr = typeof item.base === 'number' && item.base !== 0 ? formatARS(item.base) : '-';

    doc.text(desc, x + 1.5, y + 2.35);
    if (unid) {
      doc.text(unid, x + w * 0.56, y + 2.35, { align: 'right' });
    }
    doc.text(baseStr, x + w * 0.77, y + 2.35, { align: 'right' });
    doc.text(formatARS(item.monto), x + w - 1.5, y + 2.35, { align: 'right' });

    doc.setDrawColor(232);
    doc.setLineWidth(0.12);
    doc.line(x, y + rowH, x + w, y + rowH);
    y += rowH;
  }
  return y;
}

function drawExcelTotalBar(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  label: string,
  amount: number,
  dark = false
): number {
  if (dark) {
    doc.setFillColor(35, 42, 54);
    doc.setTextColor(255);
  } else {
    doc.setFillColor(236, 239, 243);
    doc.setTextColor(20);
  }
  doc.setDrawColor(120);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.9);
  doc.text(label, x + 1.5, y + 2.85);
  doc.text(formatARS(amount), x + w - 1.5, y + 2.85, { align: 'right' });
  doc.setTextColor(20);
  return y + 4;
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
  const x = offsetX + 6;
  const w = width - 12;
  let y = 6;

  // R1-R4: Título + Datos Empresa (igual al Excel)
  doc.setFillColor(35, 42, 54);
  doc.rect(x, y, w, 4.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(255);
  doc.text('Recibo de Haberes Ley 20.744', x + 2, y + 3.1);
  doc.setFontSize(5.8);
  doc.text(copyLabel, x + w - 2, y + 3.1, { align: 'right' });
  y += 4.4;

  doc.setDrawColor(110);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, 9.5);
  doc.setTextColor(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.text(empresa.razonSocial.toUpperCase(), x + 2, y + 3.4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(55);
  doc.text(`${empresa.direccion} - ${empresa.provincia}`, x + 2, y + 6.2);
  doc.text(`C.U.I.T. EMPRESA: ${empresa.cuit}`, x + 2, y + 8.7);
  doc.text(empresa.convenioNombre, x + w - 2, y + 8.7, { align: 'right' });
  y += 10.5;

  // R6-R9: Grilla Empleado y Período (igual a filas 6-9 del Excel)
  const [yrStr, moStr] = liquidacion.periodo.split('-');
  const mesNombre = MESES_ES[Number(moStr) - 1] ?? moStr;
  const mesCap = mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);
  const sueldoBruto = Number(
    (liquidacion.totalRemunerativo + liquidacion.totalNoRemunerativo).toFixed(2)
  );

  doc.setDrawColor(130);
  doc.rect(x, y, w, 12.2);
  doc.line(x, y + 6.1, x + w, y + 6.1);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5);
  doc.setTextColor(90);
  doc.text('Q.', x + 1.5, y + 2.2);
  doc.text('MES / AÑO', x + 9, y + 2.2);
  doc.text('APELLIDO Y NOMBRE', x + 31, y + 2.2);
  doc.text('N° LEGAJO', x + 84, y + 2.2);
  doc.text('SUELDO BRUTO', x + 101, y + 2.2);
  doc.text('ANTIGÜEDAD', x + w - 1.5, y + 2.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(20);
  doc.text(TIPO_SHORT[liquidacion.tipoLiquidacion] ?? 'M', x + 1.5, y + 4.9);
  doc.text(`${mesCap} ${yrStr}`, x + 9, y + 4.9);
  doc.setFont('helvetica', 'bold');
  doc.text(`${empleado.apellido}, ${empleado.nombre}`.slice(0, 30), x + 31, y + 4.9);
  doc.setFont('helvetica', 'normal');
  doc.text(empleado.legajo, x + 84, y + 4.9);
  doc.text(formatARS(sueldoBruto), x + 101, y + 4.9);
  doc.text(
    `${detalle.aniosAntiguedad} ${detalle.aniosAntiguedad === 1 ? 'año' : 'años'}`,
    x + w - 1.5,
    y + 4.9,
    { align: 'right' }
  );

  // Fila 2 de cabecera empleado (R8-R9)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5);
  doc.setTextColor(90);
  doc.text('FECHA INGRESO', x + 1.5, y + 8.3);
  doc.text('CATEGORÍA LABORAL', x + 25, y + 8.3);
  doc.text('C.U.I.L.', x + 64, y + 8.3);
  doc.text('BANCO', x + 86, y + 8.3);
  doc.text('PERÍODO', x + 106, y + 8.3);
  doc.text('F.PAGO APORTES', x + w - 1.5, y + 8.3, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(20);
  doc.text(formatDateAR(empleado.fechaIngreso), x + 1.5, y + 11.1);
  doc.text(empleado.categoria.slice(0, 22), x + 25, y + 11.1);
  doc.text(empleado.cuil, x + 64, y + 11.1);
  doc.text((empleado.banco || '-').slice(0, 12), x + 86, y + 11.1);
  doc.text(liquidacion.periodo, x + 106, y + 11.1);
  doc.text(formatDateAR(liquidacion.fechaPagoAportes), x + w - 1.5, y + 11.1, { align: 'right' });

  y += 13.5;

  // R10-R22: COSTO TOTAL EMPLEADOR (igual al bloque superior del Excel)
  const contribItems = (detalle.contribuciones?.items ?? []).filter((i) => i.monto !== 0);
  const costoTotal =
    typeof liquidacion.costoTotalEmpleador === 'number' && liquidacion.costoTotalEmpleador > 0
      ? liquidacion.costoTotalEmpleador
      : Number((sueldoBruto + (detalle.contribuciones?.subTotal ?? 0)).toFixed(2));

  y = drawExcelTotalBar(doc, x, y, w, 'COSTO TOTAL EMPLEADOR', costoTotal, true);
  y = drawExcelTableHeader(doc, x, y, w);
  y = drawExcelRows(doc, x, y, w, contribItems, 92, 3.0);
  y = drawExcelTotalBar(
    doc,
    x,
    y,
    w,
    'SUB TOTAL CONTRIBUCIONES EMPLEADOR',
    detalle.contribuciones?.subTotal ?? 0
  );
  y = drawExcelTotalBar(doc, x, y, w, 'SUELDO BRUTO', sueldoBruto);
  y += 1.5;

  // R23-R42: RECIBO DE HABERES (Remunerativo / No Remunerativo / Descuentos)
  y = drawExcelTableHeader(doc, x, y, w);

  const remItems = (detalle.remunerativos?.items ?? []).filter((i) => i.monto !== 0);
  if (remItems.length > 0) {
    y = drawExcelSectionBand(doc, x, y, w, 'REMUNERATIVO');
    y = drawExcelRows(doc, x, y, w, remItems, 146, 3.05);
  }

  const nrItems = (detalle.noRemunerativos?.items ?? []).filter((i) => i.monto !== 0);
  if (nrItems.length > 0) {
    y = drawExcelSectionBand(doc, x, y, w, 'NO REMUNERATIVO');
    y = drawExcelRows(doc, x, y, w, nrItems, 146, 3.05);
  }

  const descItems = (detalle.descuentos?.items ?? []).filter((i) => i.monto !== 0);
  if (descItems.length > 0) {
    y = drawExcelSectionBand(doc, x, y, w, 'DESCUENTOS');
    y = drawExcelRows(doc, x, y, w, descItems, 146, 3.05);
  }

  // R41-R42: COMPOSICIÓN SALARIAL + SUELDO NETO $
  const compY = Math.max(y + 1, 139);
  doc.setFillColor(246, 247, 249);
  doc.setDrawColor(120);
  doc.rect(x, compY, w, 4.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(30);
  doc.text('COMPOSICIÓN SALARIAL:', x + 1.5, compY + 3);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Rem: ${formatARS(liquidacion.totalRemunerativo)}   |   No Rem: ${formatARS(
      liquidacion.totalNoRemunerativo
    )}   |   Desc: ${formatARS(liquidacion.totalDescuentos)}`,
    x + w - 1.5,
    compY + 3,
    { align: 'right' }
  );

  const netoY = drawExcelTotalBar(
    doc,
    x,
    compY + 4.4,
    w,
    'SUELDO NETO $',
    liquidacion.sueldoNeto,
    true
  );

  // R43-R47: Recibí + Depositado en + Fecha + Firma
  let footY = netoY + 3.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(45);
  doc.text(
    `Recibí la suma de ${formatARS(liquidacion.sueldoNeto)} en concepto de haberes del período.`,
    x,
    footY
  );
  footY += 3.3;
  doc.text(
    `Depositado en: ${empleado.banco || '-'}${empleado.cbu ? ` - CBU: ${empleado.cbu}` : ''}`,
    x,
    footY
  );
  footY += 3.3;
  const fechaPagoDate = new Date(liquidacion.fechaPago);
  const diaPago = String(fechaPagoDate.getUTCDate()).padStart(2, '0');
  const mesPago = (MESES_ES[fechaPagoDate.getUTCMonth()] ?? '').toUpperCase();
  const anioPago = fechaPagoDate.getUTCFullYear();
  doc.text(`${empresa.provincia}, ${diaPago} de ${mesPago} ${anioPago}.`, x, footY);

  doc.setDrawColor(90);
  doc.setLineWidth(0.2);
  doc.line(x + w - 42, footY + 0.5, x + w - 2, footY + 0.5);
  doc.setFontSize(5.4);
  doc.text(signatureLabel, x + w - 22, footY + 3.3, { align: 'center' });

  // R48+: Gráfico circular "Costo total empleador" (igual al gráfico del Excel)
  const chartBoxY = Math.max(footY + 5.5, 165);
  const chartBoxH = 204 - chartBoxY;
  if (chartBoxH >= 28) {
    doc.setDrawColor(170);
    doc.setLineWidth(0.2);
    doc.rect(x, chartBoxY, w, chartBoxH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(25);
    doc.text('Costo total empleador', x + 2.5, chartBoxY + 4.2);

    const contribSipa = detalle.contribuciones?.contribucionSipa ?? 0;
    const contribOs = detalle.contribuciones?.contribucionObraSocial ?? 0;
    const art = detalle.contribuciones?.artYfep ?? 0;
    const sindicato =
      (detalle.descuentos?.sindicato ?? 0) +
      (detalle.descuentos?.faecys ?? 0) +
      (detalle.contribuciones?.inacap ?? 0) +
      (detalle.contribuciones?.seguroRetiro ?? 0) +
      (detalle.contribuciones?.seguroVidaCCT ?? 0);
    const pami = detalle.descuentos?.ley19032 ?? 0;
    const obraSocialTotal = (detalle.descuentos?.obraSocial ?? 0) + contribOs + (detalle.contribuciones?.contribucionOsecac ?? 0);
    const segSocial = (detalle.descuentos?.jubilacion ?? 0) + contribSipa;

    const slices: PieSlice[] = [
      { label: 'Sueldo Neto', value: liquidacion.sueldoNeto, color: [59, 130, 246] },
      { label: 'Seg. Social', value: segSocial, color: [245, 158, 11] },
      { label: 'Obra Social', value: obraSocialTotal, color: [16, 185, 129] },
      { label: 'Costo Sindical', value: sindicato, color: [139, 92, 246] },
      { label: 'PAMI (INSSJP)', value: pami, color: [239, 68, 68] },
      { label: 'ART / SCVO', value: art + (detalle.contribuciones?.scvo ?? 0), color: [100, 116, 139] }
    ];

    const radius = Math.min(13.5, (chartBoxH - 8) / 2);
    drawPieChart(
      doc,
      x + 20,
      chartBoxY + 5.5 + radius,
      radius,
      slices,
      x + 42,
      chartBoxY + 9.5
    );
  }
}

function renderReceiptPage(doc: jsPDF, input: PdfReceiptInput) {
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const halfWidth = pageWidth / 2;

  // Línea de corte central punteada
  doc.setDrawColor(160);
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
