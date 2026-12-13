'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

type BreadcrumbItem = {
  title: string;
  link: string;
};

const routeMapping: Record<string, BreadcrumbItem[]> = {
  '/dashboard': [{ title: 'Resumen', link: '/dashboard' }],
  '/dashboard/empresas': [
    { title: 'Resumen', link: '/dashboard' },
    { title: 'Empresas', link: '/dashboard/empresas' }
  ],
  '/dashboard/liquidaciones': [
    { title: 'Resumen', link: '/dashboard' },
    { title: 'Liquidaciones', link: '/dashboard/liquidaciones' }
  ],
  '/dashboard/parametros': [
    { title: 'Resumen', link: '/dashboard' },
    { title: 'Parámetros', link: '/dashboard/parametros' }
  ]
};

const segmentLabels: Record<string, string> = {
  dashboard: 'Resumen',
  empresas: 'Empresas',
  liquidaciones: 'Liquidaciones',
  parametros: 'Parámetros'
};

export function useBreadcrumbs() {
  const pathname = usePathname();

  const breadcrumbs = useMemo(() => {
    if (routeMapping[pathname]) {
      return routeMapping[pathname];
    }

    const segments = pathname.split('/').filter(Boolean);
    return segments.map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join('/')}`;
      const label =
        segmentLabels[segment] ?? segment.charAt(0).toUpperCase() + segment.slice(1);
      return {
        title: label,
        link: path
      };
    });
  }, [pathname]);

  return breadcrumbs;
}
