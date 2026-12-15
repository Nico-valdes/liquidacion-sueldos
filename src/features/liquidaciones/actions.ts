'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { ensureParametrosGlobales } from '@/features/parametros/actions';
import {
  buildParametrosMap,
  calcularLiquidacion,
  type ConceptoEmpresaRule,
  type PayrollDetalleJson,
  type TipoLiquidacion
} from '@/lib/payroll/engine';
import {
  emitirLiquidacionIndividualSchema,
  type EmitirLiquidacionIndividualInput
} from './schemas';

export interface EmpleadoLiquidacionItem {
  empleadoId: string;
  legajo: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  cuil: string;
  fechaIngreso: string;
  categoria: string;
  modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
  sueldoBasico: number;
  afiliadoSindicato: boolean;
  liquidacionId: string | null;
  tipoLiquidacion: TipoLiquidacion;
  diasTrabajados: number;
  observaciones: string;
  totalRemunerativo: number;
  totalNoRemunerativo: number;
  totalDescuentos: number;
  sueldoNeto: number;
  costoTotalEmpleador: number;
  detalle: PayrollDetalleJson | null;
}

export interface LiquidacionHistorialDTO {
  id: string;
  empresaId: string;
  empresaRazonSocial: string;
  empleadoId: string;
  empleadoNombre: string;
  empleadoLegajo: string;
  empleadoCuil: string;
  periodo: string;
  tipoLiquidacion: TipoLiquidacion;
  fechaPago: string;
  fechaPagoAportes: string;
  diasTrabajados: number;
  observaciones: string | null;
  totalRemunerativo: number;
  totalNoRemunerativo: number;
  totalDescuentos: number;
  sueldoNeto: number;
  costoTotalEmpleador: number;
  detalleJson: PayrollDetalleJson;
}

export interface ResumenF931DTO {
  empresaId: string;
  periodo: string;
  cantidadRecibos: number;
  cantidadCuils: number;
  totalRemunerativo: number;
  totalNoRemunerativo: number;
  totalBruto: number;
  baseImponibleSipa: number;
  aportesJubilacion: number;
  aportesLey19032: number;
  aportesObraSocial: number;
  contribucionSipa: number;
  contribucionObraSocial: number;
  artYfep: number;
  scvo: number;
  sindicato: number;
  faecys: number;
  inacap: number;
  contribucionOsecac: number;
  seguroRetiro: number;
  seguroVidaCCT: number;
  totalF931Arca: number;
  totalSueldosNetos: number;
  costoTotalEmpleador: number;
}

