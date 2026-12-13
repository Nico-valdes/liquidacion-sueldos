'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogo } from '@/components/brand-logo';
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
    <header className='bg-card/95 sticky top-0 z-30 border-b shadow-2xs backdrop-blur-md'>
      <div className='mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-6'>
        <Link
          href='/dashboard'
          aria-label='Ir al resumen de SueldosAR'
          className='shrink-0 justify-self-start'
        >
          <BrandLogo size='sm' subtitle='Estudio Contable' hideTextOnMobile />
        </Link>

        <nav
          aria-label='Navegación principal'
          className='flex items-center justify-center gap-1 overflow-x-auto'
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
                  'flex shrink-0 items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className='size-4' />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>

        <div className='flex shrink-0 items-center gap-2 justify-self-end'>
          <ThemeModeToggle />
          <UserNav />
        </div>
      </div>
    </header>
  );
}
