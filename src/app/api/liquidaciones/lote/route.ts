import { auth } from '@clerk/nextjs/server';
import JSZip from 'jszip';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import type { PayrollDetalleJson } from '@/lib/payroll/engine';
import { generarReciboExcel } from '@/lib/payroll/excel-generator';

export async function GET(req: Request) {
  const { userId } = await auth.protect();
  const { searchParams } = new URL(req.url);
  const empresaId = searchParams.get('empresaId');
  const periodo = searchParams.get('periodo');

  if (!empresaId || !periodo) {
    return NextResponse.json(
      { error: 'Se requieren empresaId y periodo' },
      { status: 400 }
    );
  }

  const liquidaciones = await db.liquidacion.findMany({
    where: { userId, empresaId, periodo },
    include: { empresa: true, empleado: true },
    orderBy: { empleado: { apellido: 'asc' } }
  });

  if (liquidaciones.length === 0) {
    return NextResponse.json(
      { error: 'No hay liquidaciones emitidas para ese lote' },
      { status: 404 }
    );
  }

  const zip = new JSZip();

  for (const liq of liquidaciones) {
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
    zip.file(
      `recibo_${liq.periodo}_${liq.tipoLiquidacion}_${liq.empleado.legajo}_${safeApellido}.xlsx`,
      buffer
    );
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const safeRazon = liquidaciones[0].empresa.razonSocial.replace(/[^a-zA-Z0-9_-]/g, '_');
  const zipFilename = `liquidaciones_${safeRazon}_${periodo}.zip`;

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${zipFilename}"`
    }
  });
}
