import { cn } from '@/lib/utils';

interface BrandLogoProps {
  subtitle?: string;
  inverted?: boolean;
  size?: 'sm' | 'md';
  hideTextOnMobile?: boolean;
  className?: string;
}

export function BrandLogo({
  subtitle = 'Gestión de Haberes · Argentina',
  inverted = false,
  size = 'md',
  hideTextOnMobile = false,
  className
}: BrandLogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-lg transition-transform',
          size === 'sm' ? 'size-8' : 'size-9',
          inverted
            ? 'bg-primary-foreground text-primary shadow-sm'
            : 'bg-primary text-primary-foreground ring-primary/20 shadow-sm ring-1'
        )}
      >
        <svg
          viewBox='0 0 24 24'
          fill='none'
          aria-hidden='true'
          className={size === 'sm' ? 'size-4' : 'size-5'}
        >
          <path
            d='M5 5.5C5 4.67157 5.67157 4 6.5 4H17.5C18.3284 4 19 4.67157 19 5.5V8.5H5V5.5Z'
            fill='currentColor'
            fillOpacity='0.28'
          />
          <rect
            x='4.75'
            y='4.25'
            width='14.5'
            height='15.5'
            rx='2.25'
            stroke='currentColor'
            strokeWidth='1.75'
          />
          <path
            d='M8 11.5H16M8 15H13'
            stroke='currentColor'
            strokeWidth='1.75'
            strokeLinecap='round'
          />
          <circle cx='16' cy='15' r='1.25' fill='currentColor' />
        </svg>
      </div>
      <div className={cn('leading-tight', hideTextOnMobile && 'hidden sm:block')}>
        <div className='flex items-baseline gap-0.5 text-sm font-bold tracking-tight'>
          <span>Sueldos</span>
          <span className={inverted ? 'text-primary-foreground/80' : 'text-primary'}>AR</span>
        </div>
        {subtitle ? (
          <div
            className={cn(
              'text-[11px] font-normal',
              inverted ? 'text-primary-foreground/75' : 'text-muted-foreground'
            )}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
}
