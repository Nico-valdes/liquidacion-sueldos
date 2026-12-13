import PageContainer from '@/components/layout/page-container';
import { ensureParametrosGlobales } from '@/features/parametros/actions';
import { ParametrosEditor } from '@/features/parametros/components/parametros-editor';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Parámetros | Liquidación de Sueldos'
};

export default async function ParametrosPage() {
  await auth.protect();
  const parametros = await ensureParametrosGlobales();

  return (
    <PageContainer
      pageTitle='Parámetros'
      pageDescription='Constantes globales de ley, topes SIPA, montos fijos y acuerdos paritarios.'
    >
      <ParametrosEditor initialData={parametros} />
    </PageContainer>
  );
}
