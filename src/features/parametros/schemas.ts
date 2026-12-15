import { z } from 'zod';

export const parametroItemSchema = z.object({
  id: z.string().min(1),
  clave: z.string().min(1),
  valor: z.coerce.number().min(0, 'El valor no puede ser negativo'),
  esPorcentaje: z.boolean(),
  textoEtiqueta: z.string().max(120).nullable().optional()
});

export const updateParametrosSchema = z.object({
  items: z.array(parametroItemSchema).min(1)
});

export type UpdateParametrosInput = z.infer<typeof updateParametrosSchema>;

export const conceptoGlobalSchema = z.object({
  nombre: z.string().trim().min(2, 'Ingresá el nombre del concepto'),
  tipo: z.enum(['REMUNERATIVO', 'NO_REMUNERATIVO', 'DESCUENTO', 'CONTRIBUCION_PATRONAL']),
  modoCalculo: z.enum(['MONTO_FIJO', 'PORCENTAJE_BASICO', 'PORCENTAJE_REMUNERATIVO']),
  valor: z.coerce.number().min(0, 'El valor no puede ser negativo'),
  proporcionalDias: z.boolean().default(true),
  generaAdicionales: z.boolean().default(false),
  aplicaQuincena1: z.boolean().default(true),
  aplicaQuincena2: z.boolean().default(true),
  descuentaObraSocial: z.boolean().default(false),
  descuentaSindicato: z.boolean().default(false),
  descuentaFaecys: z.boolean().default(false),
  descuentosAplicables: z.array(z.string()).default([]),
  activo: z.boolean().default(true)
});

export type ConceptoGlobalFormValues = z.infer<typeof conceptoGlobalSchema>;
