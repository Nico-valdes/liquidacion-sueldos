'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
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
import {
  getEmpleadosParaEdicionMasiva,
  guardarSueldosPlanilla,
  type EmpleadoSueldoRow,
  type EmpresaDTO
} from '../actions';

interface BulkSalaryDialogProps {
  empresas?: EmpresaDTO[];
  fixedEmpresaId?: string;
  fixedEmpresaNombre?: string;
  categorias?: string[];
  buttonLabel?: string;
}

export function BulkSalaryDialog({
  empresas = [],
  fixedEmpresaId,
  fixedEmpresaNombre,
  buttonLabel = 'Planilla de Sueldos'
}: BulkSalaryDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [originalRows, setOriginalRows] = useState<EmpleadoSueldoRow[]>([]);
  const [drafts, setDrafts] = useState<
    Record<string, { modalidadPago: 'MENSUAL' | 'JORNAL_HORA'; sueldoBasico: number }>
  >({});

  const [filtroEmpresa, setFiltroEmpresa] = useState<string>(fixedEmpresaId ?? 'TODAS');
  const [filtroModalidad, setFiltroModalidad] = useState<'TODAS' | 'MENSUAL' | 'JORNAL_HORA'>(
    'TODAS'
  );
  const [busqueda, setBusqueda] = useState('');
  const [porcentajeMasivo, setPorcentajeMasivo] = useState(10);
  const [montoMasivo, setMontoMasivo] = useState(0);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) return;
    setLoading(true);
    getEmpleadosParaEdicionMasiva(fixedEmpresaId)
      .then((rows) => {
        setOriginalRows(rows);
        const init: Record<
          string,
          { modalidadPago: 'MENSUAL' | 'JORNAL_HORA'; sueldoBasico: number }
        > = {};
        for (const r of rows) {
          init[r.id] = { modalidadPago: r.modalidadPago, sueldoBasico: r.sueldoBasico };
        }
        setDrafts(init);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const rowsFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return originalRows.filter((r) => {
      if (!fixedEmpresaId && filtroEmpresa !== 'TODAS' && r.empresaId !== filtroEmpresa) {
        return false;
      }
      const mod = drafts[r.id]?.modalidadPago ?? r.modalidadPago;
      if (filtroModalidad !== 'TODAS' && mod !== filtroModalidad) {
        return false;
      }
      if (q) {
        return (
          r.nombreCompleto.toLowerCase().includes(q) ||
          r.legajo.toLowerCase().includes(q) ||
          r.categoria.toLowerCase().includes(q) ||
          r.empresaNombre.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [originalRows, drafts, fixedEmpresaId, filtroEmpresa, filtroModalidad, busqueda]);

  const modifiedUpdates = useMemo(() => {
    const list: Array<{
      id: string;
      modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
      sueldoBasico: number;
    }> = [];
    for (const r of originalRows) {
      const d = drafts[r.id];
      if (!d) continue;
      if (d.modalidadPago !== r.modalidadPago || d.sueldoBasico !== r.sueldoBasico) {
        list.push({ id: r.id, modalidadPago: d.modalidadPago, sueldoBasico: d.sueldoBasico });
      }
    }
    return list;
  }, [originalRows, drafts]);

  const aplicarPorcentajeVisibles = () => {
    if (!Number.isFinite(porcentajeMasivo)) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of rowsFiltradas) {
        const cur = next[r.id] ?? { modalidadPago: r.modalidadPago, sueldoBasico: r.sueldoBasico };
        next[r.id] = {
          ...cur,
          sueldoBasico: Math.max(
            0.01,
            Math.round(cur.sueldoBasico * (1 + porcentajeMasivo / 100) * 100) / 100
          )
        };
      }
      return next;
    });
  };

  const aplicarMontoVisibles = () => {
    if (!Number.isFinite(montoMasivo) || montoMasivo <= 0) {
      toast.error('Ingresá un monto mayor a 0 para fijar.');
      return;
    }
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of rowsFiltradas) {
        const cur = next[r.id] ?? { modalidadPago: r.modalidadPago, sueldoBasico: r.sueldoBasico };
        next[r.id] = { ...cur, sueldoBasico: Math.round(montoMasivo * 100) / 100 };
      }
      return next;
    });
  };

  const handleSave = () => {
    if (modifiedUpdates.length === 0) {
      setOpen(false);
      return;
    }
    startTransition(async () => {
      const res = await guardarSueldosPlanilla(modifiedUpdates);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al guardar sueldos.');
        return;
      }
      toast.success(`Se actualizaron ${res.count ?? 0} legajos correctamente.`);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant='outline' />}>{buttonLabel}</DialogTrigger>
      <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-5xl'>
        <DialogHeader>
          <DialogTitle>Planilla Editable de Sueldos</DialogTitle>
          <DialogDescription>
            {fixedEmpresaNombre
              ? `Editá directamente el sueldo mensual o valor hora de los empleados de ${fixedEmpresaNombre}, o aplicá un ajuste porcentual a los visibles.`
              : 'Editá directamente el sueldo mensual o valor hora de cualquier empleado, filtrá por empresa o aplicá un aumento masivo.'}
          </DialogDescription>
        </DialogHeader>

        {/* Filtros y acciones masivas */}
        <div className='bg-muted/35 flex flex-col gap-2.5 rounded-lg border p-3'>
          <div className='flex flex-wrap items-center gap-2'>
            {!fixedEmpresaId && (
              <Select value={filtroEmpresa} onValueChange={(v) => setFiltroEmpresa(v ?? 'TODAS')}>
                <SelectTrigger className='h-9 w-56 bg-background'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='TODAS'>Todas las empresas</SelectItem>
                  {empresas.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.razonSocial}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select
              value={filtroModalidad}
              onValueChange={(v) =>
                setFiltroModalidad(v as 'TODAS' | 'MENSUAL' | 'JORNAL_HORA')
              }
            >
              <SelectTrigger className='h-9 w-44 bg-background'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='TODAS'>Todas las modalidades</SelectItem>
                <SelectItem value='MENSUAL'>Mensualizados</SelectItem>
                <SelectItem value='JORNAL_HORA'>Por hora (Jornal)</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder='Buscar empleado, legajo o categoría...'
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className='h-9 min-w-[200px] flex-1 bg-background'
            />
          </div>

          <div className='flex flex-wrap items-center gap-3 border-t pt-2.5 text-xs'>
            <div className='flex items-center gap-1.5'>
              <span className='text-muted-foreground font-medium'>Aumento %:</span>
              <NumericInput
                step='0.01'
                value={porcentajeMasivo}
                onValueChange={setPorcentajeMasivo}
                className='h-8 w-20 bg-background font-mono tabular-nums'
              />
              <Button
                type='button'
                size='sm'
                variant='secondary'
                onClick={aplicarPorcentajeVisibles}
              >
                Aplicar % a {rowsFiltradas.length}
              </Button>
            </div>

            <div className='flex items-center gap-1.5'>
              <span className='text-muted-foreground font-medium'>Fijar $:</span>
              <NumericInput
                step='1'
                min={0}
                value={montoMasivo}
                onValueChange={setMontoMasivo}
                className='h-8 w-28 bg-background font-mono tabular-nums'
              />
              <Button
                type='button'
                size='sm'
                variant='secondary'
                onClick={aplicarMontoVisibles}
              >
                Fijar $ a {rowsFiltradas.length}
              </Button>
            </div>
          </div>
        </div>

        {/* Tabla editable */}
        <div className='min-h-[260px] flex-1 overflow-auto rounded-md border'>
          {loading ? (
            <div className='text-muted-foreground flex h-48 items-center justify-center text-sm'>
              Cargando empleados...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {!fixedEmpresaId && <TableHead>Empresa</TableHead>}
                  <TableHead className='w-16'>Leg.</TableHead>
                  <TableHead>Empleado</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead className='w-40'>Modalidad</TableHead>
                  <TableHead className='w-44 text-right'>Sueldo / Valor Hora ($)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowsFiltradas.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={fixedEmpresaId ? 5 : 6}
                      className='text-muted-foreground h-24 text-center'
                    >
                      No hay empleados para mostrar con el filtro actual.
                    </TableCell>
                  </TableRow>
                ) : (
                  rowsFiltradas.map((r) => {
                    const draft = drafts[r.id] ?? {
                      modalidadPago: r.modalidadPago,
                      sueldoBasico: r.sueldoBasico
                    };
                    const changed =
                      draft.modalidadPago !== r.modalidadPago ||
                      draft.sueldoBasico !== r.sueldoBasico;
                    return (
                      <TableRow key={r.id} className={changed ? 'bg-primary/5' : undefined}>
                        {!fixedEmpresaId && (
                          <TableCell className='max-w-[160px] truncate text-xs'>
                            {r.empresaNombre}
                          </TableCell>
                        )}
                        <TableCell className='font-mono text-xs'>{r.legajo}</TableCell>
                        <TableCell className='text-xs font-medium'>
                          <span>{r.nombreCompleto}</span>
                          {changed && (
                            <Badge variant='outline' className='ml-2 text-[10px]'>
                              Editado
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className='text-muted-foreground text-xs'>
                          {r.categoria}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={draft.modalidadPago}
                            onValueChange={(v) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [r.id]: {
                                  ...draft,
                                  modalidadPago: v as 'MENSUAL' | 'JORNAL_HORA'
                                }
                              }))
                            }
                          >
                            <SelectTrigger className='h-8 text-xs'>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value='MENSUAL'>Mensual</SelectItem>
                              <SelectItem value='JORNAL_HORA'>Por hora</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className='text-right'>
                          <NumericInput
                            step='0.01'
                            min={0}
                            value={draft.sueldoBasico}
                            onValueChange={(val) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [r.id]: { ...draft, sueldoBasico: val }
                              }))
                            }
                            className='ml-auto h-8 w-36 text-right font-mono text-xs tabular-nums'
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>

        <DialogFooter className='flex-wrap items-center justify-between gap-2 border-t pt-3 sm:justify-between'>
          <span className='text-muted-foreground text-xs'>
            {modifiedUpdates.length === 0
              ? 'Modificá cualquier fila o usá el ajuste masivo.'
              : `${modifiedUpdates.length} legajo(s) con cambios pendientes.`}
          </span>
          <div className='flex items-center gap-2'>
            <Button type='button' variant='ghost' onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              type='button'
              disabled={isPending || modifiedUpdates.length === 0}
              onClick={handleSave}
            >
              {isPending
                ? 'Guardando...'
                : `Guardar cambios (${modifiedUpdates.length})`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
