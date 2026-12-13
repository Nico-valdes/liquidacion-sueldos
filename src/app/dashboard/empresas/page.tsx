import PageContainer from '@/components/layout/page-container';
import { getEmpresas } from '@/features/empresas/actions';
import { EmpresasList } from '@/features/empresas/components/empresas-list';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Empresas | Liquidación de Sueldos'
};

export default async function EmpresasPage() {
  await auth.protect();
  const empresas = await getEmpresas();

  return (
    <PageContainer
      pageTitle='Empresas'
      pageDescription='Administración de empresas clientes, reglas de convenio y nómina de empleados.'
    >
      <EmpresasList empresas={empresas} />
    </PageContainer>
  );
}
