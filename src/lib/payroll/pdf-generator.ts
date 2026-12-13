/**
 * Generador de Recibos de Sueldo en PDF (Original + Duplicado, Art. 140 LCT 20.744).
 * Formato A4 apaisado (297mm x 210mm) con dos cuerpos idénticos listos para imprimir y firmar.
 */

import { jsPDF } from 'jspdf';
import { formatARS, formatDateAR } from '@/lib/format';
import type { PayrollDetalleJson, TipoLiquidacion } from './engine';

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
    detalle: PayrollDetalleJson;
  };
}

const TIPO_LABELS: Record<TipoLiquidacion, string> = {
  MENSUAL: 'Mensual',
  QUINCENA_1: '1ra Quincena',
  QUINCENA_2: '2da Quincena',
  SAC: 'SAC (Aguinaldo)',
  VACACIONES: 'Vacaciones',
  FINAL: 'Liquidación Final'
};

function drawReceiptHalf(
  doc: jsPDF,
  offsetX: number,
  width: number,
  copyLabel: string,
  input: PdfReceiptInput
) {
  const { empresa, empleado, liquidacion } = input;
  const { detalle } = liquidacion;
  const x = offsetX + 8;
  const innerW = width - 16;
  let y = 12;

  // Encabezado legal
  doc.setDrawColor(40);
  doc.setLineWidth(0.3);
  doc.rect(x, y, innerW, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(empresa.razonSocial.toUpperCase(), x + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`CUIT: ${empresa.cuit} · ${empresa.convenioNombre}`, x + 3, y + 9.5);
  doc.text(`${empresa.direccion} (${empresa.provincia})`, x + 3, y + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(copyLabel, x + innerW - 3, y + 5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`RECIBO ART. 140 LCT`, x + innerW - 3, y + 9.5, { align: 'right' });
  doc.text(
    `${TIPO_LABELS[liquidacion.tipoLiquidacion] ?? 'Mensual'} · ${liquidacion.periodo}`,
    x + innerW - 3,
    y + 13.5,
    { align: 'right' }
  );

  y += 20;

  // Datos del empleado
  doc.rect(x, y, innerW, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`${empleado.apellido}, ${empleado.nombre}`, x + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`CUIL: ${empleado.cuil}   |   Legajo: ${empleado.legajo}`, x + 3, y + 9.5);
  doc.text(
    `Categoría: ${empleado.categoria}   |   Ingreso: ${formatDateAR(empleado.fechaIngreso)}`,
    x + 3,
    y + 13.5
  );

  doc.text(`F. Pago: ${formatDateAR(liquidacion.fechaPago)}`, x + innerW - 3, y + 5, {
    align: 'right'
  });
  doc.text(
    `Últ. Dep. Aportes: ${formatDateAR(liquidacion.fechaPagoAportes)}`,
    x + innerW - 3,
    y + 9.5,
    { align: 'right' }
  );
  doc.text(`Antigüedad: ${detalle.aniosAntiguedad} años`, x + innerW - 3, y + 13.5, {
    align: 'right'
  });

  y += 21;

  // Cabecera tabla conceptos
  const colConceptoW = innerW * 0.5;
  const colUnidW = innerW * 0.14;
  const colHabW = innerW * 0.18;

  doc.setFillColor(240, 240, 240);
  doc.rect(x, y, innerW, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('CONCEPTO', x + 2, y + 4.2);
  doc.text('UNID.', x + colConceptoW + colUnidW - 2, y + 4.2, { align: 'right' });
  doc.text('HABERES', x + colConceptoW + colUnidW + colHabW - 2, y + 4.2, { align: 'right' });
  doc.text('DESCUENTOS', x + innerW - 2, y + 4.2, { align: 'right' });

  y += 6;

  const haberesLines = [
    ...detalle.remunerativos.items.map((i) => ({ ...i, tag: '(R)' })),
    ...detalle.noRemunerativos.items.map((i) => ({ ...i, tag: '(NR)' }))
  ];
  const descuentosLines = detalle.descuentos.items.filter((i) => i.monto > 0);

  const tableTop = y;
  const rowH = 4.5;
  const maxBodyHeight = 108;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);

  const drawRow = (desc: string, unid: string, haber: number | null, descAmt: number | null) => {
    if (y + rowH > tableTop + maxBodyHeight) return;
    const truncated = desc.length > 44 ? `${desc.slice(0, 41)}...` : desc;
    doc.text(truncated, x + 2, y + 3.3);
    if (unid) {
      doc.text(unid, x + colConceptoW + colUnidW - 2, y + 3.3, { align: 'right' });
    }
    if (haber !== null) {
      doc.text(formatARS(haber), x + colConceptoW + colUnidW + colHabW - 2, y + 3.3, {
        align: 'right'
      });
    }
    if (descAmt !== null) {
      doc.text(formatARS(descAmt), x + innerW - 2, y + 3.3, { align: 'right' });
    }
    y += rowH;
  };

  for (const item of haberesLines) {
    drawRow(
      `${item.descripcion} ${item.tag}`,
      item.unidad ?? item.cantidad ?? '',
      item.monto,
      null
    );
  }
  for (const item of descuentosLines) {
    drawRow(item.descripcion, item.unidad ?? item.cantidad ?? '', null, item.monto);
  }

  // Marco fijo del cuerpo de la tabla
  doc.rect(x, tableTop, innerW, maxBodyHeight);
  y = tableTop + maxBodyHeight + 2;

  // Subtotales y Neto
  doc.setFillColor(246, 246, 246);
  doc.rect(x, y, innerW, 12, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(
    `Remunerativo: ${formatARS(liquidacion.totalRemunerativo)}   |   No Remun.: ${formatARS(
      liquidacion.totalNoRemunerativo
    )}   |   Descuentos: ${formatARS(liquidacion.totalDescuentos)}`,
    x + 3,
    y + 4.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`NETO A COBRAR: ${formatARS(liquidacion.sueldoNeto)}`, x + innerW - 3, y + 9.5, {
    align: 'right'
  });

  y += 15;

  // Pie: Banco/CBU + Firmas
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  const pagoDesc = empleado.banco
    ? `Acreditado en ${empleado.banco}${empleado.cbu ? ` (CBU ${empleado.cbu})` : ''}`
    : 'Pago en efectivo / transferencia';
  doc.text(pagoDesc, x, y);
  doc.text(`${empresa.provincia}, ${formatDateAR(liquidacion.fechaPago)}`, x, y + 4);

  const signY = y + 18;
  doc.line(x + 4, signY, x + 52, signY);
  doc.line(x + innerW - 52, signY, x + innerW - 4, signY);
  doc.setFontSize(7);
  doc.text('Firma del Empleador', x + 28, signY + 3.5, { align: 'center' });
  doc.text('Firma del Empleado', x + innerW - 28, signY + 3.5, { align: 'center' });
}

export function generarReciboPdf(input: PdfReceiptInput): Buffer {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const halfWidth = pageWidth / 2;

  // Línea de corte central punteada
  doc.setDrawColor(160);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(halfWidth, 6, halfWidth, pageHeight - 6);
  doc.setLineDashPattern([], 0);

  drawReceiptHalf(doc, 0, halfWidth, 'ORIGINAL - EMPLEADOR', input);
  drawReceiptHalf(doc, halfWidth, halfWidth, 'DUPLICADO - EMPLEADO', input);

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}
