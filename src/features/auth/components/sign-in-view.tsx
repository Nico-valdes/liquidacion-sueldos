import { SignIn as ClerkSignInForm } from '@clerk/nextjs';
import { IconBuildingStore, IconFileTypePdf, IconShieldCheck } from '@tabler/icons-react';
import { BrandLogo } from '@/components/brand-logo';

export default function SignInViewPage() {
  return (
    <div className='bg-background relative grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]'>
      {/* Panel izquierdo: Identidad arquitectónica SueldosAR */}
      <div className='bg-primary text-primary-foreground relative hidden flex-col justify-between overflow-hidden p-10 lg:flex'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklch,var(--primary-foreground)_10%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklch,var(--primary-foreground)_10%,transparent)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_85%_80%_at_30%_20%,#000_50%,transparent_100%)] bg-[size:44px_44px]'
        />

        <div className='relative z-10'>
          <BrandLogo inverted />
        </div>

        <div className='relative z-10 max-w-md space-y-6'>
          <div>
            <div className='text-primary-foreground/75 font-mono text-xs tracking-wider uppercase'>
              Estudio Contable · Acceso Seguro
            </div>
            <h1 className='mt-2 text-3xl font-bold tracking-tight sm:text-4xl'>
              Liquidación de haberes con precisión profesional
            </h1>
            <p className='text-primary-foreground/85 mt-3 text-base leading-relaxed'>
              Centralizá tus empresas clientes, legajos, novedades mensuales y reportes F.931 en un
              entorno privado y auditado.
            </p>
          </div>

          <div className='space-y-3'>
            <div className='border-primary-foreground/15 bg-primary-foreground/8 flex items-start gap-3 rounded-xl border p-3.5 backdrop-blur-xs'>
              <IconBuildingStore className='mt-0.5 size-5 shrink-0' />
              <div>
                <div className='text-sm font-semibold'>Multi-empresa aislado</div>
                <div className='text-primary-foreground/80 text-xs'>
                  Comercio, U.O.M., Transporte y reglas propias por cliente.
                </div>
              </div>
            </div>
            <div className='border-primary-foreground/15 bg-primary-foreground/8 flex items-start gap-3 rounded-xl border p-3.5 backdrop-blur-xs'>
              <IconFileTypePdf className='mt-0.5 size-5 shrink-0' />
              <div>
                <div className='text-sm font-semibold'>Recibos Art. 140 LCT y F.931</div>
                <div className='text-primary-foreground/80 text-xs'>
                  PDF Original/Duplicado, Excel empleador y consolidado ARCA.
                </div>
              </div>
            </div>
            <div className='border-primary-foreground/15 bg-primary-foreground/8 flex items-start gap-3 rounded-xl border p-3.5 backdrop-blur-xs'>
              <IconShieldCheck className='mt-0.5 size-5 shrink-0' />
              <div>
                <div className='text-sm font-semibold'>Topes SIPA y parámetros al día</div>
                <div className='text-primary-foreground/80 text-xs'>
                  Mensual, Quincenas, SAC, Vacaciones y Liquidación Final.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className='text-primary-foreground/70 relative z-10 text-xs'>
          Ley 20.744 · República Argentina
        </div>
      </div>

      {/* Panel derecho: Formulario de acceso */}
      <div className='relative flex flex-col items-center justify-center p-6 md:p-10'>
        <div className='mb-6 flex w-full max-w-md items-center justify-center lg:hidden'>
          <BrandLogo size='sm' />
        </div>

        <ClerkSignInForm
          appearance={{
            elements: {
              card: 'shadow-lg border border-border rounded-xl bg-card',
              headerTitle: 'text-foreground font-bold tracking-tight',
              headerSubtitle: 'text-muted-foreground',
              formButtonPrimary:
                'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs font-medium',
              footerActionLink: 'text-primary hover:text-primary/80 font-medium',
              formFieldInput: 'border-input bg-background text-foreground rounded-md'
            }
          }}
        />
      </div>
    </div>
  );
}
