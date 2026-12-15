'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import {
  conceptoEmpresaSchema,
  empleadoSchema,
  empresaSchema,
  type ConceptoEmpresaFormValues,
  type EmpleadoFormValues,
  type EmpresaFormValues
} from './schemas';

export interface EmpresaDTO {
  id: string;
  razonSocial: string;
  cuit: string;
  direccion: string;
  provincia: string;
  convenioNombre: string;
  nombreSindicato: string;
  porcentajeSindicato: number;
  porcentajeSindicatoNoAfiliado: number;
  porcentajeFaecys: number;
  nombrePresentismo: string;
  porcentajePresentismo: number;
  seguroVidaModo: 'GLOBAL' | 'FIJO' | 'PORCENTAJE' | 'NINGUNO';
  seguroVidaValor: number;
  seguroVidaEnQuincena1: boolean;
  seguroVidaEnQuincena2: boolean;
  alicuotaArt: number;
  pagaSeguroVidaObligatorio: boolean;
  pagaSeguroVidaCCT: boolean;
  pagaSeguroRetiro: boolean;
  pagaInacap: boolean;
  pagaContribucionOsecac: boolean;
  porcentajeContribucionSindical: number;
  aplicaAcuerdosNoRemunerativos: boolean;
  activa: boolean;
  _count?: {
    empleados: number;
    liquidaciones: number;
  };
}

export interface EmpleadoDTO {
  id: string;
  empresaId: string;
  legajo: string;
  nombre: string;
  apellido: string;
  cuil: string;
  dni: string;
  sexo: string;
  domicilio: string;
  fechaNacimiento: string;
  nacionalidad: string;
  fechaIngreso: string;
  fechaEgreso: string;
  categoria: string;
  cargo: string;
  modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
  sueldoBasico: number;
  banco: string;
  cbu: string;
  afiliadoSindicato: boolean;
  activo: boolean;
}

export interface ConceptoEmpresaDTO {
  id: string;
  empresaId: string;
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

function mapEmpresa(e: {
  id: string;
  razonSocial: string;
  cuit: string;
  direccion: string;
  provincia: string;
  convenioNombre: string;
  nombreSindicato: string;
  porcentajeSindicato: unknown;
  porcentajeSindicatoNoAfiliado: unknown;
  porcentajeFaecys: unknown;
  nombrePresentismo: string;
  porcentajePresentismo: unknown;
  seguroVidaModo: 'GLOBAL' | 'FIJO' | 'PORCENTAJE' | 'NINGUNO';
  seguroVidaValor: unknown;
  seguroVidaEnQuincena1: boolean;
  seguroVidaEnQuincena2: boolean;
  alicuotaArt: unknown;
  pagaSeguroVidaObligatorio: boolean;
  pagaSeguroVidaCCT: boolean;
  pagaSeguroRetiro: boolean;
  pagaInacap: boolean;
  pagaContribucionOsecac: boolean;
  porcentajeContribucionSindical: unknown;
  aplicaAcuerdosNoRemunerativos: boolean;
  activa: boolean;
  _count?: { empleados: number; liquidaciones: number };
}): EmpresaDTO {
  return {
    id: e.id,
    razonSocial: e.razonSocial,
    cuit: e.cuit,
    direccion: e.direccion,
    provincia: e.provincia,
    convenioNombre: e.convenioNombre,
    nombreSindicato: e.nombreSindicato,
    porcentajeSindicato: Number(e.porcentajeSindicato),
    porcentajeSindicatoNoAfiliado: Number(e.porcentajeSindicatoNoAfiliado),
    porcentajeFaecys: Number(e.porcentajeFaecys),
    nombrePresentismo: e.nombrePresentismo,
    porcentajePresentismo: Number(e.porcentajePresentismo),
    seguroVidaModo: e.seguroVidaModo,
    seguroVidaValor: Number(e.seguroVidaValor),
    seguroVidaEnQuincena1: e.seguroVidaEnQuincena1,
    seguroVidaEnQuincena2: e.seguroVidaEnQuincena2,
    alicuotaArt: Number(e.alicuotaArt),
    pagaSeguroVidaObligatorio: e.pagaSeguroVidaObligatorio,
    pagaSeguroVidaCCT: e.pagaSeguroVidaCCT,
    pagaSeguroRetiro: e.pagaSeguroRetiro,
    pagaInacap: e.pagaInacap,
    pagaContribucionOsecac: e.pagaContribucionOsecac,
    porcentajeContribucionSindical: Number(e.porcentajeContribucionSindical),
    aplicaAcuerdosNoRemunerativos: e.aplicaAcuerdosNoRemunerativos,
    activa: e.activa,
    _count: e._count
  };
}

export async function getEmpresas(): Promise<EmpresaDTO[]> {
  const { userId } = await auth.protect();
  const rows = await db.empresa.findMany({
    where: { userId },
    orderBy: [{ activa: 'desc' }, { razonSocial: 'asc' }],
    include: {
      _count: {
        select: { empleados: { where: { activo: true } }, liquidaciones: true }
      }
    }
  });
  return rows.map(mapEmpresa);
}

export async function getEmpresaDetalle(id: string): Promise<{
  empresa: EmpresaDTO | null;
  empleados: EmpleadoDTO[];
  conceptos: ConceptoEmpresaDTO[];
  descuentosGlobales: Array<{ id: string; nombre: string }>;
}> {
  const { userId } = await auth.protect();
  const [row, globalesDesc] = await Promise.all([
    db.empresa.findFirst({
      where: { id, userId },
      include: {
        empleados: {
          where: { userId },
          orderBy: [{ activo: 'desc' }, { apellido: 'asc' }, { nombre: 'asc' }]
        },
        conceptos: {
          where: { userId },
          orderBy: [{ activo: 'desc' }, { tipo: 'asc' }, { nombre: 'asc' }]
        }
      }
    }),
    db.conceptoGlobal.findMany({
      where: {
        userId,
        tipo: 'DESCUENTO',
        activo: true,
        modoCalculo: { not: 'MONTO_FIJO' }
      },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true }
    })
  ]);

