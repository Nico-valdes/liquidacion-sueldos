import PageContainer from '@/components/layout/page-container';
import { getResumenPeriodo } from '@/features/resumen/actions';
import { ResumenView } from '@/features/resumen/components/resumen-view';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Resumen | Liquidación de Sueldos'
};

export default async function ResumenPage({
  searchParams
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  await auth.protect();
  const { periodo } = await searchParams;
  const resumen = await getResumenPeriodo(periodo);

  return (
    <PageContainer
      pageTitle='Resumen'
      pageDescription='Estado general del período seleccionado: empresas activas, empleados y liquidaciones.'
    >
      <ResumenView data={resumen} />
    </PageContainer>
  );
}
