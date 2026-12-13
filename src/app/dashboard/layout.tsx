import KBar from '@/components/kbar';
import { AppSidebar } from '@/components/layout/app-sidebar';
import Header from '@/components/layout/header';
import { ThemeModeToggle } from '@/components/themes/theme-mode-toggle';
import { auth } from '@clerk/nextjs/server';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Liquidación de Sueldos',
  description: 'Sistema Interno de Liquidación de Sueldos (Argentina)',
  robots: {
    index: false,
    follow: false
  }
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await auth.protect();

  return (
    <KBar>
      <div className='bg-background flex min-h-dvh'>
        <a
          href='#main-content'
          className='bg-background ring-ring sr-only rounded-md px-3 py-2 text-sm font-medium shadow focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:ring-2'
        >
          Ir al contenido
        </a>

        <AppSidebar />

        <div className='flex min-w-0 flex-1 flex-col'>
          <div className='md:hidden'>
            <Header />
          </div>

          <div className='border-border/80 hidden h-12 items-center justify-end border-b px-6 md:flex'>
            <ThemeModeToggle />
          </div>

          <main
            id='main-content'
            tabIndex={-1}
            className='mx-auto flex w-full max-w-6xl flex-1 flex-col outline-none'
          >
            {children}
          </main>
        </div>
      </div>
    </KBar>
  );
}
