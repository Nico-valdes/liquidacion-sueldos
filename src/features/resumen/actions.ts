'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { getCurrentPeriodo } from '@/lib/format';

export interface ResumenEmpresaRow {
  empresaId: string;
  razonSocial: string;
  cuit: string;
  empleadosActivos: number;
  liquidacionesEmitidas: number;
  totalNeto: number;
  costoTotalEmpleador: number;
  estado: 'Liquidada' | 'Parcial' | 'Pendiente';
}

export interface ResumenPeriodoDTO {
  periodo: string;
  empresasActivas: number;
  empleadosActivos: number;
  empresasLiquidadas: number;
  empresasPendientes: number;
  totalNetoPeriodo: number;
  costoTotalPeriodo: number;
  rows: ResumenEmpresaRow[];
}

export async function getResumenPeriodo(periodoInput?: string): Promise<ResumenPeriodoDTO> {
  const { userId } = await auth.protect();
  const periodo =
    periodoInput && /^\d{4}-\d{2}$/.test(periodoInput)
      ? periodoInput
      : getCurrentPeriodo();

  const empresas = await db.empresa.findMany({
    where: { userId, activa: true },
    orderBy: { razonSocial: 'asc' },
    include: {
      empleados: {
        where: { userId, activo: true },
        select: { id: true }
      },
      liquidaciones: {
        where: { userId, periodo },
        select: { sueldoNeto: true, costoTotalEmpleador: true }
      }
    }
  });

  let empleadosActivos = 0;
  let empresasLiquidadas = 0;
  let totalNetoPeriodo = 0;
  let costoTotalPeriodo = 0;

  const rows: ResumenEmpresaRow[] = empresas.map((emp) => {
    const empCount = emp.empleados.length;
    const liqCount = emp.liquidaciones.length;
    const neto = emp.liquidaciones.reduce((acc, l) => acc + Number(l.sueldoNeto), 0);
    const costo = emp.liquidaciones.reduce(
      (acc, l) => acc + Number(l.costoTotalEmpleador),
      0
    );

    empleadosActivos += empCount;
    totalNetoPeriodo += neto;
    costoTotalPeriodo += costo;

    let estado: ResumenEmpresaRow['estado'] = 'Pendiente';
    if (empCount > 0 && liqCount >= empCount) {
      estado = 'Liquidada';
      empresasLiquidadas += 1;
    } else if (liqCount > 0) {
      estado = 'Parcial';
    }

    return {
      empresaId: emp.id,
      razonSocial: emp.razonSocial,
      cuit: emp.cuit,
      empleadosActivos: empCount,
      liquidacionesEmitidas: liqCount,
      totalNeto: neto,
      costoTotalEmpleador: costo,
      estado
    };
  });

  const empresasActivas = empresas.length;
  const empresasPendientes = empresasActivas - empresasLiquidadas;

  return {
    periodo,
    empresasActivas,
    empleadosActivos,
    empresasLiquidadas,
    empresasPendientes,
    totalNetoPeriodo,
    costoTotalPeriodo,
    rows
  };
}
