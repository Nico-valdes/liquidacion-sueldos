import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { PayrollDetalleJson, TipoLiquidacion } from '@/lib/payroll/engine';
import { generarReciboPdf } from '@/lib/payroll/pdf-generator';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth.protect();
  const { id } = await context.params;

  const liq = await db.liquidacion.findFirst({
    where: { id, userId },
    include: { empresa: true, empleado: true }
  });

  if (!liq) {
    return NextResponse.json({ error: 'Liquidación no encontrada' }, { status: 404 });
  }

  const pdfBuffer = generarReciboPdf({
    empresa: liq.empresa,
    empleado: liq.empleado,
    liquidacion: {
      periodo: liq.periodo,
      tipoLiquidacion: liq.tipoLiquidacion as TipoLiquidacion,
      fechaPago: liq.fechaPago,
      fechaPagoAportes: liq.fechaPagoAportes,
      diasTrabajados: liq.diasTrabajados,
      totalRemunerativo: Number(liq.totalRemunerativo),
      totalNoRemunerativo: Number(liq.totalNoRemunerativo),
      totalDescuentos: Number(liq.totalDescuentos),
      sueldoNeto: Number(liq.sueldoNeto),
      costoTotalEmpleador: Number(liq.costoTotalEmpleador),
      detalle: liq.detalleJson as unknown as PayrollDetalleJson
    }
  });

  const safeApellido = liq.empleado.apellido.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `recibo_${liq.periodo}_${liq.tipoLiquidacion}_${liq.empleado.legajo}_${safeApellido}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
}
