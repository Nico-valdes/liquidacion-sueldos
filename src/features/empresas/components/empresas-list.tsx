'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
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
import { Label } from '@/components/ui/label';
import { NumericInput } from '@/components/ui/numeric-input';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { EMPRESA_REGLAS_DEFAULTS } from '@/config/payroll-defaults';
import { formatPercent } from '@/lib/format';
import { createEmpresa, type EmpresaDTO } from '../actions';
import type { EmpresaFormValues } from '../schemas';
import { BulkSalaryDialog } from './bulk-salary-dialog';

const INITIAL_FORM: EmpresaFormValues = {
  razonSocial: '',
  cuit: '',
  direccion: '',
  provincia: 'Buenos Aires',
  convenioNombre: EMPRESA_REGLAS_DEFAULTS.convenioNombre,
  nombreSindicato: EMPRESA_REGLAS_DEFAULTS.nombreSindicato,
  porcentajeSindicato: EMPRESA_REGLAS_DEFAULTS.porcentajeSindicato * 100,
  porcentajeSindicatoNoAfiliado: EMPRESA_REGLAS_DEFAULTS.porcentajeSindicatoNoAfiliado * 100,
  porcentajeFaecys: EMPRESA_REGLAS_DEFAULTS.porcentajeFaecys * 100,
  nombrePresentismo: EMPRESA_REGLAS_DEFAULTS.nombrePresentismo,
  porcentajePresentismo: Number((EMPRESA_REGLAS_DEFAULTS.porcentajePresentismo * 100).toFixed(2)),
  seguroVidaModo: EMPRESA_REGLAS_DEFAULTS.seguroVidaModo,
  seguroVidaValor: EMPRESA_REGLAS_DEFAULTS.seguroVidaValor,
  seguroVidaEnQuincena1: EMPRESA_REGLAS_DEFAULTS.seguroVidaEnQuincena1,
  seguroVidaEnQuincena2: EMPRESA_REGLAS_DEFAULTS.seguroVidaEnQuincena2,
  alicuotaArt: EMPRESA_REGLAS_DEFAULTS.alicuotaArt * 100,
  pagaSeguroVidaObligatorio: EMPRESA_REGLAS_DEFAULTS.pagaSeguroVidaObligatorio,
  pagaSeguroVidaCCT: EMPRESA_REGLAS_DEFAULTS.pagaSeguroVidaCCT,
  pagaSeguroRetiro: EMPRESA_REGLAS_DEFAULTS.pagaSeguroRetiro,
  pagaInacap: EMPRESA_REGLAS_DEFAULTS.pagaInacap,
  pagaContribucionOsecac: EMPRESA_REGLAS_DEFAULTS.pagaContribucionOsecac,
  porcentajeContribucionSindical: EMPRESA_REGLAS_DEFAULTS.porcentajeContribucionSindical * 100,
  aplicaAcuerdosNoRemunerativos: EMPRESA_REGLAS_DEFAULTS.aplicaAcuerdosNoRemunerativos,
  activa: true
};

