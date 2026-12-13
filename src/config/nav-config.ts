import { NavGroup } from '@/types';

/**
 * Configuración de navegación principal del Sistema de Liquidación de Sueldos.
 * El menú lateral contiene exclusivamente las 4 secciones del dominio.
 */
export const navGroups: NavGroup[] = [
  {
    label: 'Estudio Contable',
    items: [
      {
        title: 'Resumen',
        url: '/dashboard',
        icon: 'dashboard',
        isActive: false,
        shortcut: ['r', 'r'],
        items: []
      },
      {
        title: 'Empresas',
        url: '/dashboard/empresas',
        icon: 'workspace',
        isActive: false,
        shortcut: ['e', 'e'],
        items: []
      },
      {
        title: 'Liquidaciones',
        url: '/dashboard/liquidaciones',
        icon: 'post',
        isActive: false,
        shortcut: ['l', 'l'],
        items: []
      },
      {
        title: 'Parámetros',
        url: '/dashboard/parametros',
        icon: 'settings',
        isActive: false,
        shortcut: ['p', 'p'],
        items: []
      }
    ]
  }
];
