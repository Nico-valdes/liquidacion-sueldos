'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatARS, formatDateAR } from '@/lib/format';
import {
  deleteConceptoEmpresa,
  deleteEmpleado,
  updateEmpresa,
  upsertConceptoEmpresa,
  upsertEmpleado,
  type ConceptoEmpresaDTO,
  type EmpleadoDTO,
  type EmpresaDTO
} from '../actions';
import type {
  ConceptoEmpresaFormValues,
  EmpleadoFormValues,
  EmpresaFormValues
} from '../schemas';
import { BulkSalaryDialog } from './bulk-salary-dialog';

export function EmpresaDetail({
  empresa,
  empleados,
  conceptos,
  descuentosGlobales = []
}: {
  empresa: EmpresaDTO;
  empleados: EmpleadoDTO[];
  conceptos: ConceptoEmpresaDTO[];
  descuentosGlobales?: Array<{ id: string; nombre: string }>;
}) {
  const [isPending, startTransition] = useTransition();

  const [empresaForm, setEmpresaForm] = useState<EmpresaFormValues>({
    razonSocial: empresa.razonSocial,
    cuit: empresa.cuit,
    direccion: empresa.direccion,
    provincia: empresa.provincia,
    convenioNombre: empresa.convenioNombre,
    nombreSindicato: empresa.nombreSindicato,
    porcentajeSindicato: Number((empresa.porcentajeSindicato * 100).toFixed(4)),
    porcentajeSindicatoNoAfiliado: Number(
      (empresa.porcentajeSindicatoNoAfiliado * 100).toFixed(4)
    ),
    porcentajeFaecys: Number((empresa.porcentajeFaecys * 100).toFixed(4)),
    nombrePresentismo: empresa.nombrePresentismo,
    porcentajePresentismo: Number((empresa.porcentajePresentismo * 100).toFixed(4)),
    seguroVidaModo: empresa.seguroVidaModo,
    seguroVidaValor:
      empresa.seguroVidaModo === 'PORCENTAJE'
        ? Number((empresa.seguroVidaValor * 100).toFixed(4))
        : empresa.seguroVidaValor,
    seguroVidaEnQuincena1: empresa.seguroVidaEnQuincena1,
    seguroVidaEnQuincena2: empresa.seguroVidaEnQuincena2,
    alicuotaArt: Number((empresa.alicuotaArt * 100).toFixed(4)),
    pagaSeguroVidaObligatorio: empresa.pagaSeguroVidaObligatorio,
    pagaSeguroVidaCCT: empresa.pagaSeguroVidaCCT,
    pagaSeguroRetiro: empresa.pagaSeguroRetiro,
    pagaInacap: empresa.pagaInacap,
    pagaContribucionOsecac: empresa.pagaContribucionOsecac,
    porcentajeContribucionSindical: Number(
      (empresa.porcentajeContribucionSindical * 100).toFixed(4)
    ),
    aplicaAcuerdosNoRemunerativos: empresa.aplicaAcuerdosNoRemunerativos,
    activa: empresa.activa
  });

  // Modal Empleado
  const [empDialogOpen, setEmpDialogOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empForm, setEmpForm] = useState<EmpleadoFormValues>(() => ({
    empresaId: empresa.id,
    legajo: '',
    nombre: '',
    apellido: '',
    cuil: '',
    dni: '',
    sexo: '',
    domicilio: '',
    fechaNacimiento: '',
    nacionalidad: 'Argentina',
    fechaIngreso: new Date().toISOString().slice(0, 10),
    fechaEgreso: '',
    categoria: 'Administrativo A',
    cargo: '',
    modalidadPago: 'MENSUAL',
    sueldoBasico: 0,
    banco: '',
    cbu: '',
    afiliadoSindicato: true,
    activo: true
  }));

  // Modal Concepto Propio de la Empresa
  const [conceptoDialogOpen, setConceptoDialogOpen] = useState(false);
  const [editingConceptoId, setEditingConceptoId] = useState<string | null>(null);
  const [conceptoForm, setConceptoForm] = useState<ConceptoEmpresaFormValues>({
    empresaId: empresa.id,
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
  });

  const openNewEmpleado = () => {
    setEditingEmpId(null);
    setEmpForm({
      empresaId: empresa.id,
      legajo: String(empleados.length + 1).padStart(3, '0'),
      nombre: '',
      apellido: '',
      cuil: '',
      dni: '',
      sexo: '',
      domicilio: '',
      fechaNacimiento: '',
      nacionalidad: 'Argentina',
      fechaIngreso: new Date().toISOString().slice(0, 10),
      fechaEgreso: '',
      categoria: 'Administrativo A',
      cargo: '',
      modalidadPago: 'MENSUAL',
      sueldoBasico: 0,
      banco: '',
      cbu: '',
      afiliadoSindicato: true,
      activo: true
    });
    setEmpDialogOpen(true);
  };

  const openEditEmpleado = (emp: EmpleadoDTO) => {
    setEditingEmpId(emp.id);
    setEmpForm({
      empresaId: emp.empresaId,
      legajo: emp.legajo,
      nombre: emp.nombre,
      apellido: emp.apellido,
      cuil: emp.cuil,
      dni: emp.dni,
      sexo: emp.sexo,
      domicilio: emp.domicilio,
      fechaNacimiento: emp.fechaNacimiento,
      nacionalidad: emp.nacionalidad,
      fechaIngreso: emp.fechaIngreso,
      fechaEgreso: emp.fechaEgreso,
      categoria: emp.categoria,
      cargo: emp.cargo,
      modalidadPago: emp.modalidadPago,
      sueldoBasico: emp.sueldoBasico,
      banco: emp.banco,
      cbu: emp.cbu,
      afiliadoSindicato: emp.afiliadoSindicato,
      activo: emp.activo
    });
    setEmpDialogOpen(true);
  };

  const openNewConcepto = () => {
    setEditingConceptoId(null);
    setConceptoForm({
      empresaId: empresa.id,
      nombre: '',
      tipo: 'NO_REMUNERATIVO',
      modoCalculo: 'MONTO_FIJO',
      valor: 25000,
      proporcionalDias: true,
      generaAdicionales: false,
      aplicaQuincena1: true,
      aplicaQuincena2: true,
      descuentaObraSocial: false,
      descuentaSindicato: false,
      descuentaFaecys: false,
      descuentosAplicables: [],
      activo: true
    });
    setConceptoDialogOpen(true);
  };

  const openEditConcepto = (c: ConceptoEmpresaDTO) => {
    setEditingConceptoId(c.id);
    setConceptoForm({
      empresaId: c.empresaId,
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
    setConceptoDialogOpen(true);
  };

  const handleSaveEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateEmpresa(empresa.id, empresaForm);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al actualizar empresa');
        return;
      }
      toast.success('Reglas de empresa actualizadas');
    });
  };

  const handleSaveEmpleado = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertEmpleado(editingEmpId, empForm);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al guardar empleado');
        return;
      }
      toast.success(editingEmpId ? 'Legajo actualizado' : 'Empleado agregado');
      setEmpDialogOpen(false);
    });
  };

  const handleDeleteEmpleado = (empId: string) => {
    startTransition(async () => {
      const res = await deleteEmpleado(empId, empresa.id);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudo eliminar');
        return;
      }
      toast.success('Empleado eliminado');
    });
  };

  const handleSaveConcepto = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertConceptoEmpresa(editingConceptoId, conceptoForm);
      if (!res.ok) {
        toast.error(res.error ?? 'Error al guardar concepto');
        return;
      }
      toast.success(editingConceptoId ? 'Concepto actualizado' : 'Concepto agregado');
      setConceptoDialogOpen(false);
    });
  };

  const handleDeleteConcepto = (id: string) => {
    startTransition(async () => {
      await deleteConceptoEmpresa(id, empresa.id);
      toast.success('Concepto eliminado');
    });
  };

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-2 text-sm'>
          <Badge variant='outline' className='font-mono'>
            CUIT {empresa.cuit}
          </Badge>
          <Badge variant='secondary'>{empresa.convenioNombre}</Badge>
          <Badge variant={empresa.activa ? 'default' : 'secondary'}>
            {empresa.activa ? 'Activa' : 'Inactiva'}
          </Badge>
        </div>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            nativeButton={false}
            render={<Link aria-label='Volver a Empresas' href='/dashboard/empresas' />}
          >
            Volver a Empresas
          </Button>
          <Button
            nativeButton={false}
            render={
              <Link
                aria-label={`Liquidar ${empresa.razonSocial}`}
                href={`/dashboard/liquidaciones?empresaId=${empresa.id}`}
              />
            }
          >
            Liquidar Empresa
          </Button>
        </div>
      </div>

      <Tabs defaultValue='empleados'>
        <TabsList className='w-full justify-start overflow-x-auto sm:w-fit'>
          <TabsTrigger value='empleados'>Legajos de Empleados ({empleados.length})</TabsTrigger>
          <TabsTrigger value='conceptos'>Conceptos de la Empresa ({conceptos.length})</TabsTrigger>
          <TabsTrigger value='reglas'>Reglas de Convenio y Switches</TabsTrigger>
        </TabsList>

        <TabsContent value='empleados' className='mt-4 flex flex-col gap-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='text-muted-foreground text-sm'>
              Nómina de empleados pertenecientes exclusivamente a {empresa.razonSocial}.
            </p>
            <div className='flex flex-wrap items-center gap-2'>
              <BulkSalaryDialog
                fixedEmpresaId={empresa.id}
                fixedEmpresaNombre={empresa.razonSocial}
                categorias={Array.from(
                  new Set(empleados.map((e) => e.categoria).filter(Boolean))
                ).toSorted()}
                buttonLabel='Actualizar Sueldos Masivo'
              />
              <Button onClick={openNewEmpleado}>Agregar Empleado</Button>
            </div>
          </div>

          <div className='bg-card overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Legajo</TableHead>
                  <TableHead>Apellido y Nombre</TableHead>
                  <TableHead>CUIL / DNI</TableHead>
                  <TableHead>Ingreso</TableHead>
                  <TableHead>Categoría / Cargo</TableHead>
                  <TableHead className='text-right'>Sueldo Básico</TableHead>
                  <TableHead>Sindicato</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empleados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className='text-muted-foreground h-24 text-center'>
                      No hay empleados cargados en esta empresa.
                    </TableCell>
                  </TableRow>
                ) : (
                  empleados.map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell className='font-mono text-xs'>{emp.legajo}</TableCell>
                      <TableCell className='font-medium'>
                        {emp.apellido}, {emp.nombre}
                      </TableCell>
                      <TableCell className='font-mono text-xs'>
                        <div>{emp.cuil}</div>
                        {emp.dni && (
                          <div className='text-muted-foreground text-[11px]'>DNI {emp.dni}</div>
                        )}
                      </TableCell>
                      <TableCell className='text-xs'>{formatDateAR(emp.fechaIngreso)}</TableCell>
                      <TableCell className='text-xs'>
                        <div>{emp.categoria}</div>
                        {emp.cargo && (
                          <div className='text-muted-foreground text-[11px]'>{emp.cargo}</div>
                        )}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {formatARS(emp.sueldoBasico)}
                        <span className='text-muted-foreground ml-1 text-[10px]'>
                          {emp.modalidadPago === 'JORNAL_HORA' ? '/h' : '/mes'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={emp.afiliadoSindicato ? 'outline' : 'secondary'}>
                          {emp.afiliadoSindicato ? 'Afiliado' : 'No afiliado'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={emp.activo ? 'default' : 'secondary'}>
                          {emp.activo ? 'Activo' : 'Baja'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-1.5'>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => openEditEmpleado(emp)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => handleDeleteEmpleado(emp.id)}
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

        <TabsContent value='conceptos' className='mt-4 flex flex-col gap-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='text-muted-foreground text-sm'>
              Reglas y sumas fijas propias de esta empresa (ej. Suma No Remunerativa Única $25.000,
              bonos fijos o adicionales de convenio) que se aplican automáticamente al liquidar.
            </p>
            <Button onClick={openNewConcepto}>Agregar Concepto</Button>
          </div>

          <div className='bg-card overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre del Concepto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Modo</TableHead>
                  <TableHead className='text-right'>Valor</TableHead>
                  <TableHead>Proporc. días</TableHead>
                  <TableHead>Antig. + Pres.</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {conceptos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='text-muted-foreground h-24 text-center'>
                      No hay conceptos propios cargados para esta empresa.
                    </TableCell>
                  </TableRow>
                ) : (
                  conceptos.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className='font-medium'>{c.nombre}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            c.tipo === 'REMUNERATIVO'
                              ? 'default'
                              : c.tipo === 'NO_REMUNERATIVO'
                                ? 'outline'
                                : 'secondary'
                          }
                        >
                          {c.tipo === 'REMUNERATIVO'
                            ? 'Remunerativo'
                            : c.tipo === 'NO_REMUNERATIVO'
                              ? 'No Remun.'
                              : c.tipo === 'CONTRIBUCION_PATRONAL'
                                ? 'Contrib. Patronal'
                                : 'Descuento'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-xs'>
                        {c.modoCalculo === 'MONTO_FIJO'
                          ? 'Monto Fijo ($)'
                          : c.modoCalculo === 'PORCENTAJE_BASICO'
                            ? '% s/ Básico'
                            : '% s/ Remun.'}
                      </TableCell>
                      <TableCell className='text-right font-mono text-xs tabular-nums'>
                        {c.modoCalculo === 'MONTO_FIJO'
                          ? formatARS(c.valor)
                          : `${c.valor}%`}
                      </TableCell>
                      <TableCell className='text-xs'>
                        {c.proporcionalDias ? 'Sí' : 'No'}
                      </TableCell>
                      <TableCell className='text-xs'>
                        {c.generaAdicionales ? 'Sí' : 'No'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.activo ? 'default' : 'secondary'}>
                          {c.activo ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex justify-end gap-1.5'>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => openEditConcepto(c)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => handleDeleteConcepto(c.id)}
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

        <TabsContent value='reglas' className='mt-4'>
          <form onSubmit={handleSaveEmpresa} className='grid gap-6 md:grid-cols-2'>
            <Card>
              <CardHeader>
                <CardTitle className='text-base'>Datos y Alícuotas de la Empresa</CardTitle>
                <CardDescription>
                  Sobrescriben los valores por defecto del estudio para este cliente.
                </CardDescription>
              </CardHeader>
              <CardContent className='grid gap-3 sm:grid-cols-2'>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label>Razón Social</Label>
                  <Input
                    required
                    value={empresaForm.razonSocial}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, razonSocial: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>CUIT</Label>
                  <Input
                    required
                    value={empresaForm.cuit}
                    onChange={(e) => setEmpresaForm({ ...empresaForm, cuit: e.target.value })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Provincia</Label>
                  <Input
                    required
                    value={empresaForm.provincia}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, provincia: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label>Dirección</Label>
                  <Input
                    required
                    value={empresaForm.direccion}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, direccion: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label>Convenio</Label>
                  <Input
                    required
                    value={empresaForm.convenioNombre}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, convenioNombre: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5 sm:col-span-2'>
                  <Label>Nombre Sindicato</Label>
                  <Input
                    required
                    value={empresaForm.nombreSindicato}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, nombreSindicato: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Sindicato Afiliado (%)</Label>
                  <NumericInput
                    step='0.01'
                    min={0}
                    max={100}
                    value={empresaForm.porcentajeSindicato}
                    onValueChange={(v) =>
                      setEmpresaForm({ ...empresaForm, porcentajeSindicato: v })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Sindicato No Afiliado (%)</Label>
                  <NumericInput
                    step='0.01'
                    min={0}
                    max={100}
                    value={empresaForm.porcentajeSindicatoNoAfiliado}
                    onValueChange={(v) =>
                      setEmpresaForm({
                        ...empresaForm,
                        porcentajeSindicatoNoAfiliado: v
                      })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>FAECyS (%)</Label>
                  <NumericInput
                    step='0.01'
                    min={0}
                    max={100}
                    value={empresaForm.porcentajeFaecys}
                    onValueChange={(v) =>
                      setEmpresaForm({ ...empresaForm, porcentajeFaecys: v })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Alícuota ART (%)</Label>
                  <NumericInput
                    step='0.01'
                    min={0}
                    max={100}
                    value={empresaForm.alicuotaArt}
                    onValueChange={(v) => setEmpresaForm({ ...empresaForm, alicuotaArt: v })}
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Nombre Asistencia / Presentismo</Label>
                  <Input
                    value={empresaForm.nombrePresentismo}
                    onChange={(e) =>
                      setEmpresaForm({ ...empresaForm, nombrePresentismo: e.target.value })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Asistencia / Presentismo (%)</Label>
                  <NumericInput
                    step='0.01'
                    min={0}
                    max={100}
                    value={empresaForm.porcentajePresentismo}
                    onValueChange={(v) =>
                      setEmpresaForm({ ...empresaForm, porcentajePresentismo: v })
                    }
                  />
                </div>
                <div className='flex flex-col gap-1.5'>
                  <Label>Seguro de Vida Empleado (Modo)</Label>
                  <Select
                    value={empresaForm.seguroVidaModo}
                    onValueChange={(v) =>
                      setEmpresaForm({
                        ...empresaForm,
                        seguroVidaModo: v as EmpresaFormValues['seguroVidaModo']
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='GLOBAL'>Usar parámetro global</SelectItem>
                      <SelectItem value='FIJO'>Monto fijo ($)</SelectItem>
                      <SelectItem value='PORCENTAJE'>Porcentaje (%)</SelectItem>
                      <SelectItem value='NINGUNO'>No descontar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(empresaForm.seguroVidaModo === 'FIJO' ||
                  empresaForm.seguroVidaModo === 'PORCENTAJE') && (
                  <div className='flex flex-col gap-1.5'>
                    <Label>
                      {empresaForm.seguroVidaModo === 'PORCENTAJE'
                        ? 'Seguro de Vida (%)'
                        : 'Seguro de Vida ($)'}
                    </Label>
                    <NumericInput
                      step={empresaForm.seguroVidaModo === 'PORCENTAJE' ? '0.01' : '1'}
                      min={0}
                      value={empresaForm.seguroVidaValor}
                      onValueChange={(v) =>
                        setEmpresaForm({ ...empresaForm, seguroVidaValor: v })
                      }
                    />
                  </div>
                )}
                <div className='grid gap-2 sm:col-span-2 sm:grid-cols-2'>
                  <SwitchField
                    label='Seguro Vida en 1ª Quincena'
                    checked={empresaForm.seguroVidaEnQuincena1}
                    onCheckedChange={(v) =>
                      setEmpresaForm({ ...empresaForm, seguroVidaEnQuincena1: v })
                    }
                  />
                  <SwitchField
                    label='Seguro Vida en 2ª Quincena'
                    checked={empresaForm.seguroVidaEnQuincena2}
                    onCheckedChange={(v) =>
                      setEmpresaForm({ ...empresaForm, seguroVidaEnQuincena2: v })
                    }
                  />
                </div>
                <div className='flex items-center justify-between rounded-md border px-3 py-2 sm:col-span-2'>
                  <span className='text-xs font-medium'>Empresa Activa</span>
                  <Switch
                    checked={empresaForm.activa}
                    onCheckedChange={(v) => setEmpresaForm({ ...empresaForm, activa: v })}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className='text-base'>Conceptos Aplicables</CardTitle>
                <CardDescription>
                  Activá o desactivá conceptos patronales y paritarios para esta empresa.
                </CardDescription>
              </CardHeader>
              <CardContent className='flex flex-col gap-3'>
                <SwitchField
                  label='Seguro de Vida Obligatorio (SCVO)'
                  checked={empresaForm.pagaSeguroVidaObligatorio}
                  onCheckedChange={(v) =>
                    setEmpresaForm({ ...empresaForm, pagaSeguroVidaObligatorio: v })
                  }
                />
                <SwitchField
                  label='Seguro de Vida CCT'
                  checked={empresaForm.pagaSeguroVidaCCT}
                  onCheckedChange={(v) =>
                    setEmpresaForm({ ...empresaForm, pagaSeguroVidaCCT: v })
                  }
                />
                <SwitchField
                  label='Seguro de Retiro (La Estrella)'
                  checked={empresaForm.pagaSeguroRetiro}
                  onCheckedChange={(v) =>
                    setEmpresaForm({ ...empresaForm, pagaSeguroRetiro: v })
                  }
                />
                <SwitchField
                  label='INACAP'
                  checked={empresaForm.pagaInacap}
                  onCheckedChange={(v) => setEmpresaForm({ ...empresaForm, pagaInacap: v })}
                />
                <SwitchField
                  label='Contribución Sindical'
                  checked={empresaForm.pagaContribucionOsecac}
                  onCheckedChange={(v) =>
                    setEmpresaForm({ ...empresaForm, pagaContribucionOsecac: v })
                  }
                />
                {empresaForm.pagaContribucionOsecac && (
                  <div className='bg-muted/30 flex items-center justify-between gap-3 rounded-md border px-3 py-2'>
                    <div className='text-xs'>
                      <div className='font-medium'>Contribución Sindical (%)</div>
                      <div className='text-muted-foreground text-[11px]'>
                        0% = usa monto fijo global
                      </div>
                    </div>
                    <NumericInput
                      step='0.01'
                      min={0}
                      max={100}
                      value={empresaForm.porcentajeContribucionSindical}
                      onValueChange={(v) =>
                        setEmpresaForm({ ...empresaForm, porcentajeContribucionSindical: v })
                      }
                      className='h-8 w-24 text-right font-mono tabular-nums'
                    />
                  </div>
                )}
                <SwitchField
                  label='Aplica Acuerdos No Remunerativos'
                  checked={empresaForm.aplicaAcuerdosNoRemunerativos}
                  onCheckedChange={(v) =>
                    setEmpresaForm({ ...empresaForm, aplicaAcuerdosNoRemunerativos: v })
                  }
                />

                <div className='pt-2'>
                  <Button type='submit' className='w-full' disabled={isPending}>
                    {isPending ? 'Guardando...' : 'Guardar Reglas de Empresa'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>
      </Tabs>

      {/* Dialog Empleado completo */}
      <Dialog open={empDialogOpen} onOpenChange={setEmpDialogOpen}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
          <DialogHeader>
            <DialogTitle>{editingEmpId ? 'Editar Legajo' : 'Nuevo Empleado'}</DialogTitle>
            <DialogDescription>Legajo personal perteneciente a {empresa.razonSocial}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEmpleado} className='flex flex-col gap-3'>
            <div className='grid gap-3 sm:grid-cols-3'>
              <div className='flex flex-col gap-1.5'>
                <Label>Legajo</Label>
                <Input
                  required
                  value={empForm.legajo}
                  onChange={(e) => setEmpForm({ ...empForm, legajo: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>CUIL</Label>
                <Input
                  required
                  placeholder='20-12345678-9'
                  value={empForm.cuil}
                  onChange={(e) => setEmpForm({ ...empForm, cuil: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>DNI</Label>
                <Input
                  placeholder='12.345.678'
                  value={empForm.dni}
                  onChange={(e) => setEmpForm({ ...empForm, dni: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Apellido</Label>
                <Input
                  required
                  value={empForm.apellido}
                  onChange={(e) => setEmpForm({ ...empForm, apellido: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Nombre</Label>
                <Input
                  required
                  value={empForm.nombre}
                  onChange={(e) => setEmpForm({ ...empForm, nombre: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Sexo</Label>
                <Select
                  value={empForm.sexo || 'NR'}
                  onValueChange={(v) => setEmpForm({ ...empForm, sexo: v === 'NR' ? '' : (v ?? '') })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='NR'>Sin especificar</SelectItem>
                    <SelectItem value='F'>Femenino</SelectItem>
                    <SelectItem value='M'>Masculino</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='flex flex-col gap-1.5 sm:col-span-2'>
                <Label>Domicilio</Label>
                <Input
                  value={empForm.domicilio}
                  onChange={(e) => setEmpForm({ ...empForm, domicilio: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Nacionalidad</Label>
                <Input
                  value={empForm.nacionalidad}
                  onChange={(e) => setEmpForm({ ...empForm, nacionalidad: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Fecha Nacimiento</Label>
                <Input
                  type='date'
                  value={empForm.fechaNacimiento}
                  onChange={(e) => setEmpForm({ ...empForm, fechaNacimiento: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Fecha de Ingreso</Label>
                <Input
                  type='date'
                  required
                  value={empForm.fechaIngreso}
                  onChange={(e) => setEmpForm({ ...empForm, fechaIngreso: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Fecha de Egreso (opcional)</Label>
                <Input
                  type='date'
                  value={empForm.fechaEgreso}
                  onChange={(e) => setEmpForm({ ...empForm, fechaEgreso: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Categoría</Label>
                <Input
                  required
                  value={empForm.categoria}
                  onChange={(e) => setEmpForm({ ...empForm, categoria: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Cargo</Label>
                <Input
                  placeholder='Ej. Administrativo / Cajero'
                  value={empForm.cargo}
                  onChange={(e) => setEmpForm({ ...empForm, cargo: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Modalidad de Pago</Label>
                <Select
                  value={empForm.modalidadPago}
                  onValueChange={(v) =>
                    setEmpForm({
                      ...empForm,
                      modalidadPago: (v as 'MENSUAL' | 'JORNAL_HORA') ?? 'MENSUAL'
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='MENSUAL'>Mensualizado</SelectItem>
                    <SelectItem value='JORNAL_HORA'>Jornalizado por Hora</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>
                  {empForm.modalidadPago === 'JORNAL_HORA'
                    ? 'Valor Hora ($)'
                    : 'Sueldo Básico ($)'}
                </Label>
                <NumericInput
                  step='0.01'
                  min={1}
                  required
                  value={empForm.sueldoBasico}
                  onValueChange={(v) => setEmpForm({ ...empForm, sueldoBasico: v })}
                />
              </div>
              <div className='flex flex-col gap-1.5'>
                <Label>Banco</Label>
                <Input
                  value={empForm.banco}
                  onChange={(e) => setEmpForm({ ...empForm, banco: e.target.value })}
                />
              </div>
              <div className='flex flex-col gap-1.5 sm:col-span-2'>
                <Label>CBU</Label>
                <Input
                  value={empForm.cbu}
                  onChange={(e) => setEmpForm({ ...empForm, cbu: e.target.value })}
                />
              </div>
            </div>

            <div className='grid gap-2 pt-2 sm:grid-cols-2'>
              <SwitchField
                label='Afiliado al Sindicato'
                checked={empForm.afiliadoSindicato}
                onCheckedChange={(v) => setEmpForm({ ...empForm, afiliadoSindicato: v })}
              />
              <SwitchField
                label='Empleado Activo'
                checked={empForm.activo}
                onCheckedChange={(v) => setEmpForm({ ...empForm, activo: v })}
              />
            </div>

            <DialogFooter className='pt-2'>
              <Button type='submit' disabled={isPending}>
                {isPending ? 'Guardando...' : 'Guardar Legajo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Concepto Propio de la Empresa */}
      <Dialog open={conceptoDialogOpen} onOpenChange={setConceptoDialogOpen}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>
              {editingConceptoId ? 'Editar Concepto de Empresa' : 'Nuevo Concepto de Empresa'}
            </DialogTitle>
            <DialogDescription>
              Definí sumas fijas o porcentajes propios que aplican a {empresa.razonSocial}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveConcepto} className='flex flex-col gap-3'>
            <div className='flex flex-col gap-1.5'>
              <Label>Nombre del Concepto</Label>
              <Input
                required
                placeholder='Ej. Suma No Remunerativa Única Octubre'
                value={conceptoForm.nombre}
                onChange={(e) => setConceptoForm({ ...conceptoForm, nombre: e.target.value })}
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div className='flex flex-col gap-1.5'>
                <Label>Tipo</Label>
                <Select
                  value={conceptoForm.tipo}
                  onValueChange={(v) =>
                    setConceptoForm({
                      ...conceptoForm,
                      tipo: (v as ConceptoEmpresaFormValues['tipo']) ?? 'NO_REMUNERATIVO'
                    })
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
                <Label>Modo de Cálculo</Label>
                <Select
                  value={conceptoForm.modoCalculo}
                  onValueChange={(v) =>
                    setConceptoForm({
                      ...conceptoForm,
                      modoCalculo:
                        (v as ConceptoEmpresaFormValues['modoCalculo']) ?? 'MONTO_FIJO'
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='MONTO_FIJO'>Monto Fijo ($)</SelectItem>
                    <SelectItem value='PORCENTAJE_BASICO'>% sobre Básico</SelectItem>
                    <SelectItem value='PORCENTAJE_REMUNERATIVO'>% sobre Remunerativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label>
                {conceptoForm.modoCalculo === 'MONTO_FIJO' ? 'Importe ($)' : 'Porcentaje (%)'}
              </Label>
              <NumericInput
                step='0.01'
                min={0}
                value={conceptoForm.valor}
                onValueChange={(v) => setConceptoForm({ ...conceptoForm, valor: v })}
              />
            </div>
            <div className='flex flex-col gap-2 pt-1'>
              <SwitchField
                label='Proporcional a los días trabajados (días / 30)'
                checked={conceptoForm.proporcionalDias}
                onCheckedChange={(v) =>
                  setConceptoForm({ ...conceptoForm, proporcionalDias: v })
                }
              />
              {conceptoForm.tipo === 'NO_REMUNERATIVO' && (
                <>
                  <SwitchField
                    label='Genera Antigüedad y Asistencia (desactivar para Suma Única)'
                    checked={conceptoForm.generaAdicionales}
                    onCheckedChange={(v) =>
                      setConceptoForm({ ...conceptoForm, generaAdicionales: v })
                    }
                  />
                  <SwitchField
                    label='Descuenta Obra Social (3%)'
                    checked={conceptoForm.descuentaObraSocial}
                    onCheckedChange={(v) =>
                      setConceptoForm({ ...conceptoForm, descuentaObraSocial: v })
                    }
                  />
                  <SwitchField
                    label='Descuenta Sindicato'
                    checked={conceptoForm.descuentaSindicato}
                    onCheckedChange={(v) =>
                      setConceptoForm({ ...conceptoForm, descuentaSindicato: v })
                    }
                  />
                  <SwitchField
                    label='Descuenta FAECyS (0,5%)'
                    checked={conceptoForm.descuentaFaecys}
                    onCheckedChange={(v) =>
                      setConceptoForm({ ...conceptoForm, descuentaFaecys: v })
                    }
                  />
                  {[
                    ...conceptos
                      .filter(
                        (d) =>
                          d.tipo === 'DESCUENTO' &&
                          d.activo &&
                          d.modoCalculo !== 'MONTO_FIJO'
                      )
                      .map((d) => ({ id: d.id, nombre: d.nombre })),
                    ...descuentosGlobales
                  ].map((descOpt) => {
                    const checked = (conceptoForm.descuentosAplicables ?? []).includes(
                      descOpt.id
                    );
                    return (
                      <SwitchField
                        key={descOpt.id}
                        label={`Descuenta ${descOpt.nombre}`}
                        checked={checked}
                        onCheckedChange={(v) => {
                          const prev = conceptoForm.descuentosAplicables ?? [];
                          setConceptoForm({
                            ...conceptoForm,
                            descuentosAplicables: v
                              ? [...prev, descOpt.id]
                              : prev.filter((id) => id !== descOpt.id)
                          });
                        }}
                      />
                    );
                  })}
                </>
              )}
              <SwitchField
                label='Aplica en 1ª Quincena'
                checked={conceptoForm.aplicaQuincena1}
                onCheckedChange={(v) =>
                  setConceptoForm({ ...conceptoForm, aplicaQuincena1: v })
                }
              />
              <SwitchField
                label='Aplica en 2ª Quincena'
                checked={conceptoForm.aplicaQuincena2}
                onCheckedChange={(v) =>
                  setConceptoForm({ ...conceptoForm, aplicaQuincena2: v })
                }
              />
              <SwitchField
                label='Concepto Activo'
                checked={conceptoForm.activo}
                onCheckedChange={(v) => setConceptoForm({ ...conceptoForm, activo: v })}
              />
            </div>
            <DialogFooter className='pt-2'>
              <Button type='submit' disabled={isPending}>
                {isPending ? 'Guardando...' : 'Guardar Concepto'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SwitchField({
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
      <span className='text-sm'>{label}</span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
