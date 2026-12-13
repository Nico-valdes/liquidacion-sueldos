'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { formatARS } from '@/lib/format';
import type { ResumenEmpresaRow, ResumenPeriodoDTO } from '../actions';

type FiltroEstado = 'TODAS' | 'PENDIENTES' | 'LIQUIDADAS';

export function ResumenView({ data }: { data: ResumenPeriodoDTO }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroEstado>('TODAS');
  const [busqueda, setBusqueda] = useState('');

  const handlePeriodoChange = (newPeriodo: string) => {
    if (/^\d{4}-\d{2}$/.test(newPeriodo)) {
      router.push(`/dashboard?periodo=${newPeriodo}`);
    }
  };

  const rowsFiltradas = data.rows.filter((row) => {
    const matchText =
      row.razonSocial.toLowerCase().includes(busqueda.toLowerCase()) ||
      row.cuit.includes(busqueda);
    if (!matchText) return false;
    if (filtro === 'PENDIENTES') return row.estado !== 'Liquidada';
    if (filtro === 'LIQUIDADAS') return row.estado === 'Liquidada';
    return true;
  });

  return (
    <div className='flex flex-col gap-6'>
      <div className='bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3'>
        <div className='flex flex-wrap items-center gap-3'>
          <div className='flex items-center gap-2'>
            <span className='text-sm font-medium'>Período:</span>
            <Input
              type='month'
              value={data.periodo}
              onChange={(e) => handlePeriodoChange(e.target.value)}
              className='h-9 w-44 font-mono'
            />
          </div>
          <div className='flex items-center gap-1'>
            <Button
              size='sm'
              variant={filtro === 'TODAS' ? 'default' : 'outline'}
              onClick={() => setFiltro('TODAS')}
            >
              Todas ({data.rows.length})
            </Button>
            <Button
              size='sm'
              variant={filtro === 'PENDIENTES' ? 'default' : 'outline'}
              onClick={() => setFiltro('PENDIENTES')}
            >
              Pendientes ({data.empresasPendientes})
            </Button>
            <Button
              size='sm'
              variant={filtro === 'LIQUIDADAS' ? 'default' : 'outline'}
              onClick={() => setFiltro('LIQUIDADAS')}
            >
              Liquidadas ({data.empresasLiquidadas})
            </Button>
          </div>
        </div>
        <Input
          placeholder='Filtrar empresa o CUIT...'
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className='h-9 max-w-xs'
        />
      </div>

      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <KpiCard
          label='Empresas Activas'
          value={String(data.empresasActivas)}
          sub='Clientes habilitados'
        />
        <KpiCard
          label='Empleados Activos'
          value={String(data.empleadosActivos)}
          sub='Legajos en nómina'
        />
        <KpiCard
          label={`Liquidadas (${data.periodo})`}
          value={`${data.empresasLiquidadas} / ${data.empresasActivas}`}
          sub={`${data.empresasPendientes} pendientes`}
        />
        <KpiCard
          label={`Costo Empleador (${data.periodo})`}
          value={formatARS(data.costoTotalPeriodo)}
          sub={`Neto: ${formatARS(data.totalNetoPeriodo)}`}
        />
      </div>

      <Card>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 pb-3'>
          <div>
            <CardTitle className='font-serif text-2xl font-normal tracking-tight'>
              Estado Mensual por Empresa — Período {data.periodo}
            </CardTitle>
            <CardDescription className='mt-1'>
              Acceso directo a liquidar o descargar el lote de recibos en Excel (.zip).
            </CardDescription>
          </div>
          <Button
            variant='outline'
            size='sm'
            nativeButton={false}
            render={<Link href='/dashboard/empresas' aria-label='Administrar Empresas' />}
          >
            Administrar Empresas
          </Button>
        </CardHeader>
        <CardContent>
          <div className='rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empresa</TableHead>
                  <TableHead>CUIT</TableHead>
                  <TableHead className='text-right'>Empleados</TableHead>
                  <TableHead className='text-right'>Emitidas</TableHead>
                  <TableHead className='text-right'>Total Neto</TableHead>
                  <TableHead className='text-right'>Costo Empleador</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowsFiltradas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='text-muted-foreground h-24 text-center'>
                      No hay empresas que coincidan con el filtro seleccionado.
                    </TableCell>
                  </TableRow>
                ) : (
                  rowsFiltradas.map((row) => (
                    <TableRow key={row.empresaId}>
                      <TableCell className='font-medium'>
                        <Link
                          href={`/dashboard/empresas/${row.empresaId}`}
                          className='hover:underline'
                        >
                          {row.razonSocial}
                        </Link>
                      </TableCell>
                      <TableCell className='font-mono text-xs'>{row.cuit}</TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {row.empleadosActivos}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {row.liquidacionesEmitidas}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(row.totalNeto)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(row.costoTotalEmpleador)}
                      </TableCell>
                      <TableCell>
                        <EstadoBadge estado={row.estado} />
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-1.5'>
                          <Button
                            size='sm'
                            variant={row.estado === 'Liquidada' ? 'outline' : 'default'}
                            nativeButton={false}
                            render={
                              <Link
                                aria-label={
                                  row.estado === 'Liquidada'
                                    ? `Revisar ${row.razonSocial}`
                                    : `Liquidar ${row.razonSocial}`
                                }
                                href={`/dashboard/liquidaciones?empresaId=${row.empresaId}&periodo=${data.periodo}`}
                              />
                            }
                          >
                            {row.estado === 'Liquidada' ? 'Revisar' : 'Liquidar'}
                          </Button>
                          {row.liquidacionesEmitidas > 0 && (
                            <Button
                              variant='outline'
                              size='sm'
                              nativeButton={false}
                              render={
                                <a
                                  aria-label={`Descargar Excel de ${row.razonSocial}`}
                                  href={`/api/liquidaciones/lote?empresaId=${encodeURIComponent(
                                    row.empresaId
                                  )}&periodo=${encodeURIComponent(data.periodo)}`}
                                />
                              }
                            >
                              Excel (.zip)
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EstadoBadge({ estado }: { estado: ResumenEmpresaRow['estado'] }) {
  if (estado === 'Liquidada') {
    return (
      <Badge
        variant='outline'
        className='border-chart-2/30 bg-chart-2/12 text-chart-2 gap-1.5 font-medium'
      >
        <span className='bg-chart-2 size-1.5 rounded-full' />
        Liquidada
      </Badge>
    );
  }
  if (estado === 'Parcial') {
    return (
      <Badge variant='outline' className='gap-1.5 font-medium'>
        <span className='bg-chart-3 size-1.5 rounded-full' />
        Parcial
      </Badge>
    );
  }
  return (
    <Badge variant='secondary' className='text-muted-foreground gap-1.5 font-normal'>
      <span className='bg-muted-foreground/50 size-1.5 rounded-full' />
      Pendiente
    </Badge>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card className='shadow-none'>
      <CardHeader className='pb-2'>
        <CardDescription className='text-xs font-medium'>{label}</CardDescription>
        <CardTitle className='font-serif text-3xl font-normal tracking-tight tabular-nums'>
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className='text-muted-foreground text-xs'>{sub}</CardContent>
    </Card>
  );
}