  if (!row) {
    return { empresa: null, empleados: [], conceptos: [], descuentosGlobales: [] };
  }

  return {
    empresa: mapEmpresa(row),
    empleados: row.empleados.map((emp) => ({
      id: emp.id,
      empresaId: emp.empresaId,
      legajo: emp.legajo,
      nombre: emp.nombre,
      apellido: emp.apellido,
      cuil: emp.cuil,
      dni: emp.dni,
      sexo: emp.sexo,
      domicilio: emp.domicilio,
      fechaNacimiento: emp.fechaNacimiento ? emp.fechaNacimiento.toISOString().slice(0, 10) : '',
      nacionalidad: emp.nacionalidad,
      fechaIngreso: emp.fechaIngreso.toISOString().slice(0, 10),
      fechaEgreso: emp.fechaEgreso ? emp.fechaEgreso.toISOString().slice(0, 10) : '',
      categoria: emp.categoria,
      cargo: emp.cargo,
      modalidadPago: emp.modalidadPago,
      sueldoBasico: Number(emp.sueldoBasico),
      banco: emp.banco,
      cbu: emp.cbu,
      afiliadoSindicato: emp.afiliadoSindicato,
      activo: emp.activo
    })),
    conceptos: row.conceptos.map((c) => ({
      id: c.id,
      empresaId: c.empresaId,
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
    })),
    descuentosGlobales: globalesDesc.map((g) => ({
      id: `GLOBAL_${g.id}`,
      nombre: `${g.nombre} (General)`
    }))
  };
}

export async function createEmpresa(
  input: EmpresaFormValues
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const { userId } = await auth.protect();
  const parsed = empresaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  try {
    const created = await db.empresa.create({
      data: {
        ...parsed.data,
        userId,
        porcentajeSindicato: parsed.data.porcentajeSindicato / 100,
        porcentajeSindicatoNoAfiliado: parsed.data.porcentajeSindicatoNoAfiliado / 100,
        porcentajeFaecys: parsed.data.porcentajeFaecys / 100,
        porcentajePresentismo: parsed.data.porcentajePresentismo / 100,
        seguroVidaValor:
          parsed.data.seguroVidaModo === 'PORCENTAJE'
            ? parsed.data.seguroVidaValor / 100
            : parsed.data.seguroVidaValor,
        porcentajeContribucionSindical: parsed.data.porcentajeContribucionSindical / 100,
        alicuotaArt: parsed.data.alicuotaArt / 100
      }
    });
    revalidatePath('/dashboard/empresas');
    revalidatePath('/dashboard');
    return { ok: true, id: created.id };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.includes('Unique')
          ? 'Ya tenés una empresa registrada con ese CUIT.'
          : 'Error al crear la empresa.'
    };
  }
}

