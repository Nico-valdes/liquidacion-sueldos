/**
 * Generador de recibos de sueldo y costo empleador en formato .xlsx.
 * Toma como base `src/templates/recibo-base.xlsx` (Anexo III Decreto 407 / Art. 140 LCT)
 * usando exceljs, inserta filas dinámicas para conceptos extra, reajusta fórmulas
 * y preserva el gráfico circular nativo con jszip.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type { PayrollConceptoLine, PayrollDetalleJson } from './engine';

export interface ExcelReceiptInput {
  empresa: {
    razonSocial: string;
    cuit: string;
    direccion: string;
    provincia: string;
    convenioNombre: string;
    nombreSindicato: string;
    porcentajeSindicato: unknown;
    porcentajeSindicatoNoAfiliado?: unknown;
    porcentajeFaecys: unknown;
    nombrePresentismo?: string;
    porcentajePresentismo?: unknown;
    alicuotaArt: unknown;
    pagaSeguroVidaObligatorio: boolean;
    pagaSeguroVidaCCT: boolean;
    pagaSeguroRetiro: boolean;
    pagaInacap: boolean;
    pagaContribucionOsecac: boolean;
    aplicaAcuerdosNoRemunerativos: boolean;
  };
  empleado: {
    legajo: string;
    nombre: string;
    apellido: string;
    cuil: string;
    fechaIngreso: Date | string;
    categoria: string;
    cargo?: string;
    modalidadPago?: 'MENSUAL' | 'JORNAL_HORA';
    sueldoBasico: unknown;
    banco: string;
    cbu: string;
    afiliadoSindicato: boolean;
  };
  liquidacion: {
    periodo: string;
    fechaPago: Date | string;
    fechaPagoAportes: Date | string;
    diasTrabajados: number;
    detalle: PayrollDetalleJson;
  };
}

const TEMPLATE_PATH = path.join(process.cwd(), 'src', 'templates', 'recibo-base.xlsx');

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

function setVal(sheet: ExcelJS.Worksheet, addr: string, value: ExcelJS.CellValue) {
  sheet.getCell(addr).value = value;
}

function parseCellRef(ref: string): { col: string; row: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) return { col: 'A', row: 1 };
  return { col: m[1], row: Number(m[2]) };
}

function shiftFormulaRefs(formula: string, mapRow: (r: number) => number): string {
  return formula.replace(/([A-Z]{1,2})(\d+)/g, (_full, col: string, rowStr: string) => {
    const row = Number(rowStr);
    return `${col}${mapRow(row)}`;
  });
}

function copyRowStyle(
  sheet: ExcelJS.Worksheet,
  sourceRowNum: number,
  targetRowNum: number
) {
  const srcRow = sheet.getRow(sourceRowNum);
  const dstRow = sheet.getRow(targetRowNum);
  if (srcRow.height) dstRow.height = srcRow.height;
  for (let col = 1; col <= 9; col++) {
    const srcCell = srcRow.getCell(col);
    const dstCell = dstRow.getCell(col);
    dstCell.style = JSON.parse(JSON.stringify(srcCell.style));
  }
}

export async function generarReciboExcel(input: ExcelReceiptInput): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(TEMPLATE_PATH);

  const sheet = workbook.getWorksheet('Recibo de Sueldo ') ?? workbook.worksheets[0];
  if (!sheet) {
    throw new Error('La plantilla recibo-base.xlsx no contiene hojas válidas.');
  }

  const { empresa, empleado, liquidacion } = input;
  const { detalle } = liquidacion;

  const [yearStr, monthStr] = liquidacion.periodo.split('-');
  const year = Number(yearStr) || new Date().getFullYear();
  const month = Number(monthStr) || 1;
  const mesNombre = MESES_ES[month - 1] ?? liquidacion.periodo;

  const fechaIngresoDate = new Date(empleado.fechaIngreso);
  const fechaPagoDate = new Date(liquidacion.fechaPago);
  const fechaPagoAportesDate = new Date(liquidacion.fechaPagoAportes);
  const periodoDate = new Date(Date.UTC(year, month - 1, 1));

  // Identificar conceptos extra dinámicos fuera de las filas base de la plantilla
  const extraRem: PayrollConceptoLine[] = detalle.remunerativos.items.filter(
    (item) =>
      item.monto !== 0 &&
      item.codigo !== 'REM_BASICO' &&
      item.codigo !== 'REM_SAC' &&
      item.codigo !== 'REM_VACACIONES' &&
      item.codigo !== 'REM_ANTIGUEDAD' &&
      item.codigo !== 'REM_PRESENTISMO'
  );
  const extraNR: PayrollConceptoLine[] = detalle.noRemunerativos.items.filter(
    (item) =>
      item.monto !== 0 &&
      (item.codigo === 'NR_REDONDEO' ||
        item.codigo.startsWith('EMP_NR_') ||
        item.codigo.startsWith('NR_EXTRA_'))
  );
  const extraDesc: PayrollConceptoLine[] = detalle.descuentos.items.filter(
    (item) =>
      item.monto !== 0 &&
      (item.codigo === 'DESC_SEGURO_VIDA' ||
        item.codigo === 'DESC_FONDO_COMUN' ||
        item.codigo.startsWith('EMP_DESC_') ||
        item.codigo.startsWith('DESC_EXTRA_'))
  );

  const nRem = extraRem.length;
  const nNR = extraNR.length;
  const nDesc = extraDesc.length;
  const nTotal = nRem + nNR + nDesc;

  const mapRow = (r: number): number => {
    if (r <= 27) return r;
    if (r <= 34) return r + nRem;
    if (r <= 40) return r + nRem + nNR;
    return r + nTotal;
  };

  // Si hay conceptos extra, insertamos filas dinámicas y reajustamos merges y fórmulas
  if (nTotal > 0) {
    // 0. Desvincular sharedFormulas antes de spliceRows para evitar errores de maestro/clon
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.formula) {
          cell.value = { formula: cell.formula };
        }
      });
    });

    const originalMerges = [...(sheet.model.merges ?? [])];

    // 1. Deshacer merges desde la fila 25 en adelante antes de desplazar
    for (const range of originalMerges) {
      const [startRef] = range.split(':');
      if (parseCellRef(startRef).row >= 25) {
        sheet.unMergeCells(range);
      }
    }

    // 2. Desplazar filas en orden inverso (de abajo hacia arriba) para no pisar índices
    if (nDesc > 0) {
      sheet.spliceRows(41, 0, ...Array.from({ length: nDesc }, () => []));
    }
    if (nNR > 0) {
      sheet.spliceRows(35, 0, ...Array.from({ length: nNR }, () => []));
    }
    if (nRem > 0) {
      sheet.spliceRows(28, 0, ...Array.from({ length: nRem }, () => []));
    }

    // 3. Re-aplicar merges desplazados
    for (const range of originalMerges) {
      const [startRef, endRef] = range.split(':');
      const s = parseCellRef(startRef);
      const e = parseCellRef(endRef);
      if (s.row >= 25) {
        sheet.mergeCells(`${s.col}${mapRow(s.row)}:${e.col}${mapRow(e.row)}`);
      }
    }

    // 4. Re-mapear todas las fórmulas del libro a sus nuevas filas
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.formula) {
          const shifted = shiftFormulaRefs(cell.formula, mapRow);
          cell.value = { formula: shifted };
        }
      });
    });

    // 5. Actualizar los rangos =SUM(...) en la fila de Composición Salarial (ex-fila 41)
    const compRow = mapRow(41);
    sheet.getCell(`E${compRow}`).value = {
      formula: `SUM(I25:I${27 + nRem})`
    };
    sheet.getCell(`G${compRow}`).value = {
      formula: `SUM(I${mapRow(29)}:I${34 + nRem + nNR})`
    };
    sheet.getCell(`I${compRow}`).value = {
      formula: `SUM(I${mapRow(36)}:I${40 + nTotal})`
    };

    // 6. Poblar estilos, merges (G:H) y valores de cada fila extra insertada
    const populateExtras = (
      startRow: number,
      templateStyleRow: number,
      items: PayrollConceptoLine[]
    ) => {
      items.forEach((item, idx) => {
        const r = startRow + idx;
        copyRowStyle(sheet, templateStyleRow, r);
        sheet.mergeCells(`G${r}:H${r}`);
        setVal(sheet, `A${r}`, item.descripcion);
        setVal(sheet, `F${r}`, item.unidad ?? item.cantidad ?? '');
        const baseVal = typeof item.base === 'number' ? item.base : item.monto;
        setVal(sheet, `G${r}`, baseVal);
        setVal(sheet, `H${r}`, baseVal);
        setVal(sheet, `I${r}`, item.monto);
      });
    };

    populateExtras(28, 25, extraRem);
    populateExtras(35 + nRem, 29, extraNR);
    populateExtras(41 + nRem + nNR, 36, extraDesc);
  }

  // Cabecera Empresa
  setVal(sheet, 'A2', empresa.razonSocial);
  setVal(sheet, 'A3', `${empresa.direccion} - ${empresa.provincia}`);
  setVal(sheet, 'A4', `C.U.I.T: ${empresa.cuit}`);

  // Cabecera Empleado y Período
  setVal(sheet, 'B7', mesNombre);
  setVal(sheet, 'C7', year);
  setVal(sheet, 'D7', `${empleado.apellido}, ${empleado.nombre}`);
  const legajoNum = Number(empleado.legajo);
  setVal(sheet, 'G7', Number.isFinite(legajoNum) ? legajoNum : empleado.legajo);
  setVal(
    sheet,
    'I7',
    `${detalle.aniosAntiguedad} ${detalle.aniosAntiguedad === 1 ? 'año' : 'años'}`
  );

  setVal(sheet, 'A9', fechaIngresoDate);
  setVal(sheet, 'C9', empleado.categoria);
  const cuilDigits = Number(empleado.cuil.replace(/\D/g, ''));
  setVal(sheet, 'F9', Number.isFinite(cuilDigits) && cuilDigits > 0 ? cuilDigits : empleado.cuil);
  setVal(sheet, 'G9', empleado.banco || '-');
  setVal(sheet, 'H9', periodoDate);
  setVal(sheet, 'I9', fechaPagoAportesDate);

  // Contribuciones Patronales (Filas 12-20, fórmulas intactas)
  setVal(sheet, 'F12', Number(empresa.alicuotaArt));
  setVal(sheet, 'F13', detalle.tasasAplicadas.contribucionSipa);
  setVal(sheet, 'F14', detalle.tasasAplicadas.contribucionObraSocial);

  const scvoMonto = empresa.pagaSeguroVidaObligatorio ? detalle.contribuciones.scvo : 0;
  setVal(sheet, 'F15', scvoMonto);
  setVal(sheet, 'G15', scvoMonto);
  setVal(sheet, 'H15', scvoMonto);
  if (scvoMonto === 0) sheet.getRow(15).hidden = true;

  const osecacMonto = empresa.pagaContribucionOsecac
    ? detalle.contribuciones.contribucionOsecac
    : 0;
  setVal(sheet, 'A17', 'Contribución Sindical');
  setVal(sheet, 'F17', osecacMonto);
  setVal(sheet, 'G17', osecacMonto);
  setVal(sheet, 'H17', osecacMonto);
  if (osecacMonto === 0) sheet.getRow(17).hidden = true;

  const inacapMonto = empresa.pagaInacap ? detalle.contribuciones.inacap : 0;
  setVal(sheet, 'F18', inacapMonto);
  if (inacapMonto === 0) sheet.getRow(18).hidden = true;

  const retiroTasa = empresa.pagaSeguroRetiro ? detalle.tasasAplicadas.alicuotaSeguroRetiro : 0;
  setVal(sheet, 'F19', retiroTasa);
  if (retiroTasa === 0 || detalle.contribuciones.seguroRetiro === 0) {
    sheet.getRow(19).hidden = true;
  }

  const vidaCctMonto = empresa.pagaSeguroVidaCCT ? detalle.contribuciones.seguroVidaCCT : 0;
  setVal(sheet, 'F20', vidaCctMonto);
  if (vidaCctMonto === 0) sheet.getRow(20).hidden = true;

  // Haberes Remunerativos base (Filas 25-27)
  const sueldoBasico = Number(empleado.sueldoBasico);
  const esJornalHora = empleado.modalidadPago === 'JORNAL_HORA';
  const pierdePres = detalle.novedades?.pierdePresentismo ?? false;
  const tasaPresentismo = pierdePres
    ? 0
    : Number(
        detalle.tasasAplicadas.porcentajePresentismo ?? empresa.porcentajePresentismo ?? 1 / 12
      );
  const nombrePresentismo =
    detalle.tasasAplicadas.nombrePresentismo ??
    empresa.nombrePresentismo ??
    'Adicional por asistencia y puntualidad';

  if (detalle.tipoLiquidacion === 'SAC' || detalle.tipoLiquidacion === 'VACACIONES') {
    const specialCode = detalle.tipoLiquidacion === 'SAC' ? 'REM_SAC' : 'REM_VACACIONES';
    const specialLine = detalle.remunerativos.items.find((i) => i.codigo === specialCode);
    setVal(
      sheet,
      'A25',
      specialLine?.descripcion ??
        (detalle.tipoLiquidacion === 'SAC'
          ? 'Sueldo Anual Complementario (SAC)'
          : 'Licencia Anual por Vacaciones (Art. 155 LCT)')
    );
    setVal(sheet, 'F25', specialLine?.unidad ?? '');
    const baseSpec = specialLine?.base ?? specialLine?.monto ?? 0;
    setVal(sheet, 'G25', baseSpec);
    setVal(sheet, 'H25', baseSpec);
    setVal(sheet, 'I25', specialLine?.monto ?? 0);
  } else if (esJornalHora) {
    const basicoLine = detalle.remunerativos.items.find((i) => i.codigo === 'REM_BASICO');
    const horasMatch = /(\d+(?:\.\d+)?)/.exec(basicoLine?.unidad ?? '200');
    const horas = horasMatch ? Number(horasMatch[1]) : 200;
    setVal(sheet, 'A25', 'Horas Trabajadas');
    setVal(sheet, 'F25', horas);
    setVal(sheet, 'G25', sueldoBasico);
    setVal(sheet, 'H25', sueldoBasico);
    sheet.getCell('I25').value = { formula: '+G25*F25' };
  } else {
    setVal(sheet, 'F25', liquidacion.diasTrabajados);
    setVal(sheet, 'G25', sueldoBasico);
    setVal(sheet, 'H25', sueldoBasico);
  }
  const baseAntiguedadExcel =
    detalle.remunerativos.basico +
    detalle.remunerativos.feriados +
    detalle.remunerativos.horasExtras50Monto +
    detalle.remunerativos.horasExtras100Monto;
  setVal(sheet, 'G26', baseAntiguedadExcel);
  setVal(sheet, 'H26', baseAntiguedadExcel);
  setVal(sheet, 'F26', detalle.aniosAntiguedad * 0.01);
  setVal(sheet, 'A27', nombrePresentismo);
  setVal(sheet, 'F27', tasaPresentismo);

  if (detalle.remunerativos.basico === 0) sheet.getRow(25).hidden = true;
  if (detalle.remunerativos.antiguedad === 0) sheet.getRow(26).hidden = true;
  if (detalle.remunerativos.presentismo === 0) sheet.getRow(27).hidden = true;

  // Haberes No Remunerativos base (Filas 29-34 mapeadas)
  const r29 = mapRow(29);
  const r30 = mapRow(30);
  const r31 = mapRow(31);
  const r32 = mapRow(32);
  const r33 = mapRow(33);
  const r34 = mapRow(34);

  const aplicaNR = empresa.aplicaAcuerdosNoRemunerativos;
  const diasProp = liquidacion.diasTrabajados > 0 ? liquidacion.diasTrabajados / 30 : 1;
  const acuerdo1Full = aplicaNR
    ? Math.round((detalle.noRemunerativos.acuerdo1 / diasProp) * 100) / 100
    : 0;
  const acuerdo2Full = aplicaNR
    ? Math.round((detalle.noRemunerativos.acuerdo2 / diasProp) * 100) / 100
    : 0;

  setVal(sheet, `F${r29}`, aplicaNR ? liquidacion.diasTrabajados : 0);
  setVal(sheet, `G${r29}`, acuerdo1Full);
  setVal(sheet, `H${r29}`, acuerdo1Full);
  setVal(sheet, `F${r30}`, detalle.aniosAntiguedad * 0.01);
  setVal(sheet, `F${r31}`, tasaPresentismo);

  setVal(sheet, `F${r32}`, aplicaNR ? liquidacion.diasTrabajados : 0);
  setVal(sheet, `G${r32}`, acuerdo2Full);
  setVal(sheet, `H${r32}`, acuerdo2Full);
  setVal(sheet, `F${r33}`, detalle.aniosAntiguedad * 0.01);
  setVal(sheet, `F${r34}`, tasaPresentismo);

  if (detalle.noRemunerativos.acuerdo1 === 0) sheet.getRow(r29).hidden = true;
  if (detalle.noRemunerativos.acuerdo1Antiguedad === 0) sheet.getRow(r30).hidden = true;
  if (detalle.noRemunerativos.acuerdo1Presentismo === 0) sheet.getRow(r31).hidden = true;
  if (detalle.noRemunerativos.acuerdo2 === 0) sheet.getRow(r32).hidden = true;
  if (detalle.noRemunerativos.acuerdo2Antiguedad === 0) sheet.getRow(r33).hidden = true;
  if (detalle.noRemunerativos.acuerdo2Presentismo === 0) sheet.getRow(r34).hidden = true;

  // Descuentos al Trabajador base (Filas 36-40 mapeadas)
  const r36 = mapRow(36);
  const r37 = mapRow(37);
  const r38 = mapRow(38);
  const r39 = mapRow(39);
  const r40 = mapRow(40);

  setVal(sheet, `F${r36}`, detalle.tasasAplicadas.jubilacion);
  setVal(sheet, `G${r36}`, detalle.baseImponibleSipa);
  setVal(sheet, `H${r36}`, detalle.baseImponibleSipa);
  setVal(sheet, `I${r36}`, detalle.descuentos.jubilacion);

  setVal(sheet, `F${r37}`, detalle.tasasAplicadas.ley19032);
  setVal(sheet, `G${r37}`, detalle.baseImponibleSipa);
  setVal(sheet, `H${r37}`, detalle.baseImponibleSipa);
  setVal(sheet, `I${r37}`, detalle.descuentos.ley19032);

  setVal(sheet, `F${r38}`, detalle.tasasAplicadas.obraSocial);
  setVal(sheet, `I${r38}`, detalle.descuentos.obraSocial);

  setVal(sheet, `A${r39}`, empresa.nombreSindicato);
  const tasaSindicato =
    detalle.tasasAplicadas.porcentajeSindicato ??
    (empleado.afiliadoSindicato
      ? Number(empresa.porcentajeSindicato)
      : Number(empresa.porcentajeSindicatoNoAfiliado ?? 0));
  setVal(sheet, `F${r39}`, tasaSindicato);
  setVal(sheet, `I${r39}`, detalle.descuentos.sindicato);

  const tasaFaecys = Number(empresa.porcentajeFaecys);
  setVal(sheet, `F${r40}`, tasaFaecys);
  setVal(sheet, `I${r40}`, detalle.descuentos.faecys);

  if (detalle.descuentos.jubilacion === 0) sheet.getRow(r36).hidden = true;
  if (detalle.descuentos.ley19032 === 0) sheet.getRow(r37).hidden = true;
  if (detalle.descuentos.obraSocial === 0) sheet.getRow(r38).hidden = true;
  if (detalle.descuentos.sindicato === 0) sheet.getRow(r39).hidden = true;
  if (detalle.descuentos.faecys === 0) sheet.getRow(r40).hidden = true;

  // Pie de recibo (Filas 45-46 mapeadas)
  const r45 = mapRow(45);
  const r46 = mapRow(46);

  setVal(
    sheet,
    `A${r45}`,
    `Depositado en: ${empleado.banco || '-'}${empleado.cbu ? ` - CBU: ${empleado.cbu}` : ''}`
  );
  const diaPago = String(fechaPagoDate.getUTCDate()).padStart(2, '0');
  const mesPago = (MESES_ES[fechaPagoDate.getUTCMonth()] ?? '').toUpperCase();
  const anioPago = fechaPagoDate.getUTCFullYear();
  setVal(sheet, `A${r46}`, `${empresa.provincia}, ${diaPago} de ${mesPago} ${anioPago}.`);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return preserveTemplateChart(Buffer.from(arrayBuffer), nTotal);
}

const CHART_ASSETS = [
  'xl/drawings/drawing1.xml',
  'xl/drawings/_rels/drawing1.xml.rels',
  'xl/charts/chart1.xml',
  'xl/charts/style1.xml',
  'xl/charts/colors1.xml',
  'xl/charts/_rels/chart1.xml.rels'
] as const;

const CHART_CONTENT_TYPES: Array<{ partName: string; contentType: string }> = [
  {
    partName: '/xl/drawings/drawing1.xml',
    contentType: 'application/vnd.openxmlformats-officedocument.drawing+xml'
  },
  {
    partName: '/xl/charts/chart1.xml',
    contentType: 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml'
  },
  {
    partName: '/xl/charts/style1.xml',
    contentType: 'application/vnd.ms-office.chartstyle+xml'
  },
  {
    partName: '/xl/charts/colors1.xml',
    contentType: 'application/vnd.ms-office.chartcolorstyle+xml'
  }
];

/**
 * Re-inyecta los archivos OOXML del gráfico circular y su drawing desde la plantilla original,
 * ajustando sus referencias de fila cuando se insertaron conceptos extra dinámicos.
 */
