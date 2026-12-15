/**
 * Motor puro y determinístico de liquidación de sueldos (Argentina - LCT 20.744 / CCT).
 * Soporta MENSUAL, QUINCENA_1, QUINCENA_2, SAC, VACACIONES y FINAL (Egreso),
 * más Topes SIPA y conceptos propios por empresa.
 */

import { DIAS_MES_ESTANDAR } from '@/config/payroll-defaults';

export type TipoLiquidacion =
  | 'MENSUAL'
  | 'QUINCENA_1'
  | 'QUINCENA_2'
  | 'SAC'
  | 'VACACIONES'
  | 'FINAL';

export interface EmpresaPayrollRules {
  id: string;
  razonSocial: string;
  cuit: string;
  direccion: string;
  provincia: string;
  convenioNombre: string;
  nombreSindicato: string;
  porcentajeSindicato: number;
  porcentajeSindicatoNoAfiliado: number;
  porcentajeFaecys: number;
  nombrePresentismo?: string;
  porcentajePresentismo?: number;
  seguroVidaModo?: 'GLOBAL' | 'FIJO' | 'PORCENTAJE' | 'NINGUNO';
  seguroVidaValor?: number;
  seguroVidaEnQuincena1?: boolean;
  seguroVidaEnQuincena2?: boolean;
  alicuotaArt: number;
  pagaSeguroVidaObligatorio: boolean;
  pagaSeguroVidaCCT: boolean;
  pagaSeguroRetiro: boolean;
  pagaInacap: boolean;
  pagaContribucionOsecac: boolean;
  porcentajeContribucionSindical?: number;
  aplicaAcuerdosNoRemunerativos: boolean;
}

export interface ConceptoEmpresaRule {
  id: string;
  nombre: string;
  tipo: 'REMUNERATIVO' | 'NO_REMUNERATIVO' | 'DESCUENTO' | 'CONTRIBUCION_PATRONAL';
  modoCalculo: 'MONTO_FIJO' | 'PORCENTAJE_BASICO' | 'PORCENTAJE_REMUNERATIVO';
  valor: number;
  proporcionalDias: boolean;
  generaAdicionales: boolean;
  aplicaQuincena1?: boolean;
  aplicaQuincena2?: boolean;
  descuentaObraSocial?: boolean;
  descuentaSindicato?: boolean;
  descuentaFaecys?: boolean;
  descuentosAplicables?: string[];
}

export interface EmpleadoPayrollData {
  id: string;
  legajo: string;
  nombre: string;
  apellido: string;
  cuil: string;
  fechaIngreso: Date | string;
  categoria: string;
  modalidadPago?: 'MENSUAL' | 'JORNAL_HORA';
  sueldoBasico: number;
  banco: string;
  cbu: string;
  afiliadoSindicato: boolean;
}

export interface ParametrosMap {
  JUBILACION: number;
  LEY_19032: number;
  OBRA_SOCIAL: number;
  TOPE_MINIMO_SIPA: number;
  TOPE_MAXIMO_SIPA: number;
  SEGURO_VIDA_EMPLEADO: number;
  FONDO_COMUN_EMPLEADO: number;
  CONTRIBUCION_SIPA: number;
  CONTRIBUCION_OBRA_SOCIAL: number;
  MINIMO_NO_IMPONIBLE_SIPA: number;
  SUMA_FIJA_FFEP: number;
  MONTO_SCVO: number;
  MONTO_SEGURO_VIDA_CCT: number;
  ALICUOTA_SEGURO_RETIRO: number;
  MONTO_INACAP: number;
  MONTO_CONTRIBUCION_OSECAC: number;
  ACUERDO_NR_1: number;
  ACUERDO_NR_2: number;
  ACUERDO_NR_1_ETIQUETA?: string | null;
  ACUERDO_NR_2_ETIQUETA?: string | null;
}

export type ConceptoExtraTipo = 'REMUNERATIVO' | 'NO_REMUNERATIVO' | 'DESCUENTO';

export interface ConceptoExtraInput {
  id: string;
  tipo: ConceptoExtraTipo;
  descripcion: string;
  cantidad?: string;
  monto: number;
  descuentaObraSocial?: boolean;
  descuentaSindicato?: boolean;
  descuentaFaecys?: boolean;
  descuentosAplicables?: string[];
}

export interface NovedadesLiquidacion {
  diasTrabajados: number;
  horasTrabajadas?: number;
  horasPorDia?: number;
  feriadosTrabajados?: number;
  horasExtras50?: number;
  horasExtras100?: number;
  diasEnfermedad?: number;
  diasInasistencia?: number;
  pierdePresentismo?: boolean;
  redondearNeto?: boolean;
  observaciones?: string;
  // SAC
  incluirSac?: boolean;
  mejorRemuneracionSemestre?: number;
  diasSemestre?: number;
  // Vacaciones
  diasVacaciones?: number;
  // Liquidación Final (Egreso)
  conIndemnizacionAntiguedad?: boolean;
  conPreaviso?: boolean;
  diasVacacionesNoGozadas?: number;
  incluirSacProporcional?: boolean;
}

export interface PayrollConceptoLine {
  codigo: string;
  descripcion: string;
  base?: number;
  unidad?: string;
  cantidad?: string;
  tasa?: number;
  monto: number;
}

export interface PayrollDetalleJson {
  periodo: string;
  tipoLiquidacion: TipoLiquidacion;
  diasTrabajados: number;
  aniosAntiguedad: number;
  baseImponibleSipa: number;
  novedades: {
    horasPorDia?: number;
    feriadosTrabajados: number;
    horasExtras50: number;
    horasExtras100: number;
    diasEnfermedad: number;
    diasInasistencia: number;
    pierdePresentismo: boolean;
    redondearNeto: boolean;
    observaciones: string;
    incluirSac?: boolean;
    mejorRemuneracionSemestre?: number;
    diasSemestre?: number;
    diasVacaciones?: number;
    conIndemnizacionAntiguedad?: boolean;
    conPreaviso?: boolean;
    diasVacacionesNoGozadas?: number;
    incluirSacProporcional?: boolean;
  };
  conceptosExtra: ConceptoExtraInput[];
  remunerativos: {
    basico: number;
    antiguedad: number;
    presentismo: number;
    feriados: number;
    horasExtras50Monto: number;
    horasExtras100Monto: number;
    extrasMonto: number;
    items: PayrollConceptoLine[];
  };
  noRemunerativos: {
    aplica: boolean;
    acuerdo1: number;
    acuerdo1Antiguedad: number;
    acuerdo1Presentismo: number;
    acuerdo2: number;
    acuerdo2Antiguedad: number;
    acuerdo2Presentismo: number;
    extrasMonto: number;
    items: PayrollConceptoLine[];
  };
  descuentos: {
    jubilacion: number;
    ley19032: number;
    obraSocial: number;
    sindicato: number;
    faecys: number;
    seguroVidaEmpleado: number;
    fondoComunEmpleado: number;
    extrasMonto: number;
    items: PayrollConceptoLine[];
  };
  contribuciones: {
    artYfep: number;
    contribucionSipa: number;
    contribucionObraSocial: number;
    scvo: number;
    contribucionOsecac: number;
    inacap: number;
    seguroRetiro: number;
    seguroVidaCCT: number;
    subTotal: number;
    items: PayrollConceptoLine[];
  };
  tasasAplicadas: {
    nombreSindicato: string;
    porcentajeSindicato: number;
    porcentajeFaecys: number;
    nombrePresentismo?: string;
    porcentajePresentismo?: number;
    alicuotaArt: number;
    jubilacion: number;
    ley19032: number;
    obraSocial: number;
    contribucionSipa: number;
    contribucionObraSocial: number;
    alicuotaSeguroRetiro: number;
  };
}

