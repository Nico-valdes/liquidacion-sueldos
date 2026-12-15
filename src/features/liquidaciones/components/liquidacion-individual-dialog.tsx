'use client';

import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import type { EmpresaDTO } from '@/features/empresas/actions';
import { formatARS, formatPercent } from '@/lib/format';
import {
  calcularAniosAntiguedad,
  calcularDiasVacacionesLegales,
  calcularLiquidacion,
  type ConceptoEmpresaRule,
  type ConceptoExtraInput,
  type ConceptoExtraTipo,
  type ParametrosMap,
  type TipoLiquidacion
} from '@/lib/payroll/engine';
import {
  emitirLiquidacionIndividual,
  type EmpleadoLiquidacionItem
} from '../actions';

export function LiquidacionIndividualDialog({
  open,
  onOpenChange,
  empresa,
  empleado,
  periodo,
  tipoLiquidacion,
  fechaPago,
  fechaPagoAportes,
  parametros,
  conceptosEmpresa,
  onSuccess
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  empresa: EmpresaDTO;
  empleado: EmpleadoLiquidacionItem;
  periodo: string;
  tipoLiquidacion: TipoLiquidacion;
  fechaPago: string;
  fechaPagoAportes: string;
  parametros: ParametrosMap;
  conceptosEmpresa: ConceptoEmpresaRule[];
  onSuccess: () => void;
}) {
  const [isPending, startTransition] = useTransition();

  const initialNovedades = empleado.detalle?.novedades;
  const esJornalHora = empleado.modalidadPago === 'JORNAL_HORA';
  const aniosAnt = calcularAniosAntiguedad(empleado.fechaIngreso, periodo);
  const [diasTrabajados, setDiasTrabajados] = useState(empleado.diasTrabajados);
  const [horasTrabajadas, setHorasTrabajadas] = useState(() => {
    if (!esJornalHora) return 200;
    const defaultHrs =
      tipoLiquidacion === 'QUINCENA_1' || tipoLiquidacion === 'QUINCENA_2' ? 100 : 200;
    const match = /(\d+(?:\.\d+)?)/.exec(
      empleado.detalle?.remunerativos.items[0]?.unidad ?? ''
    );
    return match ? Number(match[1]) : defaultHrs;
  });
  const [horasPorDia, setHorasPorDia] = useState(
    initialNovedades?.horasPorDia ?? 8
  );
  const [feriadosTrabajados, setFeriadosTrabajados] = useState(
    initialNovedades?.feriadosTrabajados ?? 0
  );
  const [horasExtras50, setHorasExtras50] = useState(initialNovedades?.horasExtras50 ?? 0);
  const [horasExtras100, setHorasExtras100] = useState(initialNovedades?.horasExtras100 ?? 0);
  const [diasEnfermedad, setDiasEnfermedad] = useState(initialNovedades?.diasEnfermedad ?? 0);
  const [diasInasistencia, setDiasInasistencia] = useState(
    initialNovedades?.diasInasistencia ?? 0
  );
  const [pierdePresentismo, setPierdePresentismo] = useState(
    initialNovedades?.pierdePresentismo ?? false
  );
  const [redondearNeto, setRedondearNeto] = useState(
    initialNovedades?.redondearNeto ?? false
  );
  const [observaciones, setObservaciones] = useState(
    empleado.observaciones || initialNovedades?.observaciones || ''
  );

  // SAC, Vacaciones y Liquidación Final
  const basicoRef = esJornalHora ? empleado.sueldoBasico * 200 : empleado.sueldoBasico;
  const antRef = basicoRef * (aniosAnt * 0.01);
  const mejorRemAuto = Math.round((basicoRef + antRef + (basicoRef + antRef) / 12) * 100) / 100;
  const [incluirSac, setIncluirSac] = useState(initialNovedades?.incluirSac ?? false);
  const [mejorRemuneracionSemestre, setMejorRemuneracionSemestre] = useState(
    initialNovedades?.mejorRemuneracionSemestre ?? mejorRemAuto
  );
  const [diasSemestre, setDiasSemestre] = useState(initialNovedades?.diasSemestre ?? 180);
  const [diasVacaciones, setDiasVacaciones] = useState(
    initialNovedades?.diasVacaciones ??
      (tipoLiquidacion === 'VACACIONES' ? calcularDiasVacacionesLegales(aniosAnt) : 0)
  );
  const [conIndemnizacionAntiguedad, setConIndemnizacionAntiguedad] = useState(
    initialNovedades?.conIndemnizacionAntiguedad ?? true
  );
  const [conPreaviso, setConPreaviso] = useState(initialNovedades?.conPreaviso ?? true);
  const [diasVacacionesNoGozadas, setDiasVacacionesNoGozadas] = useState(
    initialNovedades?.diasVacacionesNoGozadas ?? 0
  );
  const [incluirSacProporcional, setIncluirSacProporcional] = useState(
    initialNovedades?.incluirSacProporcional ?? true
  );

  const [conceptosExtra, setConceptosExtra] = useState<ConceptoExtraInput[]>(
    empleado.detalle?.conceptosExtra ?? []
  );

  // Estado local de los conceptos propios de la empresa (habilitado + valor editable para este recibo)
  const [empresaConceptosState, setEmpresaConceptosState] = useState<
    Array<ConceptoEmpresaRule & { incluido: boolean }>
  >(() =>
    conceptosEmpresa.map((c) => ({
      ...c,
      incluido: true
    }))
  );

  // Inputs rápidos para agregar un concepto personalizado
  const [nuevoTipo, setNuevoTipo] = useState<ConceptoExtraTipo>('REMUNERATIVO');
  const [nuevaDesc, setNuevaDesc] = useState('');
  const [nuevaCant, setNuevaCant] = useState('');
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [nuevoDescOS, setNuevoDescOS] = useState(false);
  const [nuevoDescSind, setNuevoDescSind] = useState(false);
  const [nuevoDescFaecys, setNuevoDescFaecys] = useState(false);
  const [nuevoDescsDinamicos, setNuevoDescsDinamicos] = useState<string[]>([]);

  const descuentosDinamicos = useMemo(
    () =>
      empresaConceptosState.filter(
        (c) => c.incluido && c.tipo === 'DESCUENTO' && c.modoCalculo !== 'MONTO_FIJO'
      ),
    [empresaConceptosState]
  );

  const addConcepto = (
    tipo: ConceptoExtraTipo,
    descripcion: string,
    monto: number,
    cantidad?: string,
    descuentos?: {
      descuentaObraSocial?: boolean;
      descuentaSindicato?: boolean;
      descuentaFaecys?: boolean;
      descuentosAplicables?: string[];
    }
  ) => {
    setConceptosExtra((prev) => [
      ...prev,
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tipo,
        descripcion,
        cantidad,
        monto,
        descuentaObraSocial: tipo === 'NO_REMUNERATIVO' ? (descuentos?.descuentaObraSocial ?? false) : false,
        descuentaSindicato: tipo === 'NO_REMUNERATIVO' ? (descuentos?.descuentaSindicato ?? false) : false,
        descuentaFaecys: tipo === 'NO_REMUNERATIVO' ? (descuentos?.descuentaFaecys ?? false) : false,
        descuentosAplicables:
          tipo === 'NO_REMUNERATIVO' ? (descuentos?.descuentosAplicables ?? []) : []
      }
    ]);
  };

  const handleAddCustom = () => {
    const desc = nuevaDesc.trim();
    const montoNum = Number(nuevoMonto) || 0;
    if (!desc || montoNum <= 0) {
      toast.error('Ingresá una descripción y un monto mayor a 0.');
      return;
    }
    addConcepto(nuevoTipo, desc, montoNum, nuevaCant.trim() || undefined, {
      descuentaObraSocial: nuevoDescOS,
      descuentaSindicato: nuevoDescSind,
      descuentaFaecys: nuevoDescFaecys,
      descuentosAplicables: nuevoDescsDinamicos
    });
    setNuevaDesc('');
    setNuevaCant('');
    setNuevoMonto('');
    setNuevoDescOS(false);
    setNuevoDescSind(false);
    setNuevoDescFaecys(false);
    setNuevoDescsDinamicos([]);
  };

  const handleToggleExtraDynamicDeduction = (
    id: string,
    descId: string,
    checked: boolean
  ) => {
    setConceptosExtra((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const current = c.descuentosAplicables ?? [];
        return {
          ...c,
          descuentosAplicables: checked
            ? [...current, descId]
            : current.filter((d) => d !== descId)
        };
      })
    );
  };

  const handleToggleExtraDeduction = (
    id: string,
    field: 'descuentaObraSocial' | 'descuentaSindicato' | 'descuentaFaecys',
    checked: boolean
  ) => {
    setConceptosExtra((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: checked } : c))
    );
  };

  const handleUpdateExtraMonto = (id: string, monto: number) => {
    setConceptosExtra((prev) =>
      prev.map((c) => (c.id === id ? { ...c, monto: Math.max(0, monto) } : c))
    );
  };

  const handleRemoveExtra = (id: string) => {
    setConceptosExtra((prev) => prev.filter((c) => c.id !== id));
  };

  const activeConceptosEmpresa = useMemo(
    () => empresaConceptosState.filter((c) => c.incluido),
    [empresaConceptosState]
  );

  const preview = useMemo(() => {
    return calcularLiquidacion({
      empresa,
      empleado: {
        id: empleado.empleadoId,
        legajo: empleado.legajo,
        nombre: empleado.nombre,
        apellido: empleado.apellido,
        cuil: empleado.cuil,
        fechaIngreso: empleado.fechaIngreso,
        categoria: empleado.categoria,
        modalidadPago: empleado.modalidadPago,
        sueldoBasico: empleado.sueldoBasico,
        banco: '',
        cbu: '',
        afiliadoSindicato: empleado.afiliadoSindicato
      },
      parametros,
      conceptosEmpresa: activeConceptosEmpresa,
      periodo,
      tipoLiquidacion,
      diasTrabajados,
      novedades: {
        horasTrabajadas: esJornalHora ? horasTrabajadas : undefined,
        horasPorDia: esJornalHora ? horasPorDia : undefined,
        feriadosTrabajados,
        horasExtras50,
        horasExtras100,
        diasEnfermedad,
        diasInasistencia,
        pierdePresentismo,
        redondearNeto,
        observaciones,
        incluirSac,
        mejorRemuneracionSemestre,
        diasSemestre,
        diasVacaciones,
        conIndemnizacionAntiguedad,
        conPreaviso,
        diasVacacionesNoGozadas,
        incluirSacProporcional
      },
      conceptosExtra
    });
  }, [
    empresa,
    empleado,
    esJornalHora,
    parametros,
    activeConceptosEmpresa,
    periodo,
    tipoLiquidacion,
    diasTrabajados,
    horasTrabajadas,
    horasPorDia,
    feriadosTrabajados,
    horasExtras50,
    horasExtras100,
    diasEnfermedad,
    diasInasistencia,
    pierdePresentismo,
    redondearNeto,
    observaciones,
    incluirSac,
    mejorRemuneracionSemestre,
    diasSemestre,
    diasVacaciones,
    conIndemnizacionAntiguedad,
    conPreaviso,
    diasVacacionesNoGozadas,
    incluirSacProporcional,
    conceptosExtra
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await emitirLiquidacionIndividual({
        empresaId: empresa.id,
        empleadoId: empleado.empleadoId,
        periodo,
        tipoLiquidacion,
        fechaPago,
        fechaPagoAportes,
        diasTrabajados,
        novedades: {
          horasTrabajadas: esJornalHora ? horasTrabajadas : undefined,
          horasPorDia: esJornalHora ? horasPorDia : undefined,
          feriadosTrabajados,
          horasExtras50,
          horasExtras100,
          diasEnfermedad,
          diasInasistencia,
          pierdePresentismo,
          redondearNeto,
          observaciones,
          incluirSac,
          mejorRemuneracionSemestre,
          diasSemestre,
          diasVacaciones,
          conIndemnizacionAntiguedad,
          conPreaviso,
          diasVacacionesNoGozadas,
          incluirSacProporcional
        },
        conceptosEmpresaOverrides: empresaConceptosState.map((c) => ({
          id: c.id,
          incluido: c.incluido,
          valor: c.valor,
          descuentaObraSocial: c.descuentaObraSocial ?? false,
          descuentaSindicato: c.descuentaSindicato ?? false,
          descuentaFaecys: c.descuentaFaecys ?? false,
          descuentosAplicables: c.descuentosAplicables ?? []
        })),
        conceptosExtra: conceptosExtra.map((c) => ({
          ...c,
          descuentaObraSocial: Boolean(c.descuentaObraSocial),
          descuentaSindicato: Boolean(c.descuentaSindicato),
          descuentaFaecys: Boolean(c.descuentaFaecys),
          descuentosAplicables: c.descuentosAplicables ?? []
        }))
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Error al emitir liquidación');
        return;
      }
      toast.success(`Liquidación emitida para ${empleado.nombreCompleto} (${periodo})`);
      onSuccess();
      onOpenChange(false);
    });
  };

  const tasaSindicatoEfectiva = empleado.afiliadoSindicato
    ? empresa.porcentajeSindicato
    : empresa.porcentajeSindicatoNoAfiliado;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[92vh] overflow-y-auto sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>
            Liquidación Individual — {empleado.nombreCompleto} ({periodo})
          </DialogTitle>
          <DialogDescription>
            {empresa.razonSocial} · Legajo {empleado.legajo} · CUIL {empleado.cuil} ·{' '}
            {esJornalHora ? 'Valor hora' : 'Básico'} {formatARS(empleado.sueldoBasico)} ·{' '}
            {empleado.afiliadoSindicato
              ? `Afiliado (${formatPercent(tasaSindicatoEfectiva)})`
              : `No afiliado / Aporte solidario (${formatPercent(tasaSindicatoEfectiva)})`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className='flex flex-col gap-5'>
          {/* 1. Novedades del mes según Tipo de Liquidación */}
          <div className='rounded-md border p-4'>
            <div className='mb-3 flex items-center justify-between'>
              <h3 className='text-sm font-semibold'>
                1. Parámetros y Novedades ({tipoLiquidacion.replace('_', ' ')})
              </h3>
              <span className='text-muted-foreground font-mono text-xs'>
                Base Imponible SIPA: {formatARS(preview.detalle.baseImponibleSipa)}
              </span>
            </div>

            {tipoLiquidacion === 'SAC' ? (
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='flex flex-col gap-1'>
                  <Label className='text-xs'>Mejor Remuneración del Semestre ($)</Label>
                  <NumericInput
                    min={0}
                    step='0.01'
                    value={mejorRemuneracionSemestre}
                    onValueChange={setMejorRemuneracionSemestre}
                    className='h-9 font-mono tabular-nums'
                  />
                </div>
                <div className='flex flex-col gap-1'>
                  <Label className='text-xs'>Días trabajados en el semestre (máx. 180)</Label>
                  <NumericInput
                    min={1}
                    max={180}
                    integer
                    value={diasSemestre}
                    onValueChange={setDiasSemestre}
                    className='h-9 font-mono tabular-nums'
                  />
                </div>
              </div>
            ) : tipoLiquidacion === 'VACACIONES' ? (
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='flex flex-col gap-1'>
                  <Label className='text-xs'>
                    Días de Vacaciones (Antigüedad {aniosAnt} años)
                  </Label>
                  <NumericInput
                    min={1}
                    max={45}
                    integer
                    value={diasVacaciones}
                    onValueChange={setDiasVacaciones}
                    className='h-9 font-mono tabular-nums'
                  />
                </div>
                {esJornalHora ? (
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Horas / día (jornada)</Label>
                    <NumericInput
                      min={1}
                      max={12}
                      step='0.5'
                      value={horasPorDia}
                      onValueChange={setHorasPorDia}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                ) : (
                  <div className='text-muted-foreground flex items-end pb-2 text-xs'>
                    Se calcula con divisor /25 (Art. 155 LCT).
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className='grid gap-3 sm:grid-cols-3 lg:grid-cols-6'>
                  {esJornalHora ? (
                    <div className='flex flex-col gap-1'>
                      <Label className='text-xs'>Horas trabajadas</Label>
                      <NumericInput
                        min={0}
                        max={400}
                        step='0.5'
                        value={horasTrabajadas}
                        onValueChange={setHorasTrabajadas}
                        className='h-9 font-mono tabular-nums'
                      />
                    </div>
                  ) : (
                    <div className='flex flex-col gap-1'>
                      <Label className='text-xs'>Días trabajados</Label>
                      <NumericInput
                        min={0}
                        max={30}
                        integer
                        value={diasTrabajados}
                        onValueChange={setDiasTrabajados}
                        className='h-9 font-mono tabular-nums'
                      />
                    </div>
                  )}
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Feriados pagos</Label>
                    <NumericInput
                      min={0}
                      max={15}
                      step='0.5'
                      value={feriadosTrabajados}
                      onValueChange={setFeriadosTrabajados}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                  {esJornalHora && (
                    <div className='flex flex-col gap-1'>
                      <Label className='text-xs'>Hs / día feriado</Label>
                      <NumericInput
                        min={1}
                        max={12}
                        step='0.5'
                        value={horasPorDia}
                        onValueChange={setHorasPorDia}
                        className='h-9 font-mono tabular-nums'
                      />
                    </div>
                  )}
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Hs Extras 50%</Label>
                    <NumericInput
                      min={0}
                      step='0.5'
                      value={horasExtras50}
                      onValueChange={setHorasExtras50}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Hs Extras 100%</Label>
                    <NumericInput
                      min={0}
                      step='0.5'
                      value={horasExtras100}
                      onValueChange={setHorasExtras100}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Días enfermedad</Label>
                    <NumericInput
                      min={0}
                      max={30}
                      integer
                      value={diasEnfermedad}
                      onValueChange={setDiasEnfermedad}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                  <div className='flex flex-col gap-1'>
                    <Label className='text-xs'>Faltas injustif.</Label>
                    <NumericInput
                      min={0}
                      max={30}
                      integer
                      value={diasInasistencia}
                      onValueChange={setDiasInasistencia}
                      className='h-9 font-mono tabular-nums'
                    />
                  </div>
                </div>

                {(tipoLiquidacion === 'MENSUAL' ||
                  tipoLiquidacion === 'QUINCENA_1' ||
                  tipoLiquidacion === 'QUINCENA_2') && (
                  <div className='mt-3 flex flex-col gap-3 border-t pt-3'>
                    <div className='grid gap-3 sm:grid-cols-3 lg:grid-cols-4'>
                      <div className='flex flex-col gap-1'>
                        <Label className='text-xs'>
                          Días de Vacaciones (0 = no incluye)
                        </Label>
                        <NumericInput
                          min={0}
                          max={45}
                          integer
                          value={diasVacaciones}
                          onValueChange={setDiasVacaciones}
                          className='h-9 font-mono tabular-nums'
                        />
                      </div>
                      <div className='flex items-end pb-1.5'>
                        <div className='flex items-center gap-2'>
                          <Switch
                            checked={incluirSac}
                            onCheckedChange={setIncluirSac}
                            id='incluir-sac'
                          />
                          <Label htmlFor='incluir-sac' className='text-xs font-medium'>
                            Incluir SAC (Aguinaldo)
                          </Label>
                        </div>
                      </div>
                      {incluirSac && (
                        <>
                          <div className='flex flex-col gap-1'>
                            <Label className='text-xs'>Mejor Remuneración Semestre ($)</Label>
                            <NumericInput
                              min={0}
                              step='0.01'
                              value={mejorRemuneracionSemestre}
                              onValueChange={setMejorRemuneracionSemestre}
                              className='h-9 font-mono tabular-nums'
                            />
                          </div>
                          <div className='flex flex-col gap-1'>
                            <Label className='text-xs'>Días semestre (máx. 180)</Label>
                            <NumericInput
                              min={1}
                              max={180}
                              integer
                              value={diasSemestre}
                              onValueChange={setDiasSemestre}
                              className='h-9 font-mono tabular-nums'
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {tipoLiquidacion === 'FINAL' && (
                  <div className='mt-3 grid gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4'>
                    <div className='flex items-center gap-2'>
                      <Switch
                        checked={conIndemnizacionAntiguedad}
                        onCheckedChange={setConIndemnizacionAntiguedad}
                        id='indem-245'
                      />
                      <Label htmlFor='indem-245' className='text-xs'>
                        Indemn. Antig. (Art. 245)
                      </Label>
                    </div>
                    <div className='flex items-center gap-2'>
                      <Switch
                        checked={conPreaviso}
                        onCheckedChange={setConPreaviso}
                        id='preaviso-232'
                      />
                      <Label htmlFor='preaviso-232' className='text-xs'>
                        Preaviso (Art. 232)
                      </Label>
                    </div>
                    <div className='flex items-center gap-2'>
                      <Switch
                        checked={incluirSacProporcional}
                        onCheckedChange={setIncluirSacProporcional}
                        id='sac-prop'
                      />
                      <Label htmlFor='sac-prop' className='text-xs'>
                        SAC Proporcional
                      </Label>
                    </div>
                    <div className='flex flex-col gap-1'>
                      <Label className='text-xs'>Vacaciones No Gozadas (días)</Label>
                      <NumericInput
                        min={0}
                        max={45}
                        step='0.5'
                        value={diasVacacionesNoGozadas}
                        onValueChange={setDiasVacacionesNoGozadas}
                        className='h-8 font-mono tabular-nums'
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className='mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3'>
              <div className='flex flex-wrap items-center gap-5'>
                <div className='flex items-center gap-2'>
                  <Switch
                    checked={pierdePresentismo}
                    onCheckedChange={setPierdePresentismo}
                    id='pierde-presentismo'
                  />
                  <Label htmlFor='pierde-presentismo' className='text-xs font-medium'>
                    Pierde Presentismo
                  </Label>
                </div>
                <div className='flex items-center gap-2'>
                  <Switch
                    checked={redondearNeto}
                    onCheckedChange={setRedondearNeto}
                    id='redondear-neto'
                  />
                  <Label htmlFor='redondear-neto' className='text-xs font-medium'>
                    Redondear Neto al entero
                  </Label>
                </div>
              </div>
              <span className='text-muted-foreground text-xs'>
                Licencia por enfermedad (Art. 208 LCT) mantiene el presentismo.
              </span>
            </div>
          </div>

          {/* 2. Conceptos adicionales personalizados */}
          <div className='rounded-md border p-4'>
            <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
              <h3 className='text-sm font-semibold'>
                2. Conceptos de la Empresa y Adicionales
              </h3>
              <div className='flex flex-wrap gap-1.5'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => addConcepto('REMUNERATIVO', 'Premio por desempeño', 50000)}
                >
                  + Premio (Rem.)
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => addConcepto('NO_REMUNERATIVO', 'Gratificación extraordinaria', 30000)}
                >
                  + Bono (No Rem.)
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => addConcepto('DESCUENTO', 'Adelanto de sueldo', 50000)}
                >
                  + Adelanto (Desc.)
                </Button>
              </div>
            </div>

            {empresaConceptosState.length > 0 && (
              <div className='mb-3 rounded-md border'>
                <div className='bg-muted/30 border-b px-3 py-1.5 text-xs font-semibold'>
                  Conceptos pre-cargados de {empresa.razonSocial}
                </div>
                <div className='divide-y'>
                  {empresaConceptosState.map((ce) => (
                    <div
                      key={ce.id}
                      className='flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs'
                    >
                      <div className='flex items-center gap-2.5'>
                        <Switch
                          checked={ce.incluido}
                          onCheckedChange={(checked) =>
                            setEmpresaConceptosState((prev) =>
                              prev.map((item) =>
                                item.id === ce.id ? { ...item, incluido: checked } : item
                              )
                            )
                          }
                        />
                        <Badge
                          variant={
                            ce.tipo === 'REMUNERATIVO'
                              ? 'default'
                              : ce.tipo === 'NO_REMUNERATIVO'
                                ? 'outline'
                                : 'secondary'
                          }
                        >
                          {ce.tipo === 'REMUNERATIVO'
                            ? 'Remunerativo'
                            : ce.tipo === 'NO_REMUNERATIVO'
                              ? 'No Remun.'
                              : ce.tipo === 'CONTRIBUCION_PATRONAL'
                                ? 'Contrib. Patronal'
                                : 'Descuento'}
                        </Badge>
                        <span className={!ce.incluido ? 'text-muted-foreground line-through' : 'font-medium'}>
                          {ce.nombre}
                        </span>
                      </div>
                      <div className='flex flex-wrap items-center gap-2'>
                        {ce.tipo === 'NO_REMUNERATIVO' && ce.incluido && (
                          <div className='flex flex-wrap items-center gap-2.5 pr-1 text-[11px]'>
                            <label className='flex cursor-pointer items-center gap-1'>
                              <input
                                type='checkbox'
                                checked={Boolean(ce.descuentaObraSocial)}
                                onChange={(e) =>
                                  setEmpresaConceptosState((prev) =>
                                    prev.map((item) =>
                                      item.id === ce.id
                                        ? { ...item, descuentaObraSocial: e.target.checked }
                                        : item
                                    )
                                  )
                                }
                              />
                              <span>Obra Social</span>
                            </label>
                            <label className='flex cursor-pointer items-center gap-1'>
                              <input
                                type='checkbox'
                                checked={Boolean(ce.descuentaSindicato)}
                                onChange={(e) =>
                                  setEmpresaConceptosState((prev) =>
                                    prev.map((item) =>
                                      item.id === ce.id
                                        ? { ...item, descuentaSindicato: e.target.checked }
                                        : item
                                    )
                                  )
                                }
                              />
                              <span>Sindicato</span>
                            </label>
                            <label className='flex cursor-pointer items-center gap-1'>
                              <input
                                type='checkbox'
                                checked={Boolean(ce.descuentaFaecys)}
                                onChange={(e) =>
                                  setEmpresaConceptosState((prev) =>
                                    prev.map((item) =>
                                      item.id === ce.id
                                        ? { ...item, descuentaFaecys: e.target.checked }
                                        : item
                                    )
                                  )
                                }
                              />
                              <span>FAECyS</span>
                            </label>
                            {descuentosDinamicos.map((d) => (
                              <label key={d.id} className='flex cursor-pointer items-center gap-1'>
                                <input
                                  type='checkbox'
                                  checked={(ce.descuentosAplicables ?? []).includes(d.id)}
                                  onChange={(e) =>
                                    setEmpresaConceptosState((prev) =>
                                      prev.map((item) => {
                                        if (item.id !== ce.id) return item;
                                        const cur = item.descuentosAplicables ?? [];
                                        return {
                                          ...item,
                                          descuentosAplicables: e.target.checked
                                            ? [...cur, d.id]
                                            : cur.filter((id) => id !== d.id)
                                        };
                                      })
                                    )
                                  }
                                />
                                <span>{d.nombre}</span>
                              </label>
                            ))}
                          </div>
                        )}
                        <span className='text-muted-foreground text-[11px]'>
                          {ce.modoCalculo === 'MONTO_FIJO' ? '$' : '%'}
                        </span>
                        <NumericInput
                          min={0}
                          step='0.01'
                          disabled={!ce.incluido}
                          value={ce.valor}
                          onValueChange={(v) =>
                            setEmpresaConceptosState((prev) =>
                              prev.map((item) =>
                                item.id === ce.id ? { ...item, valor: v } : item
                              )
                            )
                          }
                          className='h-7 w-28 text-right font-mono tabular-nums'
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className='grid gap-2 sm:grid-cols-[160px_1fr_110px_130px_auto]'>
              <Select
                value={nuevoTipo}
                onValueChange={(v) => setNuevoTipo((v as ConceptoExtraTipo) ?? 'REMUNERATIVO')}
              >
                <SelectTrigger className='h-9'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='REMUNERATIVO'>Remunerativo</SelectItem>
                  <SelectItem value='NO_REMUNERATIVO'>No Remunerativo</SelectItem>
                  <SelectItem value='DESCUENTO'>Descuento</SelectItem>
                </SelectContent>
              </Select>
              <Input
                placeholder='Descripción (ej. Comisión ventas)'
                value={nuevaDesc}
                onChange={(e) => setNuevaDesc(e.target.value)}
                className='h-9'
              />
              <Input
                placeholder='Cant. (opc.)'
                value={nuevaCant}
                onChange={(e) => setNuevaCant(e.target.value)}
                className='h-9'
              />
              <Input
                type='number'
                min='0'
                step='0.01'
                placeholder='Monto $'
                value={nuevoMonto}
                onChange={(e) => setNuevoMonto(e.target.value)}
                className='h-9 text-right font-mono tabular-nums'
              />
              <Button type='button' variant='secondary' onClick={handleAddCustom} className='h-9'>
                Agregar
              </Button>
            </div>

            {nuevoTipo === 'NO_REMUNERATIVO' && (
              <div className='bg-muted/30 mt-2 flex flex-wrap items-center gap-4 rounded-md border px-3 py-2 text-xs'>
                <span className='text-muted-foreground font-medium'>
                  Descuentos aplicables a este No Remunerativo (opcional):
                </span>
                <label className='flex cursor-pointer items-center gap-1.5'>
                  <input
                    type='checkbox'
                    checked={nuevoDescOS}
                    onChange={(e) => setNuevoDescOS(e.target.checked)}
                  />
                  <span>Obra Social (3%)</span>
                </label>
                <label className='flex cursor-pointer items-center gap-1.5'>
                  <input
                    type='checkbox'
                    checked={nuevoDescSind}
                    onChange={(e) => setNuevoDescSind(e.target.checked)}
                  />
                  <span>Sindicato</span>
                </label>
                <label className='flex cursor-pointer items-center gap-1.5'>
                  <input
                    type='checkbox'
                    checked={nuevoDescFaecys}
                    onChange={(e) => setNuevoDescFaecys(e.target.checked)}
                  />
                  <span>FAECyS (0,5%)</span>
                </label>
                {descuentosDinamicos.map((d) => (
                  <label key={d.id} className='flex cursor-pointer items-center gap-1.5'>
                    <input
                      type='checkbox'
                      checked={nuevoDescsDinamicos.includes(d.id)}
                      onChange={(e) =>
                        setNuevoDescsDinamicos((prev) =>
                          e.target.checked
                            ? [...prev, d.id]
                            : prev.filter((id) => id !== d.id)
                        )
                      }
                    />
                    <span>{d.nombre}</span>
                  </label>
                ))}
              </div>
            )}

            {conceptosExtra.length > 0 && (
              <div className='mt-3 divide-y rounded-md border'>
                {conceptosExtra.map((c) => (
                  <div
                    key={c.id}
                    className='flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs'
                  >
                    <div className='flex items-center gap-2'>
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
                            : 'Descuento'}
                      </Badge>
                      <span className='font-medium'>{c.descripcion}</span>
                      {c.cantidad && (
                        <span className='text-muted-foreground'>({c.cantidad})</span>
                      )}
                    </div>
                    <div className='flex flex-wrap items-center gap-2'>
                      {c.tipo === 'NO_REMUNERATIVO' && (
                        <div className='flex flex-wrap items-center gap-2.5 pr-1 text-[11px]'>
                          <label className='flex cursor-pointer items-center gap-1'>
                            <input
                              type='checkbox'
                              checked={Boolean(c.descuentaObraSocial)}
                              onChange={(e) =>
                                handleToggleExtraDeduction(
                                  c.id,
                                  'descuentaObraSocial',
                                  e.target.checked
                                )
                              }
                            />
                            <span>Obra Social</span>
                          </label>
                          <label className='flex cursor-pointer items-center gap-1'>
                            <input
                              type='checkbox'
                              checked={Boolean(c.descuentaSindicato)}
                              onChange={(e) =>
                                handleToggleExtraDeduction(
                                  c.id,
                                  'descuentaSindicato',
                                  e.target.checked
                                )
                              }
                            />
                            <span>Sindicato</span>
                          </label>
                          <label className='flex cursor-pointer items-center gap-1'>
                            <input
                              type='checkbox'
                              checked={Boolean(c.descuentaFaecys)}
                              onChange={(e) =>
                                handleToggleExtraDeduction(
                                  c.id,
                                  'descuentaFaecys',
                                  e.target.checked
                                )
                              }
                            />
                            <span>FAECyS</span>
                          </label>
                          {descuentosDinamicos.map((d) => (
                            <label key={d.id} className='flex cursor-pointer items-center gap-1'>
                              <input
                                type='checkbox'
                                checked={(c.descuentosAplicables ?? []).includes(d.id)}
                                onChange={(e) =>
                                  handleToggleExtraDynamicDeduction(
                                    c.id,
                                    d.id,
                                    e.target.checked
                                  )
                                }
                              />
                              <span>{d.nombre}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      <NumericInput
                        min={0}
                        step='0.01'
                        value={c.monto}
                        onValueChange={(v) => handleUpdateExtraMonto(c.id, v)}
                        className='h-7 w-28 text-right font-mono tabular-nums'
                      />
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() => handleRemoveExtra(c.id)}
                      >
                        Quitar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Desglose en vivo separado estrictamente */}
          <div className='grid gap-4 md:grid-cols-2'>
            <div className='flex flex-col gap-3'>
              <PreviewBlock
                title='Haberes Remunerativos'
                subtitle='Base para SIPA (11%), PAMI (3%), Obra Social (3%) y Sindicato'
                items={preview.detalle.remunerativos.items}
                total={preview.totalRemunerativo}
              />
              <PreviewBlock
                title='Haberes No Remunerativos'
                subtitle='Exentos de SIPA/PAMI; descuentos opcionales según cada concepto'
                items={preview.detalle.noRemunerativos.items}
                total={preview.totalNoRemunerativo}
              />
            </div>

            <div className='flex flex-col gap-3'>
              <PreviewBlock
                title='Descuentos al Trabajador'
                subtitle='Retenciones legales, sindicales y conceptos personalizados'
                items={preview.detalle.descuentos.items}
                total={preview.totalDescuentos}
              />

              <div className='bg-muted/40 flex flex-col gap-2 rounded-md border p-3 text-sm'>
                <div className='flex items-center justify-between font-semibold'>
                  <span>SUELDO NETO A COBRAR</span>
                  <span className='font-mono text-base tabular-nums'>
                    {formatARS(preview.sueldoNeto)}
                  </span>
                </div>
                <div className='text-muted-foreground flex items-center justify-between border-t pt-2 text-xs'>
                  <span>Contribuciones Patronales</span>
                  <span className='font-mono tabular-nums'>
                    {formatARS(preview.detalle.contribuciones.subTotal)}
                  </span>
                </div>
                <div className='flex items-center justify-between text-xs font-semibold'>
                  <span>COSTO TOTAL EMPLEADOR</span>
                  <span className='font-mono tabular-nums'>
                    {formatARS(preview.costoTotalEmpleador)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Observaciones / Registro */}
          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='observaciones-liq' className='text-xs font-semibold'>
              Observaciones / Registro de Novedades del Mes
            </Label>
            <Textarea
              id='observaciones-liq'
              rows={2}
              placeholder='Ej. Trabajó feriado 25/05, presentó certificado médico por 2 días, adelanto otorgado el 15...'
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type='submit' disabled={isPending}>
              {isPending ? 'Emitiendo...' : 'Confirmar y Emitir Recibo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PreviewBlock({
  title,
  subtitle,
  items,
  total
}: {
  title: string;
  subtitle: string;
  items: Array<{
    codigo: string;
    descripcion: string;
    base?: number;
    unidad?: string;
    cantidad?: string;
    monto: number;
  }>;
  total: number;
}) {
  return (
    <div className='rounded-md border'>
      <div className='bg-muted/30 border-b px-3 py-2'>
        <div className='flex items-center justify-between text-xs font-semibold'>
          <span>{title}</span>
          <span className='font-mono tabular-nums'>{formatARS(total)}</span>
        </div>
        <div className='text-muted-foreground text-[11px]'>{subtitle}</div>
      </div>
      <div className='bg-muted/15 text-muted-foreground grid grid-cols-[1fr_84px_56px_88px] gap-1 border-b px-3 py-1 text-[10px] font-semibold uppercase'>
        <span>Concepto</span>
        <span className='text-right'>Base</span>
        <span className='text-right'>Unidad</span>
        <span className='text-right'>Monto</span>
      </div>
      <div className='divide-y'>
        {items.length === 0 ? (
          <div className='text-muted-foreground px-3 py-2 text-xs'>Sin conceptos</div>
        ) : (
          items.map((item) => (
            <div
              key={item.codigo}
              className='grid grid-cols-[1fr_84px_56px_88px] items-center gap-1 px-3 py-1.5 text-xs'
            >
              <span className='truncate' title={item.descripcion}>
                {item.descripcion}
              </span>
              <span className='text-muted-foreground text-right font-mono text-[11px] tabular-nums'>
                {typeof item.base === 'number' ? formatARS(item.base) : '-'}
              </span>
              <span className='text-muted-foreground text-right font-mono text-[11px] tabular-nums'>
                {item.unidad ?? item.cantidad ?? '-'}
              </span>
              <span className='text-right font-mono font-medium tabular-nums'>
                {formatARS(item.monto)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