async function preserveTemplateChart(
  generatedBuffer: Buffer,
  rowOffset: number
): Promise<Buffer> {
  const templateBuffer = await fs.readFile(TEMPLATE_PATH);
  const [templateZip, outZip] = await Promise.all([
    JSZip.loadAsync(templateBuffer),
    JSZip.loadAsync(generatedBuffer)
  ]);

  for (const assetPath of CHART_ASSETS) {
    const file = templateZip.file(assetPath);
    if (!file) continue;

    if (rowOffset > 0 && assetPath === 'xl/charts/chart1.xml') {
      let xml = await file.async('string');
      xml = xml.replace(
        /(\$[HI]\$)(\d+):(\$[HI]\$)(\d+)/g,
        (_m, p1: string, r1: string, p2: string, r2: string) =>
          `${p1}${Number(r1) + rowOffset}:${p2}${Number(r2) + rowOffset}`
      );
      outZip.file(assetPath, xml);
    } else if (rowOffset > 0 && assetPath === 'xl/drawings/drawing1.xml') {
      let xml = await file.async('string');
      xml = xml.replace(
        /<xdr:row>(\d+)<\/xdr:row>/g,
        (_m, r: string) => `<xdr:row>${Number(r) + rowOffset}</xdr:row>`
      );
      outZip.file(assetPath, xml);
    } else {
      outZip.file(assetPath, await file.async('uint8array'));
    }
  }

  const sheetXmlPath = Object.keys(outZip.files).find((name) =>
    /^xl\/worksheets\/sheet\d+\.xml$/.test(name)
  );
  if (!sheetXmlPath) {
    return generatedBuffer;
  }

  const sheetFilename = path.posix.basename(sheetXmlPath);
  const drawingRelId = 'rId99';
  const relsPath = `xl/worksheets/_rels/${sheetFilename}.rels`;
  const existingRels = await outZip.file(relsPath)?.async('string');
  const drawingRelTag = `<Relationship Id="${drawingRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>`;

  if (existingRels) {
    if (!existingRels.includes('../drawings/drawing1.xml')) {
      outZip.file(
        relsPath,
        existingRels.replace('</Relationships>', `${drawingRelTag}</Relationships>`)
      );
    }
  } else {
    outZip.file(
      relsPath,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRelTag}</Relationships>`
    );
  }

  const sheetXml = await outZip.file(sheetXmlPath)?.async('string');
  if (sheetXml && !sheetXml.includes('<drawing ')) {
    outZip.file(
      sheetXmlPath,
      sheetXml.replace('</worksheet>', `<drawing r:id="${drawingRelId}"/></worksheet>`)
    );
  }

  const contentTypesPath = '[Content_Types].xml';
  let contentTypes = await outZip.file(contentTypesPath)?.async('string');
  if (contentTypes) {
    for (const ct of CHART_CONTENT_TYPES) {
      if (!contentTypes.includes(ct.partName)) {
        contentTypes = contentTypes.replace(
          '</Types>',
          `<Override PartName="${ct.partName}" ContentType="${ct.contentType}"/></Types>`
        );
      }
    }
    outZip.file(contentTypesPath, contentTypes);
  }

  const finalBytes = await outZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE'
  });
  return Buffer.from(finalBytes);
}
