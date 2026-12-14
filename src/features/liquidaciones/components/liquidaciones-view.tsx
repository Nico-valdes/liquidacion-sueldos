'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { EmpresaDTO } from '@/features/empresas/actions';
import { formatARS, formatDateAR, formatPercent, getCurrentPeriodo } from '@/lib/format';
import type {
  ConceptoEmpresaRule,
  ParametrosMap,
  TipoLiquidacion
} from '@/lib/payroll/engine';
import { cn } from '@/lib/utils';
import {
  deleteLiquidacion,
  getEmpleadosParaLiquidar,
  getResumenF931,
  type EmpleadoLiquidacionItem,
  type LiquidacionHistorialDTO,
  type ResumenF931DTO
} from '../actions';
import { LiquidacionIndividualDialog } from './liquidacion-individual-dialog';

const TIPO_LIQ_LABELS: Record<TipoLiquidacion, string> = {
  MENSUAL: 'Mensual',
  QUINCENA_1: '1ra Quincena',
  QUINCENA_2: '2da Quincena',
  SAC: 'SAC (Aguinaldo)',
  VACACIONES: 'Vacaciones',
  FINAL: 'Liquidación Final'
};

export function LiquidacionesView({
  empresas,
  initialHistorial,
  parametros,
  initialEmpresaId,
  initialPeriodo,
  initialEmpleados = [],
  initialConceptosEmpresa = [],
  initialF931 = null
}: {
  empresas: EmpresaDTO[];
  initialHistorial: LiquidacionHistorialDTO[];
  parametros: ParametrosMap;
  initialEmpresaId?: string;
  initialPeriodo?: string;
  initialEmpleados?: EmpleadoLiquidacionItem[];
  initialConceptosEmpresa?: ConceptoEmpresaRule[];
  initialF931?: ResumenF931DTO | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [empresaId, setEmpresaId] = useState(initialEmpresaId || empresas[0]?.id || '');
  const [empresaSearch, setEmpresaSearch] = useState('');
  const [periodo, setPeriodo] = useState(initialPeriodo || getCurrentPeriodo());
  const [tipoLiquidacion, setTipoLiquidacion] = useState<TipoLiquidacion>('MENSUAL');
  const [fechaPago, setFechaPago] = useState(() => new Date().toISOString().slice(0, 10));
  const [fechaPagoAportes, setFechaPagoAportes] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const [empleadosRows, setEmpleadosRows] = useState<EmpleadoLiquidacionItem[]>(
    initialEmpleados
  );
  const [conceptosEmpresa, setConceptosEmpresa] = useState<ConceptoEmpresaRule[]>(
    initialConceptosEmpresa
  );
  const [f931Data, setF931Data] = useState<ResumenF931DTO | null>(initialF931);
  const [editingEmpleado, setEditingEmpleado] = useState<EmpleadoLiquidacionItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState<LiquidacionHistorialDTO | null>(null);

  const selectedEmpresa = useMemo(
    () => empresas.find((e) => e.id === empresaId) ?? null,
    [empresas, empresaId]
  );

  const empresasFiltradas = useMemo(() => {
    const q = empresaSearch.trim().toLowerCase();
    if (!q) return empresas;
    return empresas.filter(
      (e) => e.razonSocial.toLowerCase().includes(q) || e.cuit.includes(q)
    );
  }, [empresas, empresaSearch]);

  const loadEmpleados = (
    targetEmpresaId: string,
    targetPeriodo: string,
    targetTipo: TipoLiquidacion
  ) => {
    if (!targetEmpresaId || !/^\d{4}-\d{2}$/.test(targetPeriodo)) {
      setEmpleadosRows([]);
      setF931Data(null);
      return;
    }
    startTransition(async () => {
      const [res, f931] = await Promise.all([
        getEmpleadosParaLiquidar(targetEmpresaId, targetPeriodo, targetTipo),
        getResumenF931(targetEmpresaId, targetPeriodo)
      ]);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudo cargar la nómina');
        setEmpleadosRows([]);
        return;
      }
      setEmpleadosRows(res.rows);
      setConceptosEmpresa(res.conceptosEmpresa);
      setF931Data(f931);
    });
  };

  useEffect(() => {
    if (empresaId && /^\d{4}-\d{2}$/.test(periodo)) {
      loadEmpleados(empresaId, periodo, tipoLiquidacion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, periodo, tipoLiquidacion]);

  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteLiquidacion(id);
      toast.success('Liquidación eliminada');
      loadEmpleados(empresaId, periodo, tipoLiquidacion);
    });
  };

  const historialFiltrado = initialHistorial.filter(
    (h) => (!empresaId || h.empresaId === empresaId) && (!periodo || h.periodo === periodo)
  );

  return (
    <div className='flex flex-col gap-6'>
      {/* Selector prominente de Empresa */}
      <Card>
        <CardHeader className='pb-3'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <CardTitle className='text-base'>1. Elegí la Empresa a Liquidar</CardTitle>
              <CardDescription>
                {selectedEmpresa
                  ? `${selectedEmpresa.razonSocial} · CUIT ${selectedEmpresa.cuit}`
                  : 'Seleccioná una empresa cliente para liquidar a sus empleados'}
              </CardDescription>
            </div>
            <Input
              placeholder='Buscar empresa o CUIT...'
              value={empresaSearch}
              onChange={(e) => setEmpresaSearch(e.target.value)}
              className='h-9 w-full sm:w-64'
            />
          </div>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          {empresas.length <= 12 ? (
            <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>
              {empresasFiltradas.map((emp) => {
                const selected = emp.id === empresaId;
                return (
                  <button
                    key={emp.id}
                    type='button'
                    onClick={() => setEmpresaId(emp.id)}
                    className={cn(
                      'flex flex-col items-start rounded-md border px-3.5 py-2.5 text-left transition-colors',
                      selected
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : 'bg-background hover:bg-muted'
                    )}
                  >
                    <span className='w-full truncate text-sm font-semibold'>
                      {emp.razonSocial}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-xs',
                        selected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                      )}
                    >
                      CUIT {emp.cuit} · {emp._count?.empleados ?? 0} emp.
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <Select value={empresaId} onValueChange={(v) => setEmpresaId(v ?? '')}>
              <SelectTrigger className='h-11 text-base font-medium'>
                <SelectValue placeholder='Seleccionar empresa'>
                  {selectedEmpresa
                    ? `${selectedEmpresa.razonSocial} (${selectedEmpresa.cuit})`
                    : 'Seleccionar empresa'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {empresasFiltradas.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.razonSocial} ({e.cuit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className='grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4'>
            <div className='flex flex-col gap-1.5'>
              <Label>Tipo de Liquidación</Label>
              <Select
                value={tipoLiquidacion}
                onValueChange={(v) =>
                  setTipoLiquidacion((v as TipoLiquidacion) ?? 'MENSUAL')
                }
              >
                <SelectTrigger>
                  <SelectValue>{TIPO_LIQ_LABELS[tipoLiquidacion]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='MENSUAL'>Mensual</SelectItem>
                  <SelectItem value='QUINCENA_1'>1ra Quincena</SelectItem>
                  <SelectItem value='QUINCENA_2'>2da Quincena</SelectItem>
                  <SelectItem value='SAC'>SAC (Aguinaldo)</SelectItem>
                  <SelectItem value='VACACIONES'>Vacaciones</SelectItem>
                  <SelectItem value='FINAL'>Liquidación Final</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label>Período (YYYY-MM)</Label>
              <Input
                type='month'
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label>Fecha de Pago</Label>
              <Input
                type='date'
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label>Fecha Pago Aportes</Label>
              <Input
                type='date'
                value={fechaPagoAportes}
                onChange={(e) => setFechaPagoAportes(e.target.value)}
              />
            </div>
          </div>

          {selectedEmpresa && (
            <div className='bg-muted/40 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs'>
              <span className='font-semibold'>Reglas activas:</span>
              <Badge variant='outline'>{selectedEmpresa.convenioNombre}</Badge>
              <Badge variant='outline'>
                Sindicato Afiliado: {formatPercent(selectedEmpresa.porcentajeSindicato)}
              </Badge>
              <Badge variant='outline'>
                No Afiliado: {formatPercent(selectedEmpresa.porcentajeSindicatoNoAfiliado)}
              </Badge>
              <Badge variant='outline'>
                ART: {formatPercent(selectedEmpresa.alicuotaArt)}
              </Badge>
              <Badge variant='outline'>
                Acuerdos NR: {selectedEmpresa.aplicaAcuerdosNoRemunerativos ? 'Sí' : 'No'}
              </Badge>
              <Badge variant='secondary'>
                Conceptos propios activos: {conceptosEmpresa.length}
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue='nomina'>
        <TabsList className='w-full justify-start overflow-x-auto sm:w-fit'>
          <TabsTrigger value='nomina'>
            Liquidación por Empleado ({empleadosRows.length})
          </TabsTrigger>
          <TabsTrigger value='historial'>
            Historial Emitido ({historialFiltrado.length})
          </TabsTrigger>
          <TabsTrigger value='f931'>Resumen F.931 (ARCA)</TabsTrigger>
        </TabsList>

        <TabsContent value='nomina' className='mt-4 flex flex-col gap-4'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <p className='text-muted-foreground text-sm'>
              Liquidando <strong>{TIPO_LIQ_LABELS[tipoLiquidacion]}</strong> de{' '}
              <strong>{periodo}</strong>. Hacé clic en <strong>Liquidar</strong> para cargar las
              novedades de cada empleado y emitir su recibo.
            </p>
            {empresaId &&
              periodo &&
              empleadosRows.some((r) => Boolean(r.liquidacionId)) && (
                <Button
                  variant='outline'
                  size='sm'
                  nativeButton={false}
                  render={
                    <a
                      aria-label='Descargar todos los recibos en PDF'
                      href={`/api/liquidaciones/lote-pdf?empresaId=${encodeURIComponent(
                        empresaId
                      )}&periodo=${encodeURIComponent(
                        periodo
                      )}&tipoLiquidacion=${encodeURIComponent(tipoLiquidacion)}`}
                    />
                  }
                >
                  Descargar todos los PDF
                </Button>
              )}
          </div>

          <div className='bg-card overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Legajo</TableHead>
                  <TableHead>Empleado</TableHead>
                  <TableHead>Sindicato</TableHead>
                  <TableHead className='text-right'>Básico / Hora</TableHead>
                  <TableHead>Estado ({TIPO_LIQ_LABELS[tipoLiquidacion]})</TableHead>
                  <TableHead className='text-right'>Remunerativo</TableHead>
                  <TableHead className='text-right'>No Remun.</TableHead>
                  <TableHead className='text-right'>Neto Emitido</TableHead>
                  <TableHead className='text-right'>Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empleadosRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className='text-muted-foreground h-24 text-center'>
                      No hay empleados activos en la empresa seleccionada.
                    </TableCell>
                  </TableRow>
                ) : (
                  empleadosRows.map((row) => {
                    const emitido = Boolean(row.liquidacionId);
                    return (
                      <TableRow key={row.empleadoId}>
                        <TableCell className='font-mono text-xs'>{row.legajo}</TableCell>
                        <TableCell>
                          <div className='font-medium'>{row.nombreCompleto}</div>
                          <div className='text-muted-foreground text-xs'>{row.categoria}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.afiliadoSindicato ? 'outline' : 'secondary'}>
                            {row.afiliadoSindicato ? 'Afiliado' : 'No afiliado'}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs tabular-nums'>
                          {formatARS(row.sueldoBasico)}
                          <span className='text-muted-foreground ml-1 text-[10px]'>
                            {row.modalidadPago === 'JORNAL_HORA' ? '/h' : '/mes'}
                          </span>
                        </TableCell>
                        <TableCell>
                          {emitido ? (
                            <Badge variant='default'>Emitido</Badge>
                          ) : (
                            <Badge variant='secondary'>Pendiente</Badge>
                          )}
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs tabular-nums'>
                          {emitido ? formatARS(row.totalRemunerativo) : '-'}
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs tabular-nums'>
                          {emitido ? formatARS(row.totalNoRemunerativo) : '-'}
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs font-semibold tabular-nums'>
                          {emitido ? formatARS(row.sueldoNeto) : '-'}
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='flex justify-end gap-1.5'>
                            <Button
                              size='sm'
                              variant={emitido ? 'outline' : 'default'}
                              onClick={() => setEditingEmpleado(row)}
                              disabled={isPending}
                            >
                              {emitido ? 'Editar' : 'Liquidar'}
                            </Button>
                            {row.liquidacionId && (
                              <>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  nativeButton={false}
                                  render={
                                    <a
                                      aria-label={`Descargar PDF de ${row.nombreCompleto}`}
                                      href={`/api/liquidaciones/${row.liquidacionId}/pdf`}
                                    />
                                  }
                                >
                                  PDF
                                </Button>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  nativeButton={false}
                                  render={
                                    <a
                                      aria-label={`Descargar Excel de ${row.nombreCompleto}`}
                                      href={`/api/liquidaciones/${row.liquidacionId}/excel`}
                                    />
                                  }
                                >
                                  Excel
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value='historial' className='mt-4 flex flex-col gap-4'>
          <div className='flex items-center justify-between'>
            <p className='text-muted-foreground text-sm'>
              Recibos emitidos para la empresa y período seleccionados (todos los tipos).
            </p>
            {empresaId && periodo && historialFiltrado.length > 0 && (
              <div className='flex flex-wrap items-center gap-2'>
                <Button
                  variant='outline'
                  nativeButton={false}
                  render={
                    <a
                      aria-label='Descargar todos los recibos en PDF'
                      href={`/api/liquidaciones/lote-pdf?empresaId=${encodeURIComponent(
                        empresaId
                      )}&periodo=${encodeURIComponent(periodo)}`}
                    />
                  }
                >
                  Descargar todos los PDF
                </Button>
                <Button
                  variant='outline'
                  nativeButton={false}
                  render={
                    <a
                      aria-label='Descargar lote en Excel comprimido'
                      href={`/api/liquidaciones/lote?empresaId=${encodeURIComponent(
                        empresaId
                      )}&periodo=${encodeURIComponent(periodo)}`}
                    />
                  }
                >
                  Descargar Excel (.zip)
                </Button>
              </div>
            )}
          </div>

          <div className='bg-card overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Período</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Legajo</TableHead>
                  <TableHead>Empleado</TableHead>
                  <TableHead className='text-right'>Remunerativo</TableHead>
                  <TableHead className='text-right'>No Remun.</TableHead>
                  <TableHead className='text-right'>Sueldo Neto</TableHead>
                  <TableHead className='text-right'>Costo Empleador</TableHead>
                  <TableHead>Fecha Pago</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historialFiltrado.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className='text-muted-foreground h-24 text-center'>
                      No hay liquidaciones emitidas para esta selección.
                    </TableCell>
                  </TableRow>
                ) : (
                  historialFiltrado.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant='outline' className='font-mono'>
                          {item.periodo}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant='secondary'>
                          {TIPO_LIQ_LABELS[item.tipoLiquidacion] ?? item.tipoLiquidacion}
                        </Badge>
                      </TableCell>
                      <TableCell className='font-mono text-xs'>{item.empleadoLegajo}</TableCell>
                      <TableCell>
                        <div className='font-medium'>{item.empleadoNombre}</div>
                        {item.observaciones && (
                          <div className='text-muted-foreground max-w-xs truncate text-xs'>
                            {item.observaciones}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(item.totalRemunerativo)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(item.totalNoRemunerativo)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs font-semibold tabular-nums'>
                        {formatARS(item.sueldoNeto)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(item.costoTotalEmpleador)}
                      </TableCell>
                      <TableCell className='text-xs'>{formatDateAR(item.fechaPago)}</TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-1.5'>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => setPreviewOpen(item)}
                          >
                            Desglose
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            nativeButton={false}
                            render={
                              <a
                                aria-label={`Descargar PDF de ${item.empleadoNombre}`}
                                href={`/api/liquidaciones/${item.id}/pdf`}
                              />
                            }
                          >
                            PDF
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            nativeButton={false}
                            render={
                              <a
                                aria-label={`Descargar Excel de ${item.empleadoNombre}`}
                                href={`/api/liquidaciones/${item.id}/excel`}
                              />
                            }
                          >
                            Excel
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => handleDelete(item.id)}
                            disabled={isPending}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value='f931' className='mt-4'>
          {!f931Data || f931Data.cantidadRecibos === 0 ? (
            <Card>
              <CardContent className='text-muted-foreground py-10 text-center text-sm'>
                No hay liquidaciones emitidas para {selectedEmpresa?.razonSocial ?? 'esta empresa'}{' '}
                en el período {periodo}.
              </CardContent>
            </Card>
          ) : (
            <div className='grid gap-6 md:grid-cols-2'>
              <Card>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-base'>
                    Resumen F.931 (ARCA) — {selectedEmpresa?.razonSocial} ({periodo})
                  </CardTitle>
                  <CardDescription>
                    Consolidado de {f931Data.cantidadRecibos} recibo(s) emitido(s) sobre{' '}
                    {f931Data.cantidadCuils} CUIL(s).
                  </CardDescription>
                </CardHeader>
                <CardContent className='divide-y text-sm'>
                  <F931Row label='Total Remunerativo' value={f931Data.totalRemunerativo} />
                  <F931Row label='Total No Remunerativo' value={f931Data.totalNoRemunerativo} />
                  <F931Row label='Total Bruto (Rem. + No Rem.)' value={f931Data.totalBruto} bold />
                  <F931Row label='Base Imponible SIPA (con topes)' value={f931Data.baseImponibleSipa} />
                  <F931Row label='Aportes Jubilación (11%)' value={f931Data.aportesJubilacion} />
                  <F931Row label='Aportes Ley 19.032 / PAMI (3%)' value={f931Data.aportesLey19032} />
                  <F931Row label='Aportes Obra Social (3%)' value={f931Data.aportesObraSocial} />
                  <F931Row label='Contribuciones SIPA / INSSJP / AAFF / FNE' value={f931Data.contribucionSipa} />
                  <F931Row label='Contribuciones Obra Social (6%)' value={f931Data.contribucionObraSocial} />
                  <F931Row label='ART + FFEP' value={f931Data.artYfep} />
                  <F931Row label='SCVO (Seguro Vida Obligatorio)' value={f931Data.scvo} />
                  <F931Row label='TOTAL F.931 A DECLARAR (ARCA)' value={f931Data.totalF931Arca} bold />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-base'>
                    Boletas Sindicales, Convenio y Totales del Período
                  </CardTitle>
                  <CardDescription>
                    Conceptos fuera de F.931 y resumen financiero total de la empresa.
                  </CardDescription>
                </CardHeader>
                <CardContent className='divide-y text-sm'>
                  <F931Row label='Sindicato (Afiliados + Solidario)' value={f931Data.sindicato} />
                  <F931Row label='FAECyS' value={f931Data.faecys} />
                  <F931Row label='INACAP' value={f931Data.inacap} />
                  <F931Row label='Contribución Solidaria OSECAC' value={f931Data.contribucionOsecac} />
                  <F931Row label='Seguro de Retiro (La Estrella)' value={f931Data.seguroRetiro} />
                  <F931Row label='Seguro de Vida CCT' value={f931Data.seguroVidaCCT} />
                  <F931Row label='Total Sueldos Netos a Pagar' value={f931Data.totalSueldosNetos} bold />
                  <F931Row label='Costo Total Empleador' value={f931Data.costoTotalEmpleador} bold />
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {selectedEmpresa && editingEmpleado && (
        <LiquidacionIndividualDialog
          key={`${editingEmpleado.empleadoId}-${periodo}-${tipoLiquidacion}-${editingEmpleado.liquidacionId ?? 'new'}`}
          open={!!editingEmpleado}
          onOpenChange={(o) => !o && setEditingEmpleado(null)}
          empresa={selectedEmpresa}
          empleado={editingEmpleado}
          periodo={periodo}
          tipoLiquidacion={tipoLiquidacion}
          fechaPago={fechaPago}
          fechaPagoAportes={fechaPagoAportes}
          parametros={parametros}
          conceptosEmpresa={conceptosEmpresa}
          onSuccess={() => loadEmpleados(empresaId, periodo, tipoLiquidacion)}
        />
      )}

      <Dialog open={!!previewOpen} onOpenChange={(o) => !o && setPreviewOpen(null)}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
          {previewOpen && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Desglose — {previewOpen.empleadoNombre} ({previewOpen.periodo} ·{' '}
                  {TIPO_LIQ_LABELS[previewOpen.tipoLiquidacion] ?? previewOpen.tipoLiquidacion})
                </DialogTitle>
                <DialogDescription>
                  {previewOpen.empresaRazonSocial} · Legajo {previewOpen.empleadoLegajo}
                </DialogDescription>
              </DialogHeader>
              <div className='flex flex-col gap-4 text-sm'>
                {previewOpen.observaciones && (
                  <div className='bg-muted/30 rounded-md border px-3 py-2 text-xs'>
                    <span className='font-semibold'>Observaciones: </span>
                    {previewOpen.observaciones}
                  </div>
                )}
                <DesgloseSection
                  title='Haberes Remunerativos'
                  items={previewOpen.detalleJson.remunerativos.items}
                  total={previewOpen.totalRemunerativo}
                />
                <DesgloseSection
                  title='Haberes No Remunerativos'
                  items={previewOpen.detalleJson.noRemunerativos.items}
                  total={previewOpen.totalNoRemunerativo}
                />
                <DesgloseSection
                  title='Descuentos al Trabajador'
                  items={previewOpen.detalleJson.descuentos.items}
                  total={previewOpen.totalDescuentos}
                />
                <div className='bg-muted/40 flex items-center justify-between rounded-md border px-3 py-2 font-semibold'>
                  <span>SUELDO NETO A COBRAR</span>
                  <span className='font-mono tabular-nums'>
                    {formatARS(previewOpen.sueldoNeto)}
                  </span>
                </div>
                <DesgloseSection
                  title='Contribuciones Patronales'
                  items={previewOpen.detalleJson.contribuciones.items}
                  total={previewOpen.detalleJson.contribuciones.subTotal}
                />
                <div className='bg-muted/40 flex items-center justify-between rounded-md border px-3 py-2 font-semibold'>
                  <span>COSTO TOTAL EMPLEADOR</span>
                  <span className='font-mono tabular-nums'>
                    {formatARS(previewOpen.costoTotalEmpleador)}
                  </span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function F931Row({
  label,
  value,
  bold = false
}: {
  label: string;
  value: number;
  bold?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between py-2',
        bold && 'bg-muted/30 -mx-2 rounded px-2 font-semibold'
      )}
    >
      <span>{label}</span>
      <span className='font-mono tabular-nums'>{formatARS(value)}</span>
    </div>
  );
}

function DesgloseSection({
  title,
  items,
  total
}: {
  title: string;
  items: Array<{ codigo: string; descripcion: string; monto: number }>;
  total: number;
}) {
  return (
    <div className='rounded-md border'>
      <div className='bg-muted/30 flex items-center justify-between border-b px-3 py-1.5 text-xs font-semibold'>
        <span>{title}</span>
        <span className='font-mono tabular-nums'>{formatARS(total)}</span>
      </div>
      <div className='divide-y'>
        {items.length === 0 ? (
          <div className='text-muted-foreground px-3 py-2 text-xs'>Sin conceptos aplicables</div>
        ) : (
          items.map((item) => (
            <div key={item.codigo} className='flex items-center justify-between px-3 py-1.5 text-xs'>
              <span>{item.descripcion}</span>
              <span className='font-mono tabular-nums'>{formatARS(item.monto)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
