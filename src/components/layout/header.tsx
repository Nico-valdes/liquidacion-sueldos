'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from '@/components/icons';
import { navGroups } from '@/config/nav-config';
import { cn } from '@/lib/utils';
import { ThemeModeToggle } from '../themes/theme-mode-toggle';
import { UserNav } from './user-nav';

export default function Header() {
  const pathname = usePathname();
  const navItems = navGroups.flatMap((g) => g.items);

  const activeUrl = navItems
    .map((i) => i.url)
    .reduce<string | undefined>((best, url) => {
      const matches = pathname === url || (url !== '/' && pathname.startsWith(`${url}/`));
      return matches && url.length > (best?.length ?? 0) ? url : best;
    }, undefined);

  return (
    <header className='bg-sidebar sticky top-0 z-30 border-b'>
      <div className='flex h-14 items-center justify-between gap-3 px-4'>
        <Link
          href='/dashboard'
          aria-label='Ir al resumen'
          className='flex shrink-0 items-center gap-2'
        >
          <div className='bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full font-serif text-sm italic'>
            s
          </div>
          <span className='font-serif text-base font-medium tracking-tight'>sueldos</span>
        </Link>

        <div className='flex shrink-0 items-center gap-2'>
          <ThemeModeToggle />
          <UserNav />
        </div>
      </div>

      <nav
        aria-label='Navegación móvil'
        className='bg-background/60 grid grid-cols-4 gap-1 border-t px-2 py-1.5'
      >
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
                'flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground shadow-2xs'
                  : 'text-foreground/75 hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon className='size-4 shrink-0' />
              <span className='truncate'>{item.title}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