export function EmpresasList({ empresas }: { empresas: EmpresaDTO[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<EmpresaFormValues>(INITIAL_FORM);
  const [isPending, startTransition] = useTransition();

  const filtered = empresas.filter(
    (e) =>
      e.razonSocial.toLowerCase().includes(search.toLowerCase()) ||
      e.cuit.includes(search)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createEmpresa(form);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al crear la empresa');
        return;
      }
      toast.success('Empresa creada correctamente');
      setOpen(false);
      setForm(INITIAL_FORM);
      if (res.id) {
        router.push(`/dashboard/empresas/${res.id}`);
      }
    });
  };

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Input
          placeholder='Buscar por razón social o CUIT...'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className='w-full sm:max-w-xs'
        />
        <div className='flex flex-wrap items-center gap-2'>
          <BulkSalaryDialog empresas={empresas} />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>Nueva Empresa</DialogTrigger>
          <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
            <DialogHeader>
              <DialogTitle>Alta de Empresa Cliente</DialogTitle>
              <DialogDescription>
                Cargá los datos fiscales y las reglas iniciales de convenio.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label htmlFor='razonSocial'>Razón Social</Label>
                  <Input
                    id='razonSocial'
                    required
                    value={form.razonSocial}
                    onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='cuit'>CUIT</Label>
                  <Input
                    id='cuit'
                    required
                    placeholder='30-12345678-9'
                    value={form.cuit}
                    onChange={(e) => setForm({ ...form, cuit: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='provincia'>Provincia</Label>
                  <Input
                    id='provincia'
                    required
                    value={form.provincia}
                    onChange={(e) => setForm({ ...form, provincia: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label htmlFor='direccion'>Dirección</Label>
                  <Input
                    id='direccion'
                    required
                    value={form.direccion}
                    onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='convenioNombre'>Convenio Colectivo</Label>
                  <Input
                    id='convenioNombre'
                    required
                    value={form.convenioNombre}
                    onChange={(e) => setForm({ ...form, convenioNombre: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='nombreSindicato'>Nombre del Sindicato</Label>
                  <Input
                    id='nombreSindicato'
                    required
                    value={form.nombreSindicato}
                    onChange={(e) => setForm({ ...form, nombreSindicato: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='porcentajeSindicato'>Sindicato Afiliado (%)</Label>
                  <NumericInput
                    id='porcentajeSindicato'
                    step='0.01'
                    min={0}
                    max={100}
                    value={form.porcentajeSindicato}
                    onValueChange={(v) => setForm({ ...form, porcentajeSindicato: v })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='porcentajeSindicatoNoAfiliado'>
                    Sindicato No Afiliado (%)
                  </Label>
                  <NumericInput
                    id='porcentajeSindicatoNoAfiliado'
                    step='0.01'
                    min={0}
                    max={100}
                    value={form.porcentajeSindicatoNoAfiliado}
                    onValueChange={(v) =>
                      setForm({ ...form, porcentajeSindicatoNoAfiliado: v })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='porcentajeFaecys'>FAECyS (%)</Label>
                  <NumericInput
                    id='porcentajeFaecys'
                    step='0.01'
                    min={0}
                    max={100}
                    value={form.porcentajeFaecys}
                    onValueChange={(v) => setForm({ ...form, porcentajeFaecys: v })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='alicuotaArt'>Alícuota ART (%)</Label>
                  <NumericInput
                    id='alicuotaArt'
                    step='0.01'
                    min={0}
                    max={100}
                    value={form.alicuotaArt}
                    onValueChange={(v) => setForm({ ...form, alicuotaArt: v })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='nombrePresentismo'>Nombre Presentismo</Label>
                  <Input
                    id='nombrePresentismo'
                    value={form.nombrePresentismo}
                    onChange={(e) => setForm({ ...form, nombrePresentismo: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label htmlFor='porcentajePresentismo'>Presentismo (%)</Label>
                  <NumericInput
                    id='porcentajePresentismo'
                    step='0.01'
                    min={0}
                    max={100}
                    value={form.porcentajePresentismo}
                    onValueChange={(v) => setForm({ ...form, porcentajePresentismo: v })}
                  />
                </div>
              </div>

              <div className='grid gap-2.5 border-t pt-3 sm:grid-cols-2'>
                <SwitchRow
                  label='SCVO (Vida Obligatorio)'
                  checked={form.pagaSeguroVidaObligatorio}
                  onCheckedChange={(v) => setForm({ ...form, pagaSeguroVidaObligatorio: v })}
                />
                <SwitchRow
                  label='Seguro de Vida CCT'
                  checked={form.pagaSeguroVidaCCT}
                  onCheckedChange={(v) => setForm({ ...form, pagaSeguroVidaCCT: v })}
                />
                <SwitchRow
                  label='Seguro Retiro (La Estrella)'
                  checked={form.pagaSeguroRetiro}
                  onCheckedChange={(v) => setForm({ ...form, pagaSeguroRetiro: v })}
                />
                <SwitchRow
                  label='INACAP'
                  checked={form.pagaInacap}
                  onCheckedChange={(v) => setForm({ ...form, pagaInacap: v })}
                />
                <SwitchRow
                  label='Contribución Sindical'
                  checked={form.pagaContribucionOsecac}
                  onCheckedChange={(v) => setForm({ ...form, pagaContribucionOsecac: v })}
                />
                <SwitchRow
                  label='Acuerdos No Remunerativos'
                  checked={form.aplicaAcuerdosNoRemunerativos}
                  onCheckedChange={(v) => setForm({ ...form, aplicaAcuerdosNoRemunerativos: v })}
                />
              </div>

              <DialogFooter>
                <Button type='submit' disabled={isPending}>
                  {isPending ? 'Guardando...' : 'Crear Empresa'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className='overflow-x-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Razón Social</TableHead>
              <TableHead>CUIT</TableHead>
              <TableHead>Convenio</TableHead>
              <TableHead className='text-right'>Sindicato</TableHead>
              <TableHead className='text-right'>ART</TableHead>
              <TableHead className='text-right'>Empleados</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className='text-right'>Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className='text-muted-foreground h-24 text-center'>
                  No hay empresas cargadas. Creá la primera con &quot;Nueva Empresa&quot;.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((empresa) => (
                <TableRow key={empresa.id}>
                  <TableCell className='font-medium'>
                    <Link
                      href={`/dashboard/empresas/${empresa.id}`}
                      className='hover:underline'
                    >
                      {empresa.razonSocial}
                    </Link>
                  </TableCell>
                  <TableCell className='font-mono text-xs'>{empresa.cuit}</TableCell>
                  <TableCell className='text-sm'>{empresa.convenioNombre}</TableCell>
                  <TableCell className='text-right font-mono text-xs tabular-nums'>
                    {formatPercent(empresa.porcentajeSindicato)}
                  </TableCell>
                  <TableCell className='text-right font-mono text-xs tabular-nums'>
                    {formatPercent(empresa.alicuotaArt)}
                  </TableCell>
                  <TableCell className='text-right font-mono tabular-nums'>
                    {empresa._count?.empleados ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={empresa.activa ? 'default' : 'secondary'}>
                      {empresa.activa ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </TableCell>
                  <TableCell className='text-right'>
                    <Button
                      variant='outline'
                      size='sm'
                      nativeButton={false}
                      render={
                        <Link
                          aria-label={`Legajos y Reglas de ${empresa.razonSocial}`}
                          href={`/dashboard/empresas/${empresa.id}`}
                        />
                      }
                    >
                      Legajos y Reglas
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  checked,
  onCheckedChange
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className='flex items-center justify-between gap-2 rounded-md border px-3 py-2'>
      <span className='text-xs font-medium'>{label}</span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