export async function getEmpleadosParaLiquidar(
  empresaId: string,
  periodo: string,
  tipoLiquidacion: TipoLiquidacion = 'MENSUAL'
): Promise<{
  ok: boolean;
  rows: EmpleadoLiquidacionItem[];
  conceptosEmpresa: ConceptoEmpresaRule[];
  error?: string;
}> {
  const { userId } = await auth.protect();

  if (!empresaId || !/^\d{4}-\d{2}$/.test(periodo)) {
    return { ok: false, rows: [], conceptosEmpresa: [], error: 'Empresa o período inválido.' };
  }

  const [empresa, empleados, liquidaciones, conceptosRows, conceptosGlobalesRows] =
    await Promise.all([
      db.empresa.findFirst({ where: { id: empresaId, userId } }),
      db.empleado.findMany({
        where: { empresaId, userId, activo: true },
        orderBy: [{ apellido: 'asc' }, { nombre: 'asc' }]
      }),
      db.liquidacion.findMany({
        where: { empresaId, userId, periodo, tipoLiquidacion }
      }),
      db.conceptoEmpresa.findMany({
        where: { empresaId, userId, activo: true },
        orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }]
      }),
      db.conceptoGlobal.findMany({
        where: { userId, activo: true },
        orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }]
      })
    ]);

  if (!empresa) {
    return { ok: false, rows: [], conceptosEmpresa: [], error: 'Empresa no encontrada.' };
  }

  const conceptosEmpresa: ConceptoEmpresaRule[] = [
    ...conceptosGlobalesRows.map((c) => ({
      id: `GLOBAL_${c.id}`,
      nombre: c.nombre,
      tipo: c.tipo,
      modoCalculo: c.modoCalculo,
      valor: Number(c.valor),
      proporcionalDias: c.proporcionalDias,
      generaAdicionales: c.generaAdicionales,
      aplicaQuincena1: c.aplicaQuincena1,
      aplicaQuincena2: c.aplicaQuincena2,
      descuentaObraSocial: c.descuentaObraSocial,
      descuentaSindicato: c.descuentaSindicato,
      descuentaFaecys: c.descuentaFaecys,
      descuentosAplicables: c.descuentosAplicables ?? []
    })),
    ...conceptosRows.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      tipo: c.tipo,
      modoCalculo: c.modoCalculo,
      valor: Number(c.valor),
      proporcionalDias: c.proporcionalDias,
      generaAdicionales: c.generaAdicionales,
      aplicaQuincena1: c.aplicaQuincena1,
      aplicaQuincena2: c.aplicaQuincena2,
      descuentaObraSocial: c.descuentaObraSocial,
      descuentaSindicato: c.descuentaSindicato,
      descuentaFaecys: c.descuentaFaecys,
      descuentosAplicables: c.descuentosAplicables ?? []
    }))
  ];

  const liqByEmp = new Map(liquidaciones.map((l) => [l.empleadoId, l]));

  const rows: EmpleadoLiquidacionItem[] = empleados.map((emp) => {
    const liq = liqByEmp.get(emp.id);
    const defaultDias =
      tipoLiquidacion === 'QUINCENA_1' || tipoLiquidacion === 'QUINCENA_2' ? 15 : 30;
    return {
      empleadoId: emp.id,
      legajo: emp.legajo,
      nombre: emp.nombre,
      apellido: emp.apellido,
      nombreCompleto: `${emp.apellido}, ${emp.nombre}`,
      cuil: emp.cuil,
      fechaIngreso: emp.fechaIngreso.toISOString().slice(0, 10),
      categoria: emp.categoria,
      modalidadPago: emp.modalidadPago,
      sueldoBasico: Number(emp.sueldoBasico),
      afiliadoSindicato: emp.afiliadoSindicato,
      liquidacionId: liq?.id ?? null,
      tipoLiquidacion,
      diasTrabajados: liq?.diasTrabajados ?? defaultDias,
      observaciones: liq?.observaciones ?? '',
      totalRemunerativo: liq ? Number(liq.totalRemunerativo) : 0,
      totalNoRemunerativo: liq ? Number(liq.totalNoRemunerativo) : 0,
      totalDescuentos: liq ? Number(liq.totalDescuentos) : 0,
      sueldoNeto: liq ? Number(liq.sueldoNeto) : 0,
      costoTotalEmpleador: liq ? Number(liq.costoTotalEmpleador) : 0,
      detalle: (liq?.detalleJson as unknown as PayrollDetalleJson) ?? null
    };
  });

  return { ok: true, rows, conceptosEmpresa };
}

