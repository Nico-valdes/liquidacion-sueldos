'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from '@/components/icons';
import { navGroups } from '@/config/nav-config';
import { cn } from '@/lib/utils';
import { UserNav } from './user-nav';

export function AppSidebar() {
  const pathname = usePathname();
  const navItems = navGroups.flatMap((g) => g.items);

  const activeUrl = navItems
    .map((i) => i.url)
    .reduce<string | undefined>((best, url) => {
      const matches = pathname === url || (url !== '/' && pathname.startsWith(`${url}/`));
      return matches && url.length > (best?.length ?? 0) ? url : best;
    }, undefined);

  return (
    <aside className='bg-sidebar border-sidebar-border hidden w-60 shrink-0 flex-col justify-between border-r md:sticky md:top-0 md:flex md:h-dvh'>
      <div className='flex flex-col gap-6 p-4'>
        <Link href='/dashboard' className='flex items-center gap-2.5 px-1 pt-1'>
          <div className='bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full font-serif text-base italic'>
            s
          </div>
          <div className='leading-none'>
            <div className='font-serif text-lg font-medium tracking-tight'>sueldos</div>
            <div className='text-muted-foreground mt-0.5 font-mono text-[9px] tracking-[0.14em] uppercase'>
              Liquidación de Haberes
            </div>
          </div>
        </Link>

        <nav aria-label='Navegación principal' className='flex flex-col gap-1'>
          {navItems.map((item) => {
            const Icon = item.icon ? Icons[item.icon] : Icons.logo;
            const active = item.url === activeUrl;
            return (
              <Link
                key={item.url}
                href={item.url}
                prefetch={true}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-foreground/75 hover:bg-sidebar-accent hover:text-foreground'
                )}
              >
                <Icon className='size-4 shrink-0' />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className='border-t p-4'>
        <div className='flex items-center justify-between gap-2 px-1'>
          <span className='text-muted-foreground text-xs'>Cuenta</span>
          <UserNav />
        </div>
      </div>
    </aside>
  );
}