export async function updateEmpresa(
  id: string,
  input: EmpresaFormValues
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();
  const parsed = empresaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  try {
    const res = await db.empresa.updateMany({
      where: { id, userId },
      data: {
        ...parsed.data,
        porcentajeSindicato: parsed.data.porcentajeSindicato / 100,
        porcentajeSindicatoNoAfiliado: parsed.data.porcentajeSindicatoNoAfiliado / 100,
        porcentajeFaecys: parsed.data.porcentajeFaecys / 100,
        porcentajePresentismo: parsed.data.porcentajePresentismo / 100,
        seguroVidaValor:
          parsed.data.seguroVidaModo === 'PORCENTAJE'
            ? parsed.data.seguroVidaValor / 100
            : parsed.data.seguroVidaValor,
        porcentajeContribucionSindical: parsed.data.porcentajeContribucionSindical / 100,
        alicuotaArt: parsed.data.alicuotaArt / 100
      }
    });
    if (res.count === 0) {
      return { ok: false, error: 'Empresa no encontrada.' };
    }
    revalidatePath('/dashboard/empresas');
    revalidatePath(`/dashboard/empresas/${id}`);
    revalidatePath('/dashboard');
    return { ok: true };
  } catch {
    return { ok: false, error: 'Error al actualizar la empresa.' };
  }
}

export async function upsertEmpleado(
  id: string | null,
  input: EmpleadoFormValues
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();
  const parsed = empleadoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  const empresa = await db.empresa.findFirst({
    where: { id: parsed.data.empresaId, userId },
    select: { id: true }
  });
  if (!empresa) {
    return { ok: false, error: 'Empresa no autorizada.' };
  }

  const data = {
    userId,
    empresaId: parsed.data.empresaId,
    legajo: parsed.data.legajo,
    nombre: parsed.data.nombre,
    apellido: parsed.data.apellido,
    cuil: parsed.data.cuil,
    dni: parsed.data.dni,
    sexo: parsed.data.sexo,
    domicilio: parsed.data.domicilio,
    fechaNacimiento: parsed.data.fechaNacimiento
      ? new Date(`${parsed.data.fechaNacimiento}T00:00:00.000Z`)
      : null,
    nacionalidad: parsed.data.nacionalidad || 'Argentina',
    fechaIngreso: new Date(`${parsed.data.fechaIngreso}T00:00:00.000Z`),
    fechaEgreso: parsed.data.fechaEgreso
      ? new Date(`${parsed.data.fechaEgreso}T00:00:00.000Z`)
      : null,
    categoria: parsed.data.categoria,
    cargo: parsed.data.cargo,
    modalidadPago: parsed.data.modalidadPago,
    sueldoBasico: parsed.data.sueldoBasico,
    banco: parsed.data.banco,
    cbu: parsed.data.cbu,
    afiliadoSindicato: parsed.data.afiliadoSindicato,
    activo: parsed.data.activo
  };

  try {
    if (id) {
      const updated = await db.empleado.updateMany({
        where: { id, userId, empresaId: parsed.data.empresaId },
        data
      });
      if (updated.count === 0) {
        return { ok: false, error: 'Empleado no encontrado.' };
      }
    } else {
      await db.empleado.create({ data });
    }
    revalidatePath(`/dashboard/empresas/${parsed.data.empresaId}`);
    revalidatePath('/dashboard/empresas');
    revalidatePath('/dashboard');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message.includes('Unique')
          ? 'Ya existe un empleado con ese legajo en esta empresa.'
          : 'Error al guardar el empleado.'
    };
  }
}

export async function deleteEmpleado(
  id: string,
  empresaId: string
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();
  try {
    await db.empleado.deleteMany({ where: { id, empresaId, userId } });
    revalidatePath(`/dashboard/empresas/${empresaId}`);
    revalidatePath('/dashboard/empresas');
    return { ok: true };
  } catch {
    return { ok: false, error: 'No se pudo eliminar el empleado.' };
  }
}

export async function upsertConceptoEmpresa(
  id: string | null,
  input: ConceptoEmpresaFormValues
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await auth.protect();
  const parsed = conceptoEmpresaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' };
  }

  const empresa = await db.empresa.findFirst({
    where: { id: parsed.data.empresaId, userId },
    select: { id: true }
  });
  if (!empresa) {
    return { ok: false, error: 'Empresa no autorizada.' };
  }

  const data = {
    userId,
    empresaId: parsed.data.empresaId,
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
    await db.conceptoEmpresa.updateMany({
      where: { id, userId, empresaId: parsed.data.empresaId },
      data
    });
  } else {
    await db.conceptoEmpresa.create({ data });
  }

  revalidatePath(`/dashboard/empresas/${parsed.data.empresaId}`);
  revalidatePath('/dashboard/liquidaciones');
  return { ok: true };
}

export async function deleteConceptoEmpresa(
  id: string,
  empresaId: string
): Promise<{ ok: boolean }> {
  const { userId } = await auth.protect();
  await db.conceptoEmpresa.deleteMany({ where: { id, empresaId, userId } });
  revalidatePath(`/dashboard/empresas/${empresaId}`);
  revalidatePath('/dashboard/liquidaciones');
  return { ok: true };
}

