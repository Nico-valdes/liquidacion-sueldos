'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { PARAMETROS_GLOBALES_DEFAULTS } from '@/config/payroll-defaults';
import { updateParametrosSchema, type UpdateParametrosInput } from './schemas';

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
