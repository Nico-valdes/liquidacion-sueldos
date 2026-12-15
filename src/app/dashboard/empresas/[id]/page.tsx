import PageContainer from '@/components/layout/page-container';
import { getEmpresaDetalle } from '@/features/empresas/actions';
import { EmpresaDetail } from '@/features/empresas/components/empresa-detail';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Detalle de Empresa | Liquidación de Sueldos'
};

export default async function EmpresaDetallePage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  await auth.protect();
  const { id } = await params;
  const { empresa, empleados, conceptos, descuentosGlobales } = await getEmpresaDetalle(id);

  if (!empresa) {
    notFound();
  }

  return (
    <PageContainer
      pageTitle={empresa.razonSocial}
      pageDescription='Gestión de legajos de empleados, conceptos propios y reglas de convenio.'
    >
      <EmpresaDetail
        empresa={empresa}
        empleados={empleados}
        conceptos={conceptos}
        descuentosGlobales={descuentosGlobales}
      />
    </PageContainer>
  );
}