export interface ActualizacionMasivaInput {
  alcance: 'GLOBAL' | 'EMPRESA';
  empresaId?: string;
  modalidad: 'TODAS' | 'MENSUAL' | 'JORNAL_HORA';
  categoria?: string;
  modo: 'PORCENTAJE' | 'MONTO_FIJO';
  valor: number;
  soloActivos?: boolean;
}

export async function actualizarSueldosMasivo(
  input: ActualizacionMasivaInput
): Promise<{ ok: boolean; count?: number; error?: string }> {
  const { userId } = await auth.protect();

  if (input.alcance === 'EMPRESA' && !input.empresaId) {
    return { ok: false, error: 'Seleccioná una empresa.' };
  }
  if (!Number.isFinite(input.valor)) {
    return { ok: false, error: 'Ingresá un valor numérico válido.' };
  }
  if (input.modo === 'MONTO_FIJO' && input.valor <= 0) {
    return { ok: false, error: 'El sueldo o valor hora debe ser mayor a 0.' };
  }

  const categoriaClean = input.categoria?.trim();

  const empleados = await db.empleado.findMany({
    where: {
      userId,
      ...(input.alcance === 'EMPRESA' && input.empresaId
        ? { empresaId: input.empresaId }
        : {}),
      ...(input.modalidad !== 'TODAS' ? { modalidadPago: input.modalidad } : {}),
      ...(categoriaClean && categoriaClean !== 'TODAS'
        ? { categoria: categoriaClean }
        : {}),
      ...(input.soloActivos !== false ? { activo: true } : {})
    },
    select: { id: true, sueldoBasico: true }
  });

  if (empleados.length === 0) {
    return { ok: false, error: 'No se encontraron empleados que coincidan con ese filtro.' };
  }

  await db.$transaction(
    empleados.map((emp) => {
      const actual = Number(emp.sueldoBasico);
      const nuevo =
        input.modo === 'PORCENTAJE'
          ? Math.max(0.01, Math.round(actual * (1 + input.valor / 100) * 100) / 100)
          : Math.round(input.valor * 100) / 100;
      return db.empleado.update({
        where: { id: emp.id },
        data: { sueldoBasico: nuevo }
      });
    })
  );

  revalidatePath('/dashboard/empresas');
  if (input.empresaId) {
    revalidatePath(`/dashboard/empresas/${input.empresaId}`);
  }
  revalidatePath('/dashboard/liquidaciones');
  revalidatePath('/dashboard');

  return { ok: true, count: empleados.length };
}

export interface EmpleadoSueldoRow {
  id: string;
  empresaId: string;
  empresaNombre: string;
  legajo: string;
  nombreCompleto: string;
  categoria: string;
  modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
  sueldoBasico: number;
}

export async function getEmpleadosParaEdicionMasiva(
  empresaId?: string
): Promise<EmpleadoSueldoRow[]> {
  const { userId } = await auth.protect();
  const rows = await db.empleado.findMany({
    where: {
      userId,
      activo: true,
      ...(empresaId ? { empresaId } : {})
    },
    include: { empresa: { select: { razonSocial: true } } },
    orderBy: [{ empresa: { razonSocial: 'asc' } }, { apellido: 'asc' }, { nombre: 'asc' }]
  });

  return rows.map((r) => ({
    id: r.id,
    empresaId: r.empresaId,
    empresaNombre: r.empresa.razonSocial,
    legajo: r.legajo,
    nombreCompleto: `${r.apellido}, ${r.nombre}`,
    categoria: r.categoria,
    modalidadPago: r.modalidadPago,
    sueldoBasico: Number(r.sueldoBasico)
  }));
}

export async function guardarSueldosPlanilla(
  updates: Array<{
    id: string;
    modalidadPago: 'MENSUAL' | 'JORNAL_HORA';
    sueldoBasico: number;
  }>
): Promise<{ ok: boolean; count?: number; error?: string }> {
  const { userId } = await auth.protect();

  const valid = updates.filter(
    (u) => u.id && Number.isFinite(u.sueldoBasico) && u.sueldoBasico > 0
  );
  if (valid.length === 0) {
    return { ok: false, error: 'No hay cambios válidos para guardar.' };
  }

  await db.$transaction(
    valid.map((u) =>
      db.empleado.updateMany({
        where: { id: u.id, userId },
        data: {
          modalidadPago: u.modalidadPago,
          sueldoBasico: Math.round(u.sueldoBasico * 100) / 100
        }
      })
    )
  );

  revalidatePath('/dashboard/empresas');
  revalidatePath('/dashboard/liquidaciones');
  revalidatePath('/dashboard');

  return { ok: true, count: valid.length };
}
