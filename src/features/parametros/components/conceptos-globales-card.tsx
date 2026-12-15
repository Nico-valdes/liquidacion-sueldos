'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumericInput } from '@/components/ui/numeric-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { formatARS } from '@/lib/format';
import {
  deleteConceptoGlobal,
  upsertConceptoGlobal,
  type ConceptoGlobalDTO
} from '../actions';
import type { ConceptoGlobalFormValues } from '../schemas';

const INITIAL_FORM: ConceptoGlobalFormValues = {
  nombre: '',
  tipo: 'NO_REMUNERATIVO',
  modoCalculo: 'MONTO_FIJO',
  valor: 0,
  proporcionalDias: true,
  generaAdicionales: false,
  aplicaQuincena1: true,
  aplicaQuincena2: true,
  descuentaObraSocial: false,
  descuentaSindicato: false,
  descuentaFaecys: false,
  descuentosAplicables: [],
  activo: true
};

export function ConceptosGlobalesCard({
  initialConceptos
}: {
  initialConceptos: ConceptoGlobalDTO[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ConceptoGlobalFormValues>(INITIAL_FORM);

  const openNew = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setOpen(true);
  };

  const openEdit = (c: ConceptoGlobalDTO) => {
    setEditingId(c.id);
    setForm({
      nombre: c.nombre,
      tipo: c.tipo,
      modoCalculo: c.modoCalculo,
      valor: c.valor,
      proporcionalDias: c.proporcionalDias,
      generaAdicionales: c.generaAdicionales,
      aplicaQuincena1: c.aplicaQuincena1,
      aplicaQuincena2: c.aplicaQuincena2,
      descuentaObraSocial: c.descuentaObraSocial,
      descuentaSindicato: c.descuentaSindicato,
      descuentaFaecys: c.descuentaFaecys,
      descuentosAplicables: c.descuentosAplicables ?? [],
      activo: c.activo
    });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertConceptoGlobal(editingId, form);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al guardar concepto general.');
        return;
      }
      toast.success('Concepto general guardado.');
      setOpen(false);
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteConceptoGlobal(id);
      toast.success('Concepto general eliminado.');
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 pb-3'>
        <div>
          <CardTitle className='text-base'>Conceptos Generales (Todas las Empresas)</CardTitle>
          <CardDescription>
            Conceptos remunerativos, no remunerativos o descuentos que se aplican automáticamente en
            todas tus empresas al liquidar.
          </CardDescription>
        </div>
        <Button type='button' onClick={openNew}>
          Agregar Concepto General
        </Button>
      </CardHeader>

      <CardContent>
        <div className='overflow-x-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Cálculo</TableHead>
                <TableHead className='text-right'>Valor</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className='text-right'>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialConceptos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='text-muted-foreground h-20 text-center text-sm'>
                    No hay conceptos generales cargados. Agregá uno para que aplique a todas las
                    empresas.
                  </TableCell>
                </TableRow>
              ) : (
                initialConceptos.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className='font-medium'>{c.nombre}</TableCell>
                    <TableCell>
                      <Badge variant='outline'>
                        {c.tipo === 'CONTRIBUCION_PATRONAL'
                          ? 'Contrib. Patronal'
                          : c.tipo.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-muted-foreground text-xs'>
                      {c.modoCalculo === 'MONTO_FIJO'
                        ? 'Monto fijo'
                        : c.modoCalculo === 'PORCENTAJE_BASICO'
                          ? '% Básico'
                          : '% Remunerativo'}
                    </TableCell>
                    <TableCell className='text-right font-mono text-xs tabular-nums'>
                      {c.modoCalculo === 'MONTO_FIJO' ? formatARS(c.valor) : `${c.valor}%`}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.activo ? 'default' : 'secondary'}>
                        {c.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='flex justify-end gap-1.5'>
                        <Button
                          type='button'
                          size='sm'
                          variant='outline'
                          onClick={() => openEdit(c)}
                        >
                          Editar
                        </Button>
                        <Button
                          type='button'
                          size='sm'
                          variant='ghost'
                          disabled={isPending}
                          onClick={() => handleDelete(c.id)}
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
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Editar Concepto General' : 'Nuevo Concepto General'}
            </DialogTitle>
            <DialogDescription>
              Este concepto estará disponible automáticamente en las liquidaciones de todas tus
              empresas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className='flex flex-col gap-3'>
            <div className='flex flex-col gap-1.5'>
              <Label>Nombre visible en recibo</Label>
              <Input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder='Ej: Bono Fin de Año / Suma Fija'
                required
              />
            </div>

            <div className='grid gap-3 sm:grid-cols-2'>
              <div className='flex flex-col gap-1.5'>
                <Label>Tipo</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) =>
                    setForm({ ...form, tipo: v as ConceptoGlobalFormValues['tipo'] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='REMUNERATIVO'>Remunerativo</SelectItem>
                    <SelectItem value='NO_REMUNERATIVO'>No Remunerativo</SelectItem>
                    <SelectItem value='DESCUENTO'>Descuento</SelectItem>
                    <SelectItem value='CONTRIBUCION_PATRONAL'>
                      Contribución Patronal / Seguro
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Modo de cálculo</Label>
                <Select
                  value={form.modoCalculo}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      modoCalculo: v as ConceptoGlobalFormValues['modoCalculo']
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='MONTO_FIJO'>Monto fijo ($)</SelectItem>
                    <SelectItem value='PORCENTAJE_BASICO'>% sobre Básico</SelectItem>
                    <SelectItem value='PORCENTAJE_REMUNERATIVO'>% sobre Remunerativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='flex flex-col gap-1.5'>
              <Label>{form.modoCalculo === 'MONTO_FIJO' ? 'Monto ($)' : 'Porcentaje (%)'}</Label>
              <NumericInput
                step='0.01'
                min={0}
                value={form.valor}
                onValueChange={(v) => setForm({ ...form, valor: v })}
              />
            </div>

            <div className='flex flex-col gap-2 pt-1'>
              <SwitchRow
                label='Proporcional a los días trabajados (días / 30)'
                checked={form.proporcionalDias}
                onCheckedChange={(v) => setForm({ ...form, proporcionalDias: v })}
              />
              {form.tipo === 'NO_REMUNERATIVO' && (
                <>
                  <SwitchRow
                    label='Genera Antigüedad y Asistencia'
                    checked={form.generaAdicionales}
                    onCheckedChange={(v) => setForm({ ...form, generaAdicionales: v })}
                  />
                  <SwitchRow
                    label='Descuenta Obra Social (3%)'
                    checked={form.descuentaObraSocial}
                    onCheckedChange={(v) => setForm({ ...form, descuentaObraSocial: v })}
                  />
                  <SwitchRow
                    label='Descuenta Sindicato'
                    checked={form.descuentaSindicato}
                    onCheckedChange={(v) => setForm({ ...form, descuentaSindicato: v })}
                  />
                  <SwitchRow
                    label='Descuenta FAECyS (0,5%)'
                    checked={form.descuentaFaecys}
                    onCheckedChange={(v) => setForm({ ...form, descuentaFaecys: v })}
                  />
                  {initialConceptos
                    .filter(
                      (d) =>
                        d.tipo === 'DESCUENTO' &&
                        d.activo &&
                        d.modoCalculo !== 'MONTO_FIJO'
                    )
                    .map((d) => {
                      const globalId = `GLOBAL_${d.id}`;
                      const checked = (form.descuentosAplicables ?? []).includes(globalId);
                      return (
                        <SwitchRow
                          key={globalId}
                          label={`Descuenta ${d.nombre}`}
                          checked={checked}
                          onCheckedChange={(v) => {
                            const prev = form.descuentosAplicables ?? [];
                            setForm({
                              ...form,
                              descuentosAplicables: v
                                ? [...prev, globalId]
                                : prev.filter((id) => id !== globalId)
                            });
                          }}
                        />
                      );
                    })}
                </>
              )}
              <SwitchRow
                label='Aplica en 1ª Quincena'
                checked={form.aplicaQuincena1}
                onCheckedChange={(v) => setForm({ ...form, aplicaQuincena1: v })}
              />
              <SwitchRow
                label='Aplica en 2ª Quincena'
                checked={form.aplicaQuincena2}
                onCheckedChange={(v) => setForm({ ...form, aplicaQuincena2: v })}
              />
              <SwitchRow
                label='Concepto Activo'
                checked={form.activo}
                onCheckedChange={(v) => setForm({ ...form, activo: v })}
              />
            </div>

            <DialogFooter className='pt-2'>
              <Button type='submit' disabled={isPending}>
                {isPending ? 'Guardando...' : 'Guardar Concepto General'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function SwitchRow({
  label,
  checked,
  onCheckedChange
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
}) {
  return (
    <div className='flex items-center justify-between gap-2 rounded-md border px-3 py-2'>
      <span className='text-xs font-medium'>{label}</span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
