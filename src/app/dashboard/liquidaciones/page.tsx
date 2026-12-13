import PageContainer from '@/components/layout/page-container';
import { getEmpresas } from '@/features/empresas/actions';
import {
  getEmpleadosParaLiquidar,
  getLiquidacionesHistorial,
  getResumenF931
} from '@/features/liquidaciones/actions';
import { LiquidacionesView } from '@/features/liquidaciones/components/liquidaciones-view';
import { ensureParametrosGlobales } from '@/features/parametros/actions';
import { getCurrentPeriodo } from '@/lib/format';
import { buildParametrosMap } from '@/lib/payroll/engine';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Liquidaciones | Liquidación de Sueldos'
};

export default async function LiquidacionesPage({
  searchParams
}: {
  searchParams: Promise<{ empresaId?: string; periodo?: string }>;
}) {
  await auth.protect();
  const params = await searchParams;
  const [empresas, historial, parametrosRows] = await Promise.all([
    getEmpresas(),
    getLiquidacionesHistorial(),
    ensureParametrosGlobales()
  ]);

  const defaultEmpresaId = params.empresaId || empresas[0]?.id || '';
  const defaultPeriodo = params.periodo || getCurrentPeriodo();

  const [initialNomina, initialF931] = defaultEmpresaId
    ? await Promise.all([
        getEmpleadosParaLiquidar(defaultEmpresaId, defaultPeriodo, 'MENSUAL'),
        getResumenF931(defaultEmpresaId, defaultPeriodo)
      ])
    : [{ ok: true, rows: [], conceptosEmpresa: [] }, null];

  const parametros = buildParametrosMap(parametrosRows);

  return (
    <PageContainer
      pageTitle='Liquidaciones'
      pageDescription='Liquidación individual personalizada (Mensual, Quincenas, SAC, Vacaciones, Final), Resumen F.931 y exportación PDF / Excel.'
    >
      <LiquidacionesView
        empresas={empresas}
        initialHistorial={historial}
        parametros={parametros}
        initialEmpresaId={defaultEmpresaId}
        initialPeriodo={defaultPeriodo}
        initialEmpleados={initialNomina.rows}
        initialConceptosEmpresa={initialNomina.conceptosEmpresa}
        initialF931={initialF931}
      />
    </PageContainer>
  );
}
