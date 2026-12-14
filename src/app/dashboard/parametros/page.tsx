import PageContainer from '@/components/layout/page-container';
import {
  ensureParametrosGlobales,
  getConceptosGlobales
} from '@/features/parametros/actions';
import { ConceptosGlobalesCard } from '@/features/parametros/components/conceptos-globales-card';
import { ParametrosEditor } from '@/features/parametros/components/parametros-editor';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Parámetros | Liquidación de Sueldos'
};

export default async function ParametrosPage() {
  await auth.protect();
  const [parametros, conceptosGlobales] = await Promise.all([
    ensureParametrosGlobales(),
    getConceptosGlobales()
  ]);

  return (
    <PageContainer
      pageTitle='Parámetros'
      pageDescription='Constantes globales de ley, topes SIPA, montos fijos y conceptos generales.'
    >
      <div className='flex flex-col gap-6'>
        <ParametrosEditor initialData={parametros} />
        <ConceptosGlobalesCard initialConceptos={conceptosGlobales} />
      </div>
    </PageContainer>
  );
}
