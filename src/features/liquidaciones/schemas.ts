import { z } from 'zod';

export const tipoLiquidacionEnum = z.enum([
  'MENSUAL',
  'QUINCENA_1',
  'QUINCENA_2',
  'SAC',
  'VACACIONES',
  'FINAL'
]);

export const conceptoExtraSchema = z.object({
  id: z.string().min(1),
  tipo: z.enum(['REMUNERATIVO', 'NO_REMUNERATIVO', 'DESCUENTO']),
  descripcion: z.string().trim().min(1, 'Ingresá la descripción del concepto'),
  cantidad: z.string().trim().optional(),
  monto: z.coerce.number().min(0, 'El monto no puede ser negativo'),
  descuentaObraSocial: z.boolean().optional().default(false),
  descuentaSindicato: z.boolean().optional().default(false),
  descuentaFaecys: z.boolean().optional().default(false),
  descuentosAplicables: z.array(z.string()).optional().default([])
});

export const novedadesSchema = z.object({
  horasTrabajadas: z.coerce.number().min(0).max(400).optional(),
  horasPorDia: z.coerce.number().min(1).max(12).optional(),
  feriadosTrabajados: z.coerce.number().min(0).max(15).default(0),
  horasExtras50: z.coerce.number().min(0).max(200).default(0),
  horasExtras100: z.coerce.number().min(0).max(200).default(0),
  diasEnfermedad: z.coerce.number().int().min(0).max(30).default(0),
  diasInasistencia: z.coerce.number().int().min(0).max(30).default(0),
  pierdePresentismo: z.boolean().default(false),
  redondearNeto: z.boolean().default(false),
  observaciones: z.string().max(1000).optional().default(''),
  // SAC
  incluirSac: z.boolean().optional(),
  mejorRemuneracionSemestre: z.coerce.number().min(0).optional(),
  diasSemestre: z.coerce.number().int().min(1).max(180).optional(),
  // Vacaciones
  diasVacaciones: z.coerce.number().int().min(0).max(45).optional(),
  // Liquidación Final
  conIndemnizacionAntiguedad: z.boolean().optional(),
  conPreaviso: z.boolean().optional(),
  diasVacacionesNoGozadas: z.coerce.number().min(0).max(45).optional(),
  incluirSacProporcional: z.boolean().optional()
});

export const conceptoEmpresaOverrideSchema = z.object({
  id: z.string().min(1),
  incluido: z.boolean(),
  valor: z.coerce.number().min(0).optional(),
  descuentaObraSocial: z.boolean().optional(),
  descuentaSindicato: z.boolean().optional(),
  descuentaFaecys: z.boolean().optional(),
  descuentosAplicables: z.array(z.string()).optional()
});

export const emitirLiquidacionIndividualSchema = z.object({
  empresaId: z.string().min(1, 'Seleccioná una empresa'),
  empleadoId: z.string().min(1, 'Seleccioná un empleado'),
  periodo: z.string().regex(/^\d{4}-\d{2}$/, 'El período debe tener formato YYYY-MM'),
  tipoLiquidacion: tipoLiquidacionEnum.default('MENSUAL'),
  fechaPago: z.string().min(1, 'Ingresá la fecha de pago'),
  fechaPagoAportes: z.string().min(1, 'Ingresá la fecha de pago de aportes'),
  diasTrabajados: z.coerce.number().int().min(0).max(30),
  novedades: novedadesSchema,
  conceptosEmpresaOverrides: z.array(conceptoEmpresaOverrideSchema).optional(),
  conceptosExtra: z.array(conceptoExtraSchema).default([])
});

export type EmitirLiquidacionIndividualInput = z.infer<
  typeof emitirLiquidacionIndividualSchema
>;
