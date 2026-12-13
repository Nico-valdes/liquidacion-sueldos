'use client';

import { useMemo } from 'react';
import type { NavItem, NavGroup } from '@/types';

/**
 * Filtra los ítems de navegación según restricciones opcionales.
 */
export function useFilteredNavItems(items: NavItem[]) {
  return useMemo(() => {
    return items.map((item) => ({
      ...item,
      items: item.items ? [...item.items] : []
    }));
  }, [items]);
}

/**
 * Filtra los grupos de navegación.
 */
export function useFilteredNavGroups(groups: NavGroup[]) {
  return useMemo(() => {
    return groups.map((group) => ({
      ...group,
      items: group.items.map((item) => ({
        ...item,
        items: item.items ? [...item.items] : []
      }))
    }));
  }, [groups]);
}
