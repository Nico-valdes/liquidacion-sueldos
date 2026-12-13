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
