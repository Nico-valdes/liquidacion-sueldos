import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { PayrollDetalleJson, TipoLiquidacion } from '@/lib/payroll/engine';
import { generarLoteRecibosPdf, type PdfReceiptInput } from '@/lib/payroll/pdf-generator';

export async function GET(req: Request) {
  const { userId } = await auth.protect();
  const { searchParams } = new URL(req.url);
  const empresaId = searchParams.get('empresaId');
  const periodo = searchParams.get('periodo');
  const tipoLiquidacion = searchParams.get('tipoLiquidacion') as TipoLiquidacion | null;

  if (!empresaId || !periodo) {
    return NextResponse.json(
      { error: 'Se requieren empresaId y periodo' },
      { status: 400 }
    );
  }

  const liquidaciones = await db.liquidacion.findMany({
    where: {
      userId,
      empresaId,
      periodo,
      ...(tipoLiquidacion ? { tipoLiquidacion } : {})
    },
    include: { empresa: true, empleado: true },
    orderBy: [{ empleado: { legajo: 'asc' } }, { empleado: { apellido: 'asc' } }]
  });

  if (liquidaciones.length === 0) {
    return NextResponse.json(
      { error: 'No hay liquidaciones emitidas para ese lote' },
      { status: 404 }
    );
  }

  const inputs: PdfReceiptInput[] = liquidaciones.map((liq) => ({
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
  }));

  const pdfBuffer = generarLoteRecibosPdf(inputs);
  const safeRazon = liquidaciones[0].empresa.razonSocial.replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = tipoLiquidacion ? `_${tipoLiquidacion}` : '';
  const filename = `recibos_${safeRazon}_${periodo}${suffix}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
}
