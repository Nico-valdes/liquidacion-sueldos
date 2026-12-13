'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ParametroGlobalDTO } from '../actions';
import { updateParametrosGlobales } from '../actions';

const CATEGORIA_META: Record<
  ParametroGlobalDTO['categoria'],
  { title: string; description: string }
> = {
  APORTES: {
    title: 'Aportes del Trabajador',
    description: 'Porcentajes de retención legal sobre haberes.'
  },
  CONTRIBUCIONES: {
    title: 'Contribuciones Patronales y Topes',
    description: 'Alícuotas patronales, Mínimo No Imponible SIPA y suma fija FFEP.'
  },
  MONTOS_FIJOS_CCT: {
    title: 'Montos Fijos y Seguros de Convenio',
    description: 'Importes vigentes para SCVO, OSECAC, INACAP, Seguro de Retiro y Seguro CCT.'
  },
  ACUERDOS_NR: {
    title: 'Acuerdos Paritarios No Remunerativos',
    description: 'Sumas fijas no remunerativas vigentes y su etiqueta visible en el recibo.'
  }
};

const ORDER: ParametroGlobalDTO['categoria'][] = [
  'APORTES',
  'CONTRIBUCIONES',
  'MONTOS_FIJOS_CCT',
  'ACUERDOS_NR'
];

interface EditableParam {
  id: string;
  clave: string;
  categoria: ParametroGlobalDTO['categoria'];
  nombreVisible: string;
  esPorcentaje: boolean;
  displayValor: string;
  textoEtiqueta: string;
}

export function ParametrosEditor({ initialData }: { initialData: ParametroGlobalDTO[] }) {
  const [isPending, startTransition] = useTransition();
  const [items, setItems] = useState<EditableParam[]>(() =>
    initialData.map((p) => ({
      id: p.id,
      clave: p.clave,
      categoria: p.categoria,
      nombreVisible: p.nombreVisible,
      esPorcentaje: p.esPorcentaje,
      displayValor: p.esPorcentaje
        ? String(Number((p.valor * 100).toFixed(4)))
        : String(p.valor),
      textoEtiqueta: p.textoEtiqueta ?? ''
    }))
  );

  const handleValorChange = (id: string, value: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, displayValor: value } : item))
    );
  };

  const handleEtiquetaChange = (id: string, value: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, textoEtiqueta: value } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = items.map((item) => ({
        id: item.id,
        clave: item.clave,
        valor: Number(item.displayValor.replace(',', '.')) || 0,
        esPorcentaje: item.esPorcentaje,
        textoEtiqueta: item.textoEtiqueta || null
      }));

      const res = await updateParametrosGlobales({ items: payload });
      if (!res.ok) {
        toast.error(res.error ?? 'Error al guardar parámetros');
        return;
      }
      toast.success('Parámetros globales actualizados correctamente');
    });
  };

  return (
    <form onSubmit={handleSubmit} className='flex flex-col gap-6'>
      <div className='flex items-center justify-end'>
        <Button type='submit' disabled={isPending}>
          {isPending ? 'Guardando...' : 'Guardar Cambios'}
        </Button>
      </div>

      <div className='grid gap-6 md:grid-cols-2'>
        {ORDER.map((cat) => {
          const catItems = items.filter((i) => i.categoria === cat);
          const meta = CATEGORIA_META[cat];
          return (
            <Card key={cat}>
              <CardHeader className='pb-3'>
                <CardTitle className='text-base'>{meta.title}</CardTitle>
                <CardDescription>{meta.description}</CardDescription>
              </CardHeader>
              <CardContent className='flex flex-col gap-4'>
                {catItems.map((item) => (
                  <div key={item.id} className='flex flex-col gap-1.5 border-b pb-3 last:border-b-0 last:pb-0'>
                    <div className='flex items-center justify-between gap-4'>
                      <div className='min-w-0'>
                        <Label htmlFor={`param-${item.id}`} className='font-medium'>
                          {item.nombreVisible}
                        </Label>
                        <p className='text-muted-foreground font-mono text-xs'>{item.clave}</p>
                      </div>
                      <div className='flex w-36 shrink-0 items-center gap-1.5'>
                        {!item.esPorcentaje && (
                          <span className='text-muted-foreground text-xs'>$</span>
                        )}
                        <Input
                          id={`param-${item.id}`}
                          type='number'
                          step={item.esPorcentaje ? '0.01' : '0.01'}
                          min='0'
                          value={item.displayValor}
                          onChange={(e) => handleValorChange(item.id, e.target.value)}
                          className='text-right font-mono tabular-nums'
                        />
                        {item.esPorcentaje && (
                          <span className='text-muted-foreground text-xs'>%</span>
                        )}
                      </div>
                    </div>
                    {item.categoria === 'ACUERDOS_NR' && (
                      <Input
                        type='text'
                        placeholder='Etiqueta (ej. Acuerdo Abril 2026)'
                        value={item.textoEtiqueta}
                        onChange={(e) => handleEtiquetaChange(item.id, e.target.value)}
                        className='mt-1 h-8 text-xs'
                      />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </form>
  );
}