export async function emitirLiquidacionIndividual(
  input: EmitirLiquidacionIndividualInput
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();

  const parsed = emitirLiquidacionIndividualSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  const {
    empresaId,
    empleadoId,
    periodo,
    tipoLiquidacion,
    fechaPago,
    fechaPagoAportes,
    diasTrabajados,
    novedades,
    conceptosEmpresaOverrides,
    conceptosExtra
  } = parsed.data;

  const [empresa, empleado, parametrosRows, conceptosRows, conceptosGlobalesRows] =
    await Promise.all([
      db.empresa.findFirst({ where: { id: empresaId, userId } }),
      db.empleado.findFirst({ where: { id: empleadoId, empresaId, userId } }),
      ensureParametrosGlobales(),
      db.conceptoEmpresa.findMany({
        where: { empresaId, userId, activo: true },
        orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }]
      }),
      db.conceptoGlobal.findMany({
        where: { userId, activo: true },
        orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }]
      })
    ]);

  if (!empresa || !empleado) {
    return { ok: false, error: 'Empresa o empleado no encontrado.' };
  }

  const overridesMap = new Map(
    (conceptosEmpresaOverrides ?? []).map((o) => [o.id, o])
  );

  const combinedConceptos = [
    ...conceptosGlobalesRows.map((c) => ({ ...c, id: `GLOBAL_${c.id}` })),
    ...conceptosRows
  ];

  const conceptosEmpresa: ConceptoEmpresaRule[] = combinedConceptos
    .filter((c) => overridesMap.get(c.id)?.incluido ?? true)
    .map((c) => {
      const ov = overridesMap.get(c.id);
      return {
        id: c.id,
        nombre: c.nombre,
        tipo: c.tipo,
        modoCalculo: c.modoCalculo,
        valor: typeof ov?.valor === 'number' ? ov.valor : Number(c.valor),
        proporcionalDias: c.proporcionalDias,
        generaAdicionales: c.generaAdicionales,
        aplicaQuincena1: c.aplicaQuincena1,
        aplicaQuincena2: c.aplicaQuincena2,
        descuentaObraSocial: ov?.descuentaObraSocial ?? c.descuentaObraSocial,
        descuentaSindicato: ov?.descuentaSindicato ?? c.descuentaSindicato,
        descuentaFaecys: ov?.descuentaFaecys ?? c.descuentaFaecys,
        descuentosAplicables: ov?.descuentosAplicables ?? c.descuentosAplicables ?? []
      };
    });

  const parametros = buildParametrosMap(parametrosRows);
  const calc = calcularLiquidacion({
    empresa: {
      id: empresa.id,
      razonSocial: empresa.razonSocial,
      cuit: empresa.cuit,
      direccion: empresa.direccion,
      provincia: empresa.provincia,
      convenioNombre: empresa.convenioNombre,
      nombreSindicato: empresa.nombreSindicato,
      porcentajeSindicato: Number(empresa.porcentajeSindicato),
      porcentajeSindicatoNoAfiliado: Number(empresa.porcentajeSindicatoNoAfiliado),
      porcentajeFaecys: Number(empresa.porcentajeFaecys),
      nombrePresentismo: empresa.nombrePresentismo,
      porcentajePresentismo: Number(empresa.porcentajePresentismo),
      seguroVidaModo: empresa.seguroVidaModo,
      seguroVidaValor: Number(empresa.seguroVidaValor),
      seguroVidaEnQuincena1: empresa.seguroVidaEnQuincena1,
      seguroVidaEnQuincena2: empresa.seguroVidaEnQuincena2,
      alicuotaArt: Number(empresa.alicuotaArt),
      pagaSeguroVidaObligatorio: empresa.pagaSeguroVidaObligatorio,
      pagaSeguroVidaCCT: empresa.pagaSeguroVidaCCT,
      pagaSeguroRetiro: empresa.pagaSeguroRetiro,
      pagaInacap: empresa.pagaInacap,
      pagaContribucionOsecac: empresa.pagaContribucionOsecac,
      porcentajeContribucionSindical: Number(empresa.porcentajeContribucionSindical),
      aplicaAcuerdosNoRemunerativos: empresa.aplicaAcuerdosNoRemunerativos
    },
    empleado: {
      id: empleado.id,
      legajo: empleado.legajo,
      nombre: empleado.nombre,
      apellido: empleado.apellido,
      cuil: empleado.cuil,
      fechaIngreso: empleado.fechaIngreso,
      categoria: empleado.categoria,
      modalidadPago: empleado.modalidadPago,
      sueldoBasico: Number(empleado.sueldoBasico),
      banco: empleado.banco,
      cbu: empleado.cbu,
      afiliadoSindicato: empleado.afiliadoSindicato
    },
    parametros,
    conceptosEmpresa,
    periodo,
    tipoLiquidacion,
    diasTrabajados,
    novedades,
    conceptosExtra
  });

  const fechaPagoDate = new Date(`${fechaPago}T00:00:00.000Z`);
  const fechaAportesDate = new Date(`${fechaPagoAportes}T00:00:00.000Z`);
  const obsClean = novedades.observaciones?.trim() || null;

  await db.liquidacion.upsert({
    where: {
      empresaId_empleadoId_periodo_tipoLiquidacion: {
        empresaId,
        empleadoId,
        periodo,
        tipoLiquidacion
      }
    },
    update: {
      userId,
      fechaPago: fechaPagoDate,
      fechaPagoAportes: fechaAportesDate,
      diasTrabajados,
      observaciones: obsClean,
      totalRemunerativo: calc.totalRemunerativo,
      totalNoRemunerativo: calc.totalNoRemunerativo,
      totalDescuentos: calc.totalDescuentos,
      sueldoNeto: calc.sueldoNeto,
      costoTotalEmpleador: calc.costoTotalEmpleador,
      detalleJson: calc.detalle as unknown as Prisma.InputJsonValue
    },
    create: {
      userId,
      empresaId,
      empleadoId,
      periodo,
      tipoLiquidacion,
      fechaPago: fechaPagoDate,
      fechaPagoAportes: fechaAportesDate,
      diasTrabajados,
      observaciones: obsClean,
      totalRemunerativo: calc.totalRemunerativo,
      totalNoRemunerativo: calc.totalNoRemunerativo,
      totalDescuentos: calc.totalDescuentos,
      sueldoNeto: calc.sueldoNeto,
      costoTotalEmpleador: calc.costoTotalEmpleador,
      detalleJson: calc.detalle as unknown as Prisma.InputJsonValue
    }
  });

  revalidatePath('/dashboard/liquidaciones');
  revalidatePath('/dashboard');
  return { ok: true };
}

