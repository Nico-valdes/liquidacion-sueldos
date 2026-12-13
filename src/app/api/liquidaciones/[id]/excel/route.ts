import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { PayrollDetalleJson } from '@/lib/payroll/engine';
import { generarReciboExcel } from '@/lib/payroll/excel-generator';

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

  const buffer = await generarReciboExcel({
    empresa: liq.empresa,
    empleado: liq.empleado,
    liquidacion: {
      periodo: liq.periodo,
      fechaPago: liq.fechaPago,
      fechaPagoAportes: liq.fechaPagoAportes,
      diasTrabajados: liq.diasTrabajados,
      detalle: liq.detalleJson as unknown as PayrollDetalleJson
    }
  });

  const safeApellido = liq.empleado.apellido.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `recibo_${liq.periodo}_${liq.empleado.legajo}_${safeApellido}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
}
