'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { PARAMETROS_GLOBALES_DEFAULTS } from '@/config/payroll-defaults';
import {
  conceptoGlobalSchema,
  updateParametrosSchema,
  type ConceptoGlobalFormValues,
  type UpdateParametrosInput
} from './schemas';

export interface ParametroGlobalDTO {
  id: string;
  clave: string;
  categoria: 'APORTES' | 'CONTRIBUCIONES' | 'MONTOS_FIJOS_CCT' | 'ACUERDOS_NR';
  nombreVisible: string;
  valor: number;
  esPorcentaje: boolean;
  textoEtiqueta: string | null;
}

/**
 * Garantiza que existan los parámetros globales iniciales para la cuenta autenticada.
 */
export async function ensureParametrosGlobales(): Promise<ParametroGlobalDTO[]> {
  const { userId } = await auth.protect();

  const existing = await db.parametroGlobal.findMany({
    where: { userId },
    orderBy: [{ categoria: 'asc' }, { clave: 'asc' }]
  });

  if (existing.length === 0) {
    await db.$transaction(
      PARAMETROS_GLOBALES_DEFAULTS.map((p) =>
        db.parametroGlobal.upsert({
          where: { userId_clave: { userId, clave: p.clave } },
          update: {},
          create: {
            userId,
            clave: p.clave,
            categoria: p.categoria,
            nombreVisible: p.nombreVisible,
            valor: p.valor,
            esPorcentaje: p.esPorcentaje,
            textoEtiqueta: p.textoEtiqueta
          }
        })
      )
    );
  } else {
    // Sincronizar nombres visibles actualizados si quedaron etiquetas viejas
    await Promise.all([
      db.parametroGlobal.updateMany({
        where: { userId, clave: 'MONTO_CONTRIBUCION_OSECAC', nombreVisible: 'Contribución OSECAC' },
        data: { nombreVisible: 'Contribución Sindical (Monto fijo)' }
      }),
      db.parametroGlobal.updateMany({
        where: {
          userId,
          clave: 'SEGURO_VIDA_EMPLEADO',
          nombreVisible: 'Seguro de Vida (Desc. Empleado)'
        },
        data: { nombreVisible: 'Seguro de Vida (Desc. Empleado · modo Global)' }
      })
    ]);
  }

  const rows = await db.parametroGlobal.findMany({
    where: { userId },
    orderBy: [{ categoria: 'asc' }, { clave: 'asc' }]
  });

  return rows.map((r) => ({
    id: r.id,
    clave: r.clave,
    categoria: r.categoria,
    nombreVisible: r.nombreVisible,
    valor: Number(r.valor),
    esPorcentaje: r.esPorcentaje,
    textoEtiqueta: r.textoEtiqueta
  }));
}

export async function updateParametrosGlobales(
  input: UpdateParametrosInput
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();

  const parsed = updateParametrosSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  await db.$transaction(
    parsed.data.items.map((item) =>
      db.parametroGlobal.updateMany({
        where: { id: item.id, userId },
        data: {
          valor: item.esPorcentaje ? item.valor / 100 : item.valor,
          textoEtiqueta: item.textoEtiqueta?.trim() || null
        }
      })
    )
  );

  revalidatePath('/dashboard/parametros');
  revalidatePath('/dashboard/liquidaciones');
  return { ok: true };
}

export interface ConceptoGlobalDTO {
  id: string;
  nombre: string;
  tipo: 'REMUNERATIVO' | 'NO_REMUNERATIVO' | 'DESCUENTO' | 'CONTRIBUCION_PATRONAL';
  modoCalculo: 'MONTO_FIJO' | 'PORCENTAJE_BASICO' | 'PORCENTAJE_REMUNERATIVO';
  valor: number;
  proporcionalDias: boolean;
  generaAdicionales: boolean;
  aplicaQuincena1: boolean;
  aplicaQuincena2: boolean;
  descuentaObraSocial: boolean;
  descuentaSindicato: boolean;
  descuentaFaecys: boolean;
  descuentosAplicables: string[];
  activo: boolean;
}

export async function getConceptosGlobales(): Promise<ConceptoGlobalDTO[]> {
  const { userId } = await auth.protect();
  const rows = await db.conceptoGlobal.findMany({
    where: { userId },
    orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }]
  });
  return rows.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    modoCalculo: c.modoCalculo,
    valor: Number(c.valor),
    proporcionalDias: c.proporcionalDias,
    generaAdicionales: c.generaAdicionales,
    aplicaQuincena1: c.aplicaQuincena1,
    aplicaQuincena2: c.aplicaQuincena2,
    descuentaObraSocial: c.descuentaObraSocial,
    descuentaSindicato: c.descuentaSindicato,
    descuentaFaecys: c.descuentaFaecys,
    descuentosAplicables: c.descuentosAplicables ?? [],
    activo: c.activo
  }));
}

export async function upsertConceptoGlobal(
  id: string | null,
  input: ConceptoGlobalFormValues
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();
  const parsed = conceptoGlobalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  const data = {
    userId,
    nombre: parsed.data.nombre,
    tipo: parsed.data.tipo,
    modoCalculo: parsed.data.modoCalculo,
    valor: parsed.data.valor,
    proporcionalDias: parsed.data.proporcionalDias,
    generaAdicionales: parsed.data.generaAdicionales,
    aplicaQuincena1: parsed.data.aplicaQuincena1,
    aplicaQuincena2: parsed.data.aplicaQuincena2,
    descuentaObraSocial: parsed.data.descuentaObraSocial,
    descuentaSindicato: parsed.data.descuentaSindicato,
    descuentaFaecys: parsed.data.descuentaFaecys,
    descuentosAplicables: parsed.data.descuentosAplicables,
    activo: parsed.data.activo
  };

  if (id) {
    await db.conceptoGlobal.updateMany({ where: { id, userId }, data });
  } else {
    await db.conceptoGlobal.create({ data });
  }

  revalidatePath('/dashboard/parametros');
  revalidatePath('/dashboard/liquidaciones');
  return { ok: true };
}

export async function deleteConceptoGlobal(id: string): Promise<{ ok: boolean }> {
  const { userId } = await auth.protect();
  await db.conceptoGlobal.deleteMany({ where: { id, userId } });
  revalidatePath('/dashboard/parametros');
  revalidatePath('/dashboard/liquidaciones');
  return { ok: true };
}