export async function getLiquidacionesHistorial(filters?: {
  empresaId?: string;
  periodo?: string;
}): Promise<LiquidacionHistorialDTO[]> {
  const { userId } = await auth.protect();

  const rows = await db.liquidacion.findMany({
    where: {
      userId,
      ...(filters?.empresaId ? { empresaId: filters.empresaId } : {}),
      ...(filters?.periodo ? { periodo: filters.periodo } : {})
    },
    orderBy: [{ periodo: 'desc' }, { createdAt: 'desc' }],
    take: 200,
    include: {
      empresa: { select: { razonSocial: true } },
      empleado: { select: { nombre: true, apellido: true, legajo: true, cuil: true } }
    }
  });

  return rows.map((r) => ({
    id: r.id,
    empresaId: r.empresaId,
    empresaRazonSocial: r.empresa.razonSocial,
    empleadoId: r.empleadoId,
    empleadoNombre: `${r.empleado.apellido}, ${r.empleado.nombre}`,
    empleadoLegajo: r.empleado.legajo,
    empleadoCuil: r.empleado.cuil,
    periodo: r.periodo,
    tipoLiquidacion: r.tipoLiquidacion as TipoLiquidacion,
    fechaPago: r.fechaPago.toISOString().slice(0, 10),
    fechaPagoAportes: r.fechaPagoAportes.toISOString().slice(0, 10),
    diasTrabajados: r.diasTrabajados,
    observaciones: r.observaciones,
    totalRemunerativo: Number(r.totalRemunerativo),
    totalNoRemunerativo: Number(r.totalNoRemunerativo),
    totalDescuentos: Number(r.totalDescuentos),
    sueldoNeto: Number(r.sueldoNeto),
    costoTotalEmpleador: Number(r.costoTotalEmpleador),
    detalleJson: r.detalleJson as unknown as PayrollDetalleJson
  }));
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function getResumenF931(
  empresaId: string,
  periodo: string
): Promise<ResumenF931DTO | null> {
  const { userId } = await auth.protect();
  if (!empresaId || !/^\d{4}-\d{2}$/.test(periodo)) return null;

  const liquidaciones = await db.liquidacion.findMany({
    where: { userId, empresaId, periodo }
  });

  const cuilsSet = new Set<string>();

  const acc: ResumenF931DTO = {
    empresaId,
    periodo,
    cantidadRecibos: liquidaciones.length,
    cantidadCuils: 0,
    totalRemunerativo: 0,
    totalNoRemunerativo: 0,
    totalBruto: 0,
    baseImponibleSipa: 0,
    aportesJubilacion: 0,
    aportesLey19032: 0,
    aportesObraSocial: 0,
    contribucionSipa: 0,
    contribucionObraSocial: 0,
    artYfep: 0,
    scvo: 0,
    sindicato: 0,
    faecys: 0,
    inacap: 0,
    contribucionOsecac: 0,
    seguroRetiro: 0,
    seguroVidaCCT: 0,
    totalF931Arca: 0,
    totalSueldosNetos: 0,
    costoTotalEmpleador: 0
  };

  for (const liq of liquidaciones) {
    cuilsSet.add(liq.empleadoId);
    const d = liq.detalleJson as unknown as PayrollDetalleJson;
    const rem = Number(liq.totalRemunerativo);
    const nr = Number(liq.totalNoRemunerativo);
    acc.totalRemunerativo = round2(acc.totalRemunerativo + rem);
    acc.totalNoRemunerativo = round2(acc.totalNoRemunerativo + nr);
    acc.totalBruto = round2(acc.totalBruto + rem + nr);
    acc.baseImponibleSipa = round2(acc.baseImponibleSipa + (d.baseImponibleSipa ?? rem));

    acc.aportesJubilacion = round2(acc.aportesJubilacion + (d.descuentos?.jubilacion ?? 0));
    acc.aportesLey19032 = round2(acc.aportesLey19032 + (d.descuentos?.ley19032 ?? 0));
    acc.aportesObraSocial = round2(acc.aportesObraSocial + (d.descuentos?.obraSocial ?? 0));
    acc.sindicato = round2(acc.sindicato + (d.descuentos?.sindicato ?? 0));
    acc.faecys = round2(acc.faecys + (d.descuentos?.faecys ?? 0));

    acc.contribucionSipa = round2(acc.contribucionSipa + (d.contribuciones?.contribucionSipa ?? 0));
    acc.contribucionObraSocial = round2(
      acc.contribucionObraSocial + (d.contribuciones?.contribucionObraSocial ?? 0)
    );
    acc.artYfep = round2(acc.artYfep + (d.contribuciones?.artYfep ?? 0));
    acc.scvo = round2(acc.scvo + (d.contribuciones?.scvo ?? 0));
    acc.inacap = round2(acc.inacap + (d.contribuciones?.inacap ?? 0));
    acc.contribucionOsecac = round2(
      acc.contribucionOsecac + (d.contribuciones?.contribucionOsecac ?? 0)
    );
    acc.seguroRetiro = round2(acc.seguroRetiro + (d.contribuciones?.seguroRetiro ?? 0));
    acc.seguroVidaCCT = round2(acc.seguroVidaCCT + (d.contribuciones?.seguroVidaCCT ?? 0));

    acc.totalSueldosNetos = round2(acc.totalSueldosNetos + Number(liq.sueldoNeto));
    acc.costoTotalEmpleador = round2(
      acc.costoTotalEmpleador + Number(liq.costoTotalEmpleador)
    );
  }

  acc.cantidadCuils = cuilsSet.size;
  acc.totalF931Arca = round2(
    acc.aportesJubilacion +
      acc.aportesLey19032 +
      acc.aportesObraSocial +
      acc.contribucionSipa +
      acc.contribucionObraSocial +
      acc.artYfep +
      acc.scvo
  );

  return acc;
}

export async function deleteLiquidacion(id: string): Promise<{ ok: boolean }> {
  const { userId } = await auth.protect();
  await db.liquidacion.deleteMany({ where: { id, userId } });
  revalidatePath('/dashboard/liquidaciones');
  revalidatePath('/dashboard');
  return { ok: true };
}