export interface PayrollEngineInput {
  empresa: EmpresaPayrollRules;
  empleado: EmpleadoPayrollData;
  parametros: ParametrosMap;
  conceptosEmpresa?: ConceptoEmpresaRule[];
  periodo: string; // YYYY-MM
  tipoLiquidacion?: TipoLiquidacion;
  diasTrabajados: number;
  novedades?: Partial<NovedadesLiquidacion>;
  conceptosExtra?: ConceptoExtraInput[];
}

export interface PayrollEngineResult {
  totalRemunerativo: number;
  totalNoRemunerativo: number;
  totalDescuentos: number;
  sueldoNeto: number;
  costoTotalEmpleador: number;
  detalle: PayrollDetalleJson;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function fmtPctUnit(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`;
}

/**
 * Días legales de vacaciones según antigüedad (LCT Art. 150).
 */
export function calcularDiasVacacionesLegales(aniosAntiguedad: number): number {
  if (aniosAntiguedad < 5) return 14;
  if (aniosAntiguedad < 10) return 21;
  if (aniosAntiguedad < 20) return 28;
  return 35;
}

/**
 * Calcula los años completos de antigüedad al cierre del período (YYYY-MM).
 */
export function calcularAniosAntiguedad(
  fechaIngreso: Date | string,
  periodo: string
): number {
  const match = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!match) return 0;

  const periodoYear = Number(match[1]);
  const periodoMonth = Number(match[2]);
  const finMesPeriodo = new Date(Date.UTC(periodoYear, periodoMonth, 0));

  const ingreso = new Date(fechaIngreso);
  if (Number.isNaN(ingreso.getTime())) return 0;

  const ingresoYear = ingreso.getUTCFullYear();
  const ingresoMonth = ingreso.getUTCMonth() + 1;
  const ingresoDay = ingreso.getUTCDate();

  let anios = periodoYear - ingresoYear;
  const periodEndMonth = finMesPeriodo.getUTCMonth() + 1;
  const periodEndDay = finMesPeriodo.getUTCDate();

  if (
    periodEndMonth < ingresoMonth ||
    (periodEndMonth === ingresoMonth && periodEndDay < ingresoDay)
  ) {
    anios -= 1;
  }

  return Math.max(0, anios);
}

/**
 * Convierte un array de ParametroGlobal en un mapa tipado con defaults seguros.
 */
export function buildParametrosMap(
  rows: Array<{ clave: string; valor: number | string; textoEtiqueta?: string | null }>
): ParametrosMap {
  const byKey = new Map(rows.map((r) => [r.clave, r]));
  const num = (clave: string, fallback = 0) => {
    const row = byKey.get(clave);
    if (!row) return fallback;
    const parsed = Number(row.valor);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    JUBILACION: num('JUBILACION', 0.11),
    LEY_19032: num('LEY_19032', 0.03),
    OBRA_SOCIAL: num('OBRA_SOCIAL', 0.03),
    TOPE_MINIMO_SIPA: num('TOPE_MINIMO_SIPA', 0),
    TOPE_MAXIMO_SIPA: num('TOPE_MAXIMO_SIPA', 0),
    SEGURO_VIDA_EMPLEADO: num('SEGURO_VIDA_EMPLEADO', 0),
    FONDO_COMUN_EMPLEADO: num('FONDO_COMUN_EMPLEADO', 0),
    CONTRIBUCION_SIPA: num('CONTRIBUCION_SIPA', 0.18),
    CONTRIBUCION_OBRA_SOCIAL: num('CONTRIBUCION_OBRA_SOCIAL', 0.06),
    MINIMO_NO_IMPONIBLE_SIPA: num('MINIMO_NO_IMPONIBLE_SIPA', 0),
    SUMA_FIJA_FFEP: num('SUMA_FIJA_FFEP', 0),
    MONTO_SCVO: num('MONTO_SCVO', 0),
    MONTO_SEGURO_VIDA_CCT: num('MONTO_SEGURO_VIDA_CCT', 0),
    ALICUOTA_SEGURO_RETIRO: num('ALICUOTA_SEGURO_RETIRO', 0.016),
    MONTO_INACAP: num('MONTO_INACAP', 0),
    MONTO_CONTRIBUCION_OSECAC: num('MONTO_CONTRIBUCION_OSECAC', 0),
    ACUERDO_NR_1: num('ACUERDO_NR_1', 0),
    ACUERDO_NR_2: num('ACUERDO_NR_2', 0),
    ACUERDO_NR_1_ETIQUETA: byKey.get('ACUERDO_NR_1')?.textoEtiqueta ?? null,
    ACUERDO_NR_2_ETIQUETA: byKey.get('ACUERDO_NR_2')?.textoEtiqueta ?? null
  };
}

function applySipaCap(
  totalRemunerativo: number,
  topeMin: number,
  topeMax: number,
  factor = 1
): number {
  if (totalRemunerativo <= 0) return 0;
  const effMin = topeMin > 0 ? round2(topeMin * factor) : 0;
  const effMax = topeMax > 0 ? round2(topeMax * factor) : Infinity;
  return round2(Math.min(effMax, Math.max(effMin, totalRemunerativo)));
}

export function calcularLiquidacion(input: PayrollEngineInput): PayrollEngineResult {
  const { empresa, empleado, parametros, periodo } = input;
  const tipoLiquidacion: TipoLiquidacion = input.tipoLiquidacion ?? 'MENSUAL';

  const diasTrabajados = Math.max(
    0,
    Math.min(DIAS_MES_ESTANDAR, Math.trunc(input.diasTrabajados))
  );
  const esJornalHora = empleado.modalidadPago === 'JORNAL_HORA';
  const defaultHoras =
    tipoLiquidacion === 'QUINCENA_1' || tipoLiquidacion === 'QUINCENA_2' ? 100 : 200;
  const horasTrabajadas = Math.max(
    0,
    Number(input.novedades?.horasTrabajadas ?? defaultHoras)
  );
  const feriadosTrabajados = Math.max(0, Number(input.novedades?.feriadosTrabajados ?? 0));
  const horasExtras50 = Math.max(0, Number(input.novedades?.horasExtras50 ?? 0));
  const horasExtras100 = Math.max(0, Number(input.novedades?.horasExtras100 ?? 0));
  const diasEnfermedad = Math.max(0, Math.trunc(Number(input.novedades?.diasEnfermedad ?? 0)));
  const diasInasistencia = Math.max(
    0,
    Math.trunc(Number(input.novedades?.diasInasistencia ?? 0))
  );
  const pierdePresentismo = Boolean(input.novedades?.pierdePresentismo ?? false);
  const redondearNeto = Boolean(input.novedades?.redondearNeto ?? false);
  const observaciones = (input.novedades?.observaciones ?? '').trim();
  const conceptosExtra = input.conceptosExtra ?? [];
  const conceptosEmpresa = (input.conceptosEmpresa ?? []).filter((c) => {
    if (tipoLiquidacion === 'QUINCENA_1' && c.aplicaQuincena1 === false) return false;
    if (tipoLiquidacion === 'QUINCENA_2' && c.aplicaQuincena2 === false) return false;
    return true;
  });

  const tasaPresentismo = Math.max(0, Number(empresa.porcentajePresentismo ?? 1 / 12));
  const nombrePresentismo =
    empresa.nombrePresentismo?.trim() || 'Adicional por asistencia y puntualidad';

  const proporcionDias = diasTrabajados / DIAS_MES_ESTANDAR;
  const aniosAntiguedad = calcularAniosAntiguedad(empleado.fechaIngreso, periodo);
  const tasaAntiguedad = aniosAntiguedad * 0.01;

  const horasPorDia = Math.max(1, Number(input.novedades?.horasPorDia ?? 8));
  // Referencia mensual completa para SAC, Vacaciones y Liquidación Final
  const basicoMensualRef = esJornalHora
    ? round2(empleado.sueldoBasico * horasPorDia * 25)
    : empleado.sueldoBasico;
  const antiguedadMensualRef = round2(basicoMensualRef * tasaAntiguedad);
  const presentismoMensualRef = round2((basicoMensualRef + antiguedadMensualRef) * tasaPresentismo);
  const mejorRemuneracionDefault = round2(
    basicoMensualRef + antiguedadMensualRef + presentismoMensualRef
  );

  // 1. Haberes Remunerativos según TipoLiquidacion
  let basico = 0;
  let antiguedad = 0;
  let presentismo = 0;
  let feriados = 0;
  let horasExtras50Monto = 0;
  let horasExtras100Monto = 0;
  const remItems: PayrollConceptoLine[] = [];

  if (tipoLiquidacion === 'SAC') {
    const mejorRem = Math.max(
      0,
      Number(input.novedades?.mejorRemuneracionSemestre ?? mejorRemuneracionDefault)
    );
    const diasSem = Math.max(1, Math.min(180, Number(input.novedades?.diasSemestre ?? 180)));
    const sacMonto = round2((mejorRem / 2) * (diasSem / 180));
    basico = sacMonto;
    remItems.push({
      codigo: 'REM_SAC',
      descripcion: 'Sueldo Anual Complementario (SAC)',
      base: round2(mejorRem / 2),
      unidad: `${diasSem}/180 d.`,
      cantidad: `${diasSem} días`,
      monto: sacMonto
    });
  } else if (tipoLiquidacion === 'VACACIONES') {
    const diasVac = Math.max(
      1,
      Number(input.novedades?.diasVacaciones ?? calcularDiasVacacionesLegales(aniosAntiguedad))
    );
    const valorDiaVac = round2(mejorRemuneracionDefault / 25);
    const vacMonto = round2(valorDiaVac * diasVac);
    basico = vacMonto;
    remItems.push({
      codigo: 'REM_VACACIONES',
      descripcion: 'Licencia Anual por Vacaciones (Art. 155 LCT)',
      base: valorDiaVac,
      unidad: `${diasVac} d.`,
      cantidad: `${diasVac} días`,
      monto: vacMonto
    });
  } else {
    // MENSUAL, QUINCENA_1, QUINCENA_2, FINAL
    const valorDia = esJornalHora
      ? empleado.sueldoBasico
      : round2(empleado.sueldoBasico / DIAS_MES_ESTANDAR);
    basico = esJornalHora
      ? round2(empleado.sueldoBasico * horasTrabajadas)
      : round2(valorDia * diasTrabajados);

    feriados =
      feriadosTrabajados > 0
        ? esJornalHora
          ? round2(empleado.sueldoBasico * horasPorDia * feriadosTrabajados)
          : round2((empleado.sueldoBasico / 25) * feriadosTrabajados)
        : 0;

    const valorHoraNormal = esJornalHora
      ? empleado.sueldoBasico
      : round2(empleado.sueldoBasico / 200);
    horasExtras50Monto =
      horasExtras50 > 0 ? round2(valorHoraNormal * 1.5 * horasExtras50) : 0;
    horasExtras100Monto =
      horasExtras100 > 0 ? round2(valorHoraNormal * 2 * horasExtras100) : 0;

    const esLiquidacionPeriodica =
      tipoLiquidacion === 'MENSUAL' ||
      tipoLiquidacion === 'QUINCENA_1' ||
      tipoLiquidacion === 'QUINCENA_2';
    const diasVacInline = esLiquidacionPeriodica
      ? Math.max(0, Number(input.novedades?.diasVacaciones ?? 0))
      : 0;
    const valorDiaVacInline = esJornalHora
      ? round2(empleado.sueldoBasico * horasPorDia)
      : round2(empleado.sueldoBasico / 25);
    const vacacionesInlineMonto =
      diasVacInline > 0 ? round2(valorDiaVacInline * diasVacInline) : 0;

    const baseAntiguedad = round2(
      basico + feriados + horasExtras50Monto + horasExtras100Monto + vacacionesInlineMonto
    );
    antiguedad = round2(baseAntiguedad * tasaAntiguedad);
    const basePresentismo = round2(basico + antiguedad);
    presentismo =
      pierdePresentismo || tasaPresentismo <= 0 ? 0 : round2(basePresentismo * tasaPresentismo);

    remItems.push(
      {
        codigo: 'REM_BASICO',
        descripcion: esJornalHora ? 'Horas Trabajadas' : 'Sueldo Básico',
        base: valorDia,
        unidad: esJornalHora ? `${horasTrabajadas} hs` : `${diasTrabajados} d.`,
        cantidad: esJornalHora ? `${horasTrabajadas} hs` : `${diasTrabajados} días`,
        monto: basico
      },
      {
        codigo: 'REM_ANTIGUEDAD',
        descripcion: `Adicional por antigüedad (${aniosAntiguedad} ${aniosAntiguedad === 1 ? 'año' : 'años'})`,
        base: baseAntiguedad,
        unidad: fmtPctUnit(tasaAntiguedad),
        tasa: tasaAntiguedad,
        monto: antiguedad
      },
      {
        codigo: 'REM_PRESENTISMO',
        descripcion: pierdePresentismo ? `${nombrePresentismo} (Perdido)` : nombrePresentismo,
        base: basePresentismo,
        unidad: pierdePresentismo ? '0%' : fmtPctUnit(tasaPresentismo),
        tasa: pierdePresentismo ? 0 : tasaPresentismo,
        monto: presentismo
      }
    );

    if (feriados > 0) {
      remItems.push({
        codigo: 'REM_FERIADOS',
        descripcion: 'Feriados Pagos',
        base: esJornalHora
          ? round2(empleado.sueldoBasico * horasPorDia)
          : round2(empleado.sueldoBasico / 25),
        unidad: `${feriadosTrabajados} d.`,
        cantidad: `${feriadosTrabajados} d.`,
        monto: feriados
      });
    }
    if (horasExtras50Monto > 0) {
      remItems.push({
        codigo: 'REM_HE_50',
        descripcion: 'Horas Extras al 50%',
        base: round2(valorHoraNormal * 1.5),
        unidad: `${horasExtras50} hs`,
        cantidad: `${horasExtras50} hs`,
        monto: horasExtras50Monto
      });
    }
    if (horasExtras100Monto > 0) {
      remItems.push({
        codigo: 'REM_HE_100',
        descripcion: 'Horas Extras al 100%',
        base: round2(valorHoraNormal * 2),
        unidad: `${horasExtras100} hs`,
        cantidad: `${horasExtras100} hs`,
        monto: horasExtras100Monto
      });
    }
    if (vacacionesInlineMonto > 0) {
      remItems.push({
        codigo: 'REM_VACACIONES',
        descripcion: 'Licencia Anual por Vacaciones (Art. 155 LCT)',
        base: valorDiaVacInline,
        unidad: `${diasVacInline} d.`,
        cantidad: `${diasVacInline} días`,
        monto: vacacionesInlineMonto
      });
    }
    if (esLiquidacionPeriodica && input.novedades?.incluirSac) {
      const mejorRemSac = Number(
        input.novedades?.mejorRemuneracionSemestre ?? mejorRemuneracionDefault
      );
      const diasSemSac = Math.max(1, Math.min(180, Number(input.novedades?.diasSemestre ?? 180)));
      const sacInlineMonto = round2((mejorRemSac / 2) * (diasSemSac / 180));
      if (sacInlineMonto > 0) {
        remItems.push({
          codigo: 'REM_SAC',
          descripcion: 'Sueldo Anual Complementario (SAC)',
          base: round2(mejorRemSac / 2),
          unidad: `${diasSemSac}/180 d.`,
          cantidad: `${diasSemSac}/180 días`,
          monto: sacInlineMonto
        });
      }
    }

    if (tipoLiquidacion === 'FINAL' && input.novedades?.incluirSacProporcional) {
      const diasSem = Math.max(1, Math.min(180, Number(input.novedades?.diasSemestre ?? 90)));
      const sacProp = round2((mejorRemuneracionDefault / 2) * (diasSem / 180));
      basico = round2(basico + sacProp);
      remItems.push({
        codigo: 'REM_SAC_PROP',
        descripcion: 'SAC Proporcional (Art. 123 LCT)',
        base: round2(mejorRemuneracionDefault / 2),
        unidad: `${diasSem}/180 d.`,
        monto: sacProp
      });
    }
  }

  // Conceptos configurados por la empresa (REMUNERATIVOS) - solo en liquidaciones normales/quincenas
  let empRemMonto = 0;
  if (tipoLiquidacion !== 'SAC' && tipoLiquidacion !== 'VACACIONES') {
    for (const ce of conceptosEmpresa.filter((c) => c.tipo === 'REMUNERATIVO')) {
      let monto = 0;
      let base = ce.valor;
      let unidad = ce.proporcionalDias ? `${diasTrabajados} d.` : 'Fijo';
      if (ce.modoCalculo === 'MONTO_FIJO') {
        base = ce.proporcionalDias ? round2(ce.valor / DIAS_MES_ESTANDAR) : ce.valor;
        monto = ce.proporcionalDias ? round2(ce.valor * proporcionDias) : round2(ce.valor);
      } else if (ce.modoCalculo === 'PORCENTAJE_BASICO') {
        base = basico;
        unidad = fmtPctUnit(ce.valor / 100);
        monto = round2(basico * (ce.valor / 100));
      } else {
        base = round2(basico + antiguedad + presentismo);
        unidad = fmtPctUnit(ce.valor / 100);
        monto = round2(base * (ce.valor / 100));
      }
      if (monto > 0) {
        empRemMonto = round2(empRemMonto + monto);
        remItems.push({
          codigo: `EMP_REM_${ce.id}`,
          descripcion: ce.nombre,
          base,
          unidad,
          monto
        });
      }
    }
  }

  const extrasRem = conceptosExtra.filter((c) => c.tipo === 'REMUNERATIVO' && c.monto > 0);
  const extrasRemMonto = round2(extrasRem.reduce((acc, c) => acc + c.monto, 0));
  for (const extra of extrasRem) {
    remItems.push({
      codigo: `REM_EXTRA_${extra.id}`,
      descripcion: extra.descripcion,
      base: round2(extra.monto),
      unidad: extra.cantidad || 'Fijo',
      cantidad: extra.cantidad,
      monto: round2(extra.monto)
    });
  }

  const totalRemunerativo = round2(
    remItems.reduce((acc, item) => acc + item.monto, 0)
  );

  // 2. Haberes No Remunerativos (Separados: Con Aportes CCT vs Indemnizaciones Exentas en FINAL)
  let acuerdo1 = 0;
  let acuerdo1Antiguedad = 0;
  let acuerdo1Presentismo = 0;
  let acuerdo2 = 0;
  let acuerdo2Antiguedad = 0;
  let acuerdo2Presentismo = 0;
  const nrItems: PayrollConceptoLine[] = [];

  if (
    empresa.aplicaAcuerdosNoRemunerativos &&
    tipoLiquidacion !== 'SAC' &&
    tipoLiquidacion !== 'VACACIONES'
  ) {
    if (parametros.ACUERDO_NR_1 > 0) {
      const label1 = parametros.ACUERDO_NR_1_ETIQUETA || 'Acuerdo No Remunerativo 1';
      acuerdo1 = round2(parametros.ACUERDO_NR_1 * proporcionDias);
      acuerdo1Antiguedad = round2(acuerdo1 * tasaAntiguedad);
      acuerdo1Presentismo =
        pierdePresentismo || tasaPresentismo <= 0
          ? 0
          : round2((acuerdo1 + acuerdo1Antiguedad) * tasaPresentismo);
      nrItems.push(
        {
          codigo: 'NR_ACUERDO_1',
          descripcion: label1,
          base: round2(parametros.ACUERDO_NR_1 / DIAS_MES_ESTANDAR),
          unidad: `${diasTrabajados} d.`,
          cantidad: `${diasTrabajados} días`,
          monto: acuerdo1
        },
        {
          codigo: 'NR_ACUERDO_1_ANT',
          descripcion: `Antigüedad s/ ${label1}`,
          base: acuerdo1,
          unidad: fmtPctUnit(tasaAntiguedad),
          tasa: tasaAntiguedad,
          monto: acuerdo1Antiguedad
        },
        {
          codigo: 'NR_ACUERDO_1_PRES',
          descripcion: `Asistencia s/ ${label1}`,
          base: round2(acuerdo1 + acuerdo1Antiguedad),
          unidad: pierdePresentismo ? '0%' : fmtPctUnit(tasaPresentismo),
          tasa: pierdePresentismo ? 0 : tasaPresentismo,
          monto: acuerdo1Presentismo
        }
      );
    }

    if (parametros.ACUERDO_NR_2 > 0) {
      const label2 = parametros.ACUERDO_NR_2_ETIQUETA || 'Acuerdo No Remunerativo 2';
      acuerdo2 = round2(parametros.ACUERDO_NR_2 * proporcionDias);
      acuerdo2Antiguedad = round2(acuerdo2 * tasaAntiguedad);
      acuerdo2Presentismo =
        pierdePresentismo || tasaPresentismo <= 0
          ? 0
          : round2((acuerdo2 + acuerdo2Antiguedad) * tasaPresentismo);
      nrItems.push(
        {
          codigo: 'NR_ACUERDO_2',
          descripcion: label2,
          base: round2(parametros.ACUERDO_NR_2 / DIAS_MES_ESTANDAR),
          unidad: `${diasTrabajados} d.`,
          cantidad: `${diasTrabajados} días`,
          monto: acuerdo2
        },
        {
          codigo: 'NR_ACUERDO_2_ANT',
          descripcion: `Antigüedad s/ ${label2}`,
          base: acuerdo2,
          unidad: fmtPctUnit(tasaAntiguedad),
          tasa: tasaAntiguedad,
          monto: acuerdo2Antiguedad
        },
        {
          codigo: 'NR_ACUERDO_2_PRES',
          descripcion: `Asistencia s/ ${label2}`,
          base: round2(acuerdo2 + acuerdo2Antiguedad),
          unidad: pierdePresentismo ? '0%' : fmtPctUnit(tasaPresentismo),
          tasa: pierdePresentismo ? 0 : tasaPresentismo,
          monto: acuerdo2Presentismo
        }
      );
    }
  }

  let empNRMonto = 0;
  let empNRObraSocial = 0;
  let empNRSindicato = 0;
  let empNRFaecys = 0;
  let empNRConAportes = 0;
  const nrPorDescuentoId = new Map<string, number>();
  const addNrParaDescuento = (descId: string, monto: number) => {
    nrPorDescuentoId.set(descId, round2((nrPorDescuentoId.get(descId) ?? 0) + monto));
  };
  if (tipoLiquidacion !== 'SAC' && tipoLiquidacion !== 'VACACIONES') {
    for (const ce of conceptosEmpresa.filter((c) => c.tipo === 'NO_REMUNERATIVO')) {
      const baseMonto =
        ce.modoCalculo === 'MONTO_FIJO'
          ? ce.proporcionalDias
            ? round2(ce.valor * proporcionDias)
            : round2(ce.valor)
          : round2(basico * (ce.valor / 100));

      if (baseMonto > 0) {
        let totalCeNR = baseMonto;
        empNRMonto = round2(empNRMonto + baseMonto);
        nrItems.push({
          codigo: `EMP_NR_${ce.id}`,
          descripcion: ce.nombre,
          base:
            ce.modoCalculo === 'MONTO_FIJO'
              ? ce.proporcionalDias
                ? round2(ce.valor / DIAS_MES_ESTANDAR)
                : ce.valor
              : basico,
          unidad:
            ce.modoCalculo === 'MONTO_FIJO'
              ? ce.proporcionalDias
                ? `${diasTrabajados} d.`
                : 'Fijo'
              : fmtPctUnit(ce.valor / 100),
          monto: baseMonto
        });

        if (ce.generaAdicionales) {
          const antCe = round2(baseMonto * tasaAntiguedad);
          const presCe =
            pierdePresentismo || tasaPresentismo <= 0
              ? 0
              : round2((baseMonto + antCe) * tasaPresentismo);
          totalCeNR = round2(totalCeNR + antCe + presCe);
          empNRMonto = round2(empNRMonto + antCe + presCe);
          if (antCe > 0) {
            nrItems.push({
              codigo: `EMP_NR_${ce.id}_ANT`,
              descripcion: `Antigüedad s/ ${ce.nombre}`,
              base: baseMonto,
              unidad: fmtPctUnit(tasaAntiguedad),
              monto: antCe
            });
          }
          if (presCe > 0) {
            nrItems.push({
              codigo: `EMP_NR_${ce.id}_PRES`,
              descripcion: `Asistencia s/ ${ce.nombre}`,
              base: round2(baseMonto + antCe),
              unidad: fmtPctUnit(tasaPresentismo),
              monto: presCe
            });
          }
        }

        if (ce.descuentaObraSocial) empNRObraSocial = round2(empNRObraSocial + totalCeNR);
        if (ce.descuentaSindicato) empNRSindicato = round2(empNRSindicato + totalCeNR);
        if (ce.descuentaFaecys) empNRFaecys = round2(empNRFaecys + totalCeNR);
        for (const descId of ce.descuentosAplicables ?? []) {
          addNrParaDescuento(descId, totalCeNR);
        }
        if (ce.descuentaObraSocial || ce.descuentaSindicato || ce.descuentaFaecys) {
          empNRConAportes = round2(empNRConAportes + totalCeNR);
        }
      }
    }
  }

  const extrasNR = conceptosExtra.filter((c) => c.tipo === 'NO_REMUNERATIVO' && c.monto > 0);
  const extrasNRMonto = round2(extrasNR.reduce((acc, c) => acc + c.monto, 0));
  let extrasNRObraSocial = 0;
  let extrasNRSindicato = 0;
  let extrasNRFaecys = 0;
  let extrasNRConAportes = 0;
  for (const extra of extrasNR) {
    const montoExtra = round2(extra.monto);
    if (extra.descuentaObraSocial) extrasNRObraSocial = round2(extrasNRObraSocial + montoExtra);
    if (extra.descuentaSindicato) extrasNRSindicato = round2(extrasNRSindicato + montoExtra);
    if (extra.descuentaFaecys) extrasNRFaecys = round2(extrasNRFaecys + montoExtra);
    for (const descId of extra.descuentosAplicables ?? []) {
      addNrParaDescuento(descId, montoExtra);
    }
    if (extra.descuentaObraSocial || extra.descuentaSindicato || extra.descuentaFaecys) {
      extrasNRConAportes = round2(extrasNRConAportes + montoExtra);
    }
    nrItems.push({
      codigo: `NR_EXTRA_${extra.id}`,
      descripcion: extra.descripcion,
      base: montoExtra,
      unidad: extra.cantidad || 'Fijo',
      cantidad: extra.cantidad,
      monto: montoExtra
    });
  }

  // Indemnizaciones exentas en Liquidación Final (Art. 245, 232, 156 LCT)
  let totalIndemnizatorioExento = 0;
  if (tipoLiquidacion === 'FINAL') {
    if (input.novedades?.conIndemnizacionAntiguedad) {
      const aniosIndem = Math.max(1, aniosAntiguedad);
      const montoArt245 = round2(mejorRemuneracionDefault * aniosIndem);
      totalIndemnizatorioExento = round2(totalIndemnizatorioExento + montoArt245);
      nrItems.push({
        codigo: 'NR_INDEM_245',
        descripcion: 'Indemnización por Antigüedad (Art. 245 LCT)',
        base: mejorRemuneracionDefault,
        unidad: `${aniosIndem} ${aniosIndem === 1 ? 'año' : 'años'}`,
        monto: montoArt245
      });
    }
    if (input.novedades?.conPreaviso) {
      const mesesPreaviso = aniosAntiguedad >= 5 ? 2 : 1;
      const montoPreaviso = round2(mejorRemuneracionDefault * mesesPreaviso);
      totalIndemnizatorioExento = round2(totalIndemnizatorioExento + montoPreaviso);
      nrItems.push({
        codigo: 'NR_PREAVISO_232',
        descripcion: 'Indemnización Sustitutiva de Preaviso (Art. 232 LCT)',
        base: mejorRemuneracionDefault,
        unidad: `${mesesPreaviso} ${mesesPreaviso === 1 ? 'mes' : 'meses'}`,
        monto: montoPreaviso
      });
    }
    const diasVacNoGozadas = Math.max(0, Number(input.novedades?.diasVacacionesNoGozadas ?? 0));
    if (diasVacNoGozadas > 0) {
      const valorDiaVac = round2(mejorRemuneracionDefault / 25);
      const montoVacNoGozadas = round2(valorDiaVac * diasVacNoGozadas);
      totalIndemnizatorioExento = round2(totalIndemnizatorioExento + montoVacNoGozadas);
      nrItems.push({
        codigo: 'NR_VAC_NO_GOZADAS',
        descripcion: 'Vacaciones No Gozadas (Art. 156 LCT)',
        base: valorDiaVac,
        unidad: `${diasVacNoGozadas} d.`,
        monto: montoVacNoGozadas
      });
    }
  }

  const acuerdosNRTotal = round2(
    acuerdo1 +
      acuerdo1Antiguedad +
      acuerdo1Presentismo +
      acuerdo2 +
      acuerdo2Antiguedad +
      acuerdo2Presentismo
  );

  const totalNoRemunerativoObraSocial = round2(
    acuerdosNRTotal + empNRObraSocial + extrasNRObraSocial
  );
  const totalNoRemunerativoSindicato = round2(
    acuerdosNRTotal + empNRSindicato + extrasNRSindicato
  );
  const totalNoRemunerativoFaecys = round2(
    acuerdosNRTotal + empNRFaecys + extrasNRFaecys
  );
  const totalNoRemunerativoConAportes = round2(
    acuerdosNRTotal + empNRConAportes + extrasNRConAportes
  );

  const totalNoRemunerativo = round2(
    acuerdosNRTotal + empNRMonto + extrasNRMonto + totalIndemnizatorioExento
  );

  // 3. Descuentos al Trabajador con Topes SIPA
  const factorTope = tipoLiquidacion === 'SAC' ? 0.5 : 1;
  const baseImponibleSipa = applySipaCap(
    totalRemunerativo,
    parametros.TOPE_MINIMO_SIPA,
    parametros.TOPE_MAXIMO_SIPA,
    factorTope
  );

  const jubilacion = round2(baseImponibleSipa * parametros.JUBILACION);
  const ley19032 = round2(baseImponibleSipa * parametros.LEY_19032);
  const obraSocialRem = round2(baseImponibleSipa * parametros.OBRA_SOCIAL);
  const obraSocialNR =
    totalNoRemunerativoObraSocial > 0
      ? round2(totalNoRemunerativoObraSocial * parametros.OBRA_SOCIAL)
      : 0;
  const obraSocial = round2(obraSocialRem + obraSocialNR);

  const baseBrutaAportes = round2(totalRemunerativo + totalNoRemunerativoConAportes);
  const baseSindicato = round2(totalRemunerativo + totalNoRemunerativoSindicato);
  const baseFaecys = round2(totalRemunerativo + totalNoRemunerativoFaecys);

  const tasaSindicatoAplicada = empleado.afiliadoSindicato
    ? empresa.porcentajeSindicato
    : empresa.porcentajeSindicatoNoAfiliado;
  const sindicato =
    tasaSindicatoAplicada > 0 ? round2(baseSindicato * tasaSindicatoAplicada) : 0;

  const faecys =
    empresa.porcentajeFaecys > 0 ? round2(baseFaecys * empresa.porcentajeFaecys) : 0;

  const seguroVidaModo = empresa.seguroVidaModo ?? 'GLOBAL';
  const seguroVidaValor = Math.max(0, Number(empresa.seguroVidaValor ?? 0));
  const aplicaSeguroVidaEnPeriodo =
    tipoLiquidacion !== 'SAC' &&
    tipoLiquidacion !== 'VACACIONES' &&
    (tipoLiquidacion !== 'QUINCENA_1' || (empresa.seguroVidaEnQuincena1 ?? true)) &&
    (tipoLiquidacion !== 'QUINCENA_2' || (empresa.seguroVidaEnQuincena2 ?? true));

  let seguroVidaEmpleado = 0;
  if (aplicaSeguroVidaEnPeriodo && seguroVidaModo !== 'NINGUNO') {
    if (seguroVidaModo === 'FIJO') {
      seguroVidaEmpleado = round2(seguroVidaValor);
    } else if (seguroVidaModo === 'PORCENTAJE') {
      seguroVidaEmpleado = round2(baseBrutaAportes * seguroVidaValor);
    } else {
      seguroVidaEmpleado = round2(parametros.SEGURO_VIDA_EMPLEADO);
    }
  }
  const fondoComunEmpleado =
    tipoLiquidacion === 'SAC' || tipoLiquidacion === 'VACACIONES'
      ? 0
      : round2(parametros.FONDO_COMUN_EMPLEADO);

  let empDescMonto = 0;
  const empDescItems: PayrollConceptoLine[] = [];
  if (tipoLiquidacion !== 'SAC' && tipoLiquidacion !== 'VACACIONES') {
    for (const ce of conceptosEmpresa.filter((c) => c.tipo === 'DESCUENTO')) {
      const nrExtraBase = nrPorDescuentoId.get(ce.id) ?? 0;
      const base =
        ce.modoCalculo === 'MONTO_FIJO'
          ? round2(ce.valor)
          : ce.modoCalculo === 'PORCENTAJE_BASICO'
            ? round2(basico + nrExtraBase)
            : round2(totalRemunerativo + nrExtraBase);
      const monto =
        ce.modoCalculo === 'MONTO_FIJO'
          ? round2(ce.valor)
          : round2(base * (ce.valor / 100));
      if (monto > 0) {
        empDescMonto = round2(empDescMonto + monto);
        empDescItems.push({
          codigo: `EMP_DESC_${ce.id}`,
          descripcion: ce.nombre,
          base,
          unidad: ce.modoCalculo === 'MONTO_FIJO' ? 'Fijo' : fmtPctUnit(ce.valor / 100),
          monto
        });
      }
    }
  }

  const extrasDesc = conceptosExtra.filter((c) => c.tipo === 'DESCUENTO' && c.monto > 0);
  const extrasDescMonto = round2(extrasDesc.reduce((acc, c) => acc + c.monto, 0));

  const totalDescuentos = round2(
    jubilacion +
      ley19032 +
      obraSocial +
      sindicato +
      faecys +
      seguroVidaEmpleado +
      fondoComunEmpleado +
      empDescMonto +
      extrasDescMonto
  );

  let sueldoNeto = round2(totalRemunerativo + totalNoRemunerativo - totalDescuentos);
  let ajusteRedondeo = 0;
  if (redondearNeto) {
    const netoRedondeado = Math.ceil(sueldoNeto);
    ajusteRedondeo = round2(netoRedondeado - sueldoNeto);
    if (ajusteRedondeo > 0) {
      nrItems.push({
        codigo: 'NR_REDONDEO',
        descripcion: 'Redondeo al entero',
        base: ajusteRedondeo,
        unidad: '1',
        monto: ajusteRedondeo
      });
      sueldoNeto = netoRedondeado;
    }
  }

  const totalRemunerativoFinal = totalRemunerativo;
  const totalNoRemunerativoFinal = round2(totalNoRemunerativo + ajusteRedondeo);

  const descItems: PayrollConceptoLine[] = [
    {
      codigo: 'DESC_JUBILACION',
      descripcion: 'Jubilación - Ley 24.241',
      base: baseImponibleSipa,
      unidad: fmtPctUnit(parametros.JUBILACION),
      tasa: parametros.JUBILACION,
      monto: jubilacion
    },
    {
      codigo: 'DESC_LEY_19032',
      descripcion: 'Ley 19.032 - INSSJP',
      base: baseImponibleSipa,
      unidad: fmtPctUnit(parametros.LEY_19032),
      tasa: parametros.LEY_19032,
      monto: ley19032
    },
    {
      codigo: 'DESC_OBRA_SOCIAL',
      descripcion: 'Obra Social (s/ Remunerativo)',
      base: baseImponibleSipa,
      unidad: fmtPctUnit(parametros.OBRA_SOCIAL),
      tasa: parametros.OBRA_SOCIAL,
      monto: obraSocialRem
    }
  ];

  if (obraSocialNR > 0) {
    descItems.push({
      codigo: 'DESC_OBRA_SOCIAL_NR',
      descripcion: 'Obra Social s/ NR',
      base: totalNoRemunerativoObraSocial,
      unidad: fmtPctUnit(parametros.OBRA_SOCIAL),
      tasa: parametros.OBRA_SOCIAL,
      monto: obraSocialNR
    });
  }

  descItems.push(
    {
      codigo: 'DESC_SINDICATO',
      descripcion: empleado.afiliadoSindicato
        ? `${empresa.nombreSindicato} (Afiliado)`
        : `${empresa.nombreSindicato} (No Afiliado)`,
      base: baseSindicato,
      unidad: fmtPctUnit(tasaSindicatoAplicada),
      tasa: tasaSindicatoAplicada,
      monto: sindicato
    },
    {
      codigo: 'DESC_FAECYS',
      descripcion: 'FAECyS',
      base: baseFaecys,
      unidad: fmtPctUnit(empresa.porcentajeFaecys),
      tasa: empresa.porcentajeFaecys,
      monto: faecys
    }
  );

  if (seguroVidaEmpleado > 0) {
    descItems.push({
      codigo: 'DESC_SEGURO_VIDA',
      descripcion: 'Seguro de Vida',
      base: seguroVidaModo === 'PORCENTAJE' ? baseBrutaAportes : seguroVidaEmpleado,
      unidad: seguroVidaModo === 'PORCENTAJE' ? fmtPctUnit(seguroVidaValor) : 'Fijo',
      tasa: seguroVidaModo === 'PORCENTAJE' ? seguroVidaValor : undefined,
      monto: seguroVidaEmpleado
    });
  }
  if (fondoComunEmpleado > 0) {
    descItems.push({
      codigo: 'DESC_FONDO_COMUN',
      descripcion: 'Fondo Común',
      base: fondoComunEmpleado,
      unidad: 'Fijo',
      monto: fondoComunEmpleado
    });
  }
  descItems.push(...empDescItems);
  for (const extra of extrasDesc) {
    descItems.push({
      codigo: `DESC_EXTRA_${extra.id}`,
      descripcion: extra.descripcion,
      base: round2(extra.monto),
      unidad: extra.cantidad || 'Fijo',
      cantidad: extra.cantidad,
      monto: round2(extra.monto)
    });
  }

  // 4. Contribuciones Patronales y Costo Empleador
  const esMensualOFinal =
    tipoLiquidacion === 'MENSUAL' ||
    tipoLiquidacion === 'QUINCENA_1' ||
    tipoLiquidacion === 'FINAL';
  const ffepMonto = esMensualOFinal ? parametros.SUMA_FIJA_FFEP : 0;
  const artYfep = round2(baseBrutaAportes * empresa.alicuotaArt + ffepMonto);
  const baseSipaContrib = Math.max(
    0,
    totalRemunerativoFinal -
      (tipoLiquidacion === 'MENSUAL' ? parametros.MINIMO_NO_IMPONIBLE_SIPA : 0)
  );
  const contribucionSipa = round2(baseSipaContrib * parametros.CONTRIBUCION_SIPA);
  const contribucionOSRem = round2(totalRemunerativoFinal * parametros.CONTRIBUCION_OBRA_SOCIAL);
  const contribucionOSNR =
    totalNoRemunerativoObraSocial > 0
      ? round2(totalNoRemunerativoObraSocial * parametros.CONTRIBUCION_OBRA_SOCIAL)
      : 0;
  const contribucionObraSocial = round2(contribucionOSRem + contribucionOSNR);

  const scvo =
    esMensualOFinal && empresa.pagaSeguroVidaObligatorio ? round2(parametros.MONTO_SCVO) : 0;
  const tasaContribSindical = Math.max(0, Number(empresa.porcentajeContribucionSindical ?? 0));
  const contribucionOsecac =
    esMensualOFinal && empresa.pagaContribucionOsecac
      ? tasaContribSindical > 0
        ? round2(baseBrutaAportes * tasaContribSindical)
        : round2(parametros.MONTO_CONTRIBUCION_OSECAC)
      : 0;
  const inacap = esMensualOFinal && empresa.pagaInacap ? round2(parametros.MONTO_INACAP) : 0;
  const seguroRetiro = empresa.pagaSeguroRetiro
    ? round2(totalRemunerativoFinal * parametros.ALICUOTA_SEGURO_RETIRO)
    : 0;
  const seguroVidaCCT =
    esMensualOFinal && empresa.pagaSeguroVidaCCT ? round2(parametros.MONTO_SEGURO_VIDA_CCT) : 0;

  let empContribMonto = 0;
  const empContribItems: PayrollConceptoLine[] = [];
  if (tipoLiquidacion !== 'SAC' && tipoLiquidacion !== 'VACACIONES') {
    for (const ce of conceptosEmpresa.filter((c) => c.tipo === 'CONTRIBUCION_PATRONAL')) {
      const base =
        ce.modoCalculo === 'MONTO_FIJO'
          ? ce.proporcionalDias
            ? round2(ce.valor * proporcionDias)
            : round2(ce.valor)
          : ce.modoCalculo === 'PORCENTAJE_BASICO'
            ? basico
            : totalRemunerativoFinal;
      const monto =
        ce.modoCalculo === 'MONTO_FIJO' ? base : round2(base * (ce.valor / 100));
      if (monto > 0) {
        empContribMonto = round2(empContribMonto + monto);
        empContribItems.push({
          codigo: `EMP_CONT_${ce.id}`,
          descripcion: ce.nombre,
          base: ce.modoCalculo === 'MONTO_FIJO' ? monto : base,
          unidad: ce.modoCalculo === 'MONTO_FIJO' ? 'Fijo' : fmtPctUnit(ce.valor / 100),
          monto
        });
      }
    }
  }

  const subTotalContribuciones = round2(
    artYfep +
      contribucionSipa +
      contribucionObraSocial +
      scvo +
      contribucionOsecac +
      inacap +
      seguroRetiro +
      seguroVidaCCT +
      empContribMonto
  );

  const costoTotalEmpleador = round2(
    totalRemunerativoFinal + totalNoRemunerativoFinal + subTotalContribuciones
  );

  const contribItems: PayrollConceptoLine[] = [
    {
      codigo: 'CONT_ART_FFEP',
      descripcion: 'ART + FFEP',
      base: baseBrutaAportes,
      unidad: fmtPctUnit(empresa.alicuotaArt),
      tasa: empresa.alicuotaArt,
      monto: artYfep
    },
    {
      codigo: 'CONT_SIPA',
      descripcion: 'Seguridad Social (SIPA / INSSJP / AAFF / FNE)',
      base: baseSipaContrib,
      unidad: fmtPctUnit(parametros.CONTRIBUCION_SIPA),
      tasa: parametros.CONTRIBUCION_SIPA,
      monto: contribucionSipa
    },
    {
      codigo: 'CONT_OBRA_SOCIAL',
      descripcion: 'Contribución Obra Social (s/ Rem.)',
      base: totalRemunerativoFinal,
      unidad: fmtPctUnit(parametros.CONTRIBUCION_OBRA_SOCIAL),
      tasa: parametros.CONTRIBUCION_OBRA_SOCIAL,
      monto: contribucionOSRem
    }
  ];

  if (contribucionOSNR > 0) {
    contribItems.push({
      codigo: 'CONT_OBRA_SOCIAL_NR',
      descripcion: 'Contribución Obra Social s/ NR',
      base: totalNoRemunerativoObraSocial,
      unidad: fmtPctUnit(parametros.CONTRIBUCION_OBRA_SOCIAL),
      tasa: parametros.CONTRIBUCION_OBRA_SOCIAL,
      monto: contribucionOSNR
    });
  }

  contribItems.push(
    {
      codigo: 'CONT_SCVO',
      descripcion: 'Seguro de Vida Obligatorio (SCVO)',
      unidad: 'Fijo',
      monto: scvo
    },
    {
      codigo: 'CONT_OSECAC',
      descripcion: 'Contribución Sindical',
      base: tasaContribSindical > 0 ? baseBrutaAportes : undefined,
      unidad: tasaContribSindical > 0 ? fmtPctUnit(tasaContribSindical) : 'Fijo',
      tasa: tasaContribSindical > 0 ? tasaContribSindical : undefined,
      monto: contribucionOsecac
    },
    {
      codigo: 'CONT_INACAP',
      descripcion: 'INACAP',
      unidad: 'Fijo',
      monto: inacap
    },
    {
      codigo: 'CONT_SEGURO_RETIRO',
      descripcion: 'Seguro de Retiro (La Estrella)',
      base: totalRemunerativoFinal,
      unidad: empresa.pagaSeguroRetiro ? fmtPctUnit(parametros.ALICUOTA_SEGURO_RETIRO) : '0%',
      tasa: empresa.pagaSeguroRetiro ? parametros.ALICUOTA_SEGURO_RETIRO : 0,
      monto: seguroRetiro
    },
    {
      codigo: 'CONT_SEGURO_VIDA_CCT',
      descripcion: 'Seguro de Vida CCT',
      unidad: 'Fijo',
      monto: seguroVidaCCT
    },
    ...empContribItems
  );

  return {
    totalRemunerativo: totalRemunerativoFinal,
    totalNoRemunerativo: totalNoRemunerativoFinal,
    totalDescuentos,
    sueldoNeto,
    costoTotalEmpleador,
    detalle: {
      periodo,
      tipoLiquidacion,
      diasTrabajados,
      aniosAntiguedad,
      baseImponibleSipa,
      novedades: {
        horasPorDia,
        feriadosTrabajados,
        horasExtras50,
        horasExtras100,
        diasEnfermedad,
        diasInasistencia,
        pierdePresentismo,
        redondearNeto,
        observaciones,
        incluirSac: input.novedades?.incluirSac,
        mejorRemuneracionSemestre: input.novedades?.mejorRemuneracionSemestre,
        diasSemestre: input.novedades?.diasSemestre,
        diasVacaciones: input.novedades?.diasVacaciones,
        conIndemnizacionAntiguedad: input.novedades?.conIndemnizacionAntiguedad,
        conPreaviso: input.novedades?.conPreaviso,
        diasVacacionesNoGozadas: input.novedades?.diasVacacionesNoGozadas,
        incluirSacProporcional: input.novedades?.incluirSacProporcional
      },
      conceptosExtra,
      remunerativos: {
        basico,
        antiguedad,
        presentismo,
        feriados,
        horasExtras50Monto,
        horasExtras100Monto,
        extrasMonto: round2(empRemMonto + extrasRemMonto),
        items: remItems.filter((item) => item.monto !== 0)
      },
      noRemunerativos: {
        aplica: empresa.aplicaAcuerdosNoRemunerativos,
        acuerdo1,
        acuerdo1Antiguedad,
        acuerdo1Presentismo,
        acuerdo2,
        acuerdo2Antiguedad,
        acuerdo2Presentismo,
        extrasMonto: round2(empNRMonto + extrasNRMonto),
        items: nrItems.filter((item) => item.monto !== 0)
      },
      descuentos: {
        jubilacion,
        ley19032,
        obraSocial,
        sindicato,
        faecys,
        seguroVidaEmpleado,
        fondoComunEmpleado,
        extrasMonto: round2(empDescMonto + extrasDescMonto),
        items: descItems.filter((item) => item.monto !== 0)
      },
      contribuciones: {
        artYfep,
        contribucionSipa,
        contribucionObraSocial,
        scvo,
        contribucionOsecac,
        inacap,
        seguroRetiro,
        seguroVidaCCT,
        subTotal: subTotalContribuciones,
        items: contribItems.filter((item) => item.monto !== 0)
      },
      tasasAplicadas: {
        nombreSindicato: empresa.nombreSindicato,
        porcentajeSindicato: tasaSindicatoAplicada,
        porcentajeFaecys: empresa.porcentajeFaecys,
        nombrePresentismo,
        porcentajePresentismo: tasaPresentismo,
        alicuotaArt: empresa.alicuotaArt,
        jubilacion: parametros.JUBILACION,
        ley19032: parametros.LEY_19032,
        obraSocial: parametros.OBRA_SOCIAL,
        contribucionSipa: parametros.CONTRIBUCION_SIPA,
        contribucionObraSocial: parametros.CONTRIBUCION_OBRA_SOCIAL,
        alicuotaSeguroRetiro: parametros.ALICUOTA_SEGURO_RETIRO
      }
    }
  };
}
