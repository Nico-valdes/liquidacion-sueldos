import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { PARAMETROS_GLOBALES_DEFAULTS } from '../src/config/payroll-defaults';
import { parseEmpresaFolder } from '../src/lib/payroll/dat-parser';
import {
  buildParametrosMap,
  calcularLiquidacion,
  type ConceptoEmpresaRule
} from '../src/lib/payroll/engine';

const prisma = new PrismaClient();

const REALISTIC_PARAM_OVERRIDES: Record<string, { valor: number; textoEtiqueta?: string }> = {
  SUMA_FIJA_FFEP: { valor: 2010 },
  MINIMO_NO_IMPONIBLE_SIPA: { valor: 17003.68 },
  MONTO_SCVO: { valor: 424.62 },
  MONTO_CONTRIBUCION_OSECAC: { valor: 28000 },
  MONTO_INACAP: { valor: 6167.24 },
  MONTO_SEGURO_VIDA_CCT: { valor: 6381 },
  // Los acuerdos NR específicos de Comercio los cargamos por empresa (ConceptoEmpresa)
  ACUERDO_NR_1: { valor: 0 },
  ACUERDO_NR_2: { valor: 0 }
};

function getCurrentPeriodo() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function resolveTargetUserId(): Promise<string> {
  const fromArg = process.argv[2]?.trim();
  if (fromArg) return fromArg;

  const fromEnv = process.env.SEED_USER_ID?.trim();
  if (fromEnv) return fromEnv;

  const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
  if (clerkSecret) {
    try {
      const res = await fetch('https://api.clerk.com/v1/users?limit=1', {
        headers: { Authorization: `Bearer ${clerkSecret}` }
      });
      if (res.ok) {
        const users = (await res.json()) as Array<{ id: string }>;
        if (users[0]?.id) {
          return users[0].id;
        }
      }
    } catch {
      // Fallback abajo
    }
  }

  throw new Error(
    'No se encontró un userId para la seed. Pasalo por argumento (`bun run db:seed user_xxx`) o definí `SEED_USER_ID` en .env.'
  );
}

async function main() {
  const userId = await resolveTargetUserId();
  console.log(`Ejecutando seed real desde informacion/ para usuario: ${userId}`);

  // 1. Parámetros globales actualizados
  const paramRows = [];
  for (const param of PARAMETROS_GLOBALES_DEFAULTS) {
    const override = REALISTIC_PARAM_OVERRIDES[param.clave];
    const row = await prisma.parametroGlobal.upsert({
      where: { userId_clave: { userId, clave: param.clave } },
      update: {},
      create: {
        userId,
        clave: param.clave,
        categoria: param.categoria,
        nombreVisible: param.nombreVisible,
        valor: override?.valor ?? param.valor,
        esPorcentaje: param.esPorcentaje,
        textoEtiqueta: override?.textoEtiqueta ?? param.textoEtiqueta
      }
    });
    paramRows.push({
      clave: row.clave,
      valor: Number(row.valor),
      textoEtiqueta: row.textoEtiqueta
    });
  }
  const parametrosMap = buildParametrosMap(paramRows);

  // 2. Importar las 5 empresas activas reales (10/2026) + AVI (inactiva histórica)
  const infoDir = path.join(process.cwd(), 'informacion');
  const foldersToImport = [
    { name: 'ORTIZ', activa: true },
    { name: 'DANY', activa: true },
    { name: 'ELAR', activa: true },
    { name: 'DOMA', activa: true },
    { name: 'VAL', activa: true },
    { name: 'AVI', activa: false }
  ];

  let totalEmpleados = 0;
  let ortizEmpresa: Awaited<ReturnType<typeof prisma.empresa.upsert>> | null = null;
  let ortizEmp: Awaited<ReturnType<typeof prisma.empleado.upsert>> | null = null;
  const ortizConceptosRules: ConceptoEmpresaRule[] = [];

  for (const item of foldersToImport) {
    const { empresa: empDat, empleados } = await parseEmpresaFolder(
      path.join(infoDir, item.name)
    );

    const empRow = await prisma.empresa.upsert({
      where: { userId_cuit: { userId, cuit: empDat.cuit } },
      update: {},
      create: {
        userId,
        razonSocial: empDat.razonSocial,
        cuit: empDat.cuit,
        direccion: empDat.direccion,
        provincia: empDat.provincia,
        convenioNombre: empDat.convenioNombre,
        nombreSindicato: empDat.nombreSindicato,
        porcentajeSindicato: empDat.porcentajeSindicato,
        porcentajeSindicatoNoAfiliado: empDat.porcentajeSindicatoNoAfiliado,
        porcentajeFaecys: empDat.porcentajeFaecys,
        alicuotaArt: empDat.alicuotaArt,
        pagaSeguroVidaObligatorio: true,
        pagaSeguroVidaCCT: empDat.esComercio,
        pagaSeguroRetiro: empDat.esComercio,
        pagaInacap: empDat.esComercio,
        pagaContribucionOsecac: empDat.esComercio,
        aplicaAcuerdosNoRemunerativos: empDat.esComercio,
        activa: item.activa
      }
    });

    if (item.name === 'ORTIZ') {
      ortizEmpresa = empRow;

      // Cargar los 2 acuerdos NR reales vistos en ORTIZ/CONCEPTO.DAT y la calculadora
      const existingConceptos = await prisma.conceptoEmpresa.findMany({
        where: { empresaId: empRow.id, userId }
      });

      if (existingConceptos.length === 0) {
        const c1 = await prisma.conceptoEmpresa.create({
          data: {
            userId,
            empresaId: empRow.id,
            nombre: 'Inc/Recomp. No Remunerativo - Acuerdo Abril 2026',
            tipo: 'NO_REMUNERATIVO',
            modoCalculo: 'MONTO_FIJO',
            valor: 120000,
            proporcionalDias: true,
            generaAdicionales: true,
            activo: true
          }
        });
        const c2 = await prisma.conceptoEmpresa.create({
          data: {
            userId,
            empresaId: empRow.id,
            nombre: 'Suma No Remunerativa Única - Revisión',
            tipo: 'NO_REMUNERATIVO',
            modoCalculo: 'MONTO_FIJO',
            valor: 25000,
            proporcionalDias: true,
            generaAdicionales: false,
            activo: true
          }
        });
        for (const c of [c1, c2]) {
          ortizConceptosRules.push({
            id: c.id,
            nombre: c.nombre,
            tipo: c.tipo,
            modoCalculo: c.modoCalculo,
            valor: Number(c.valor),
            proporcionalDias: c.proporcionalDias,
            generaAdicionales: c.generaAdicionales
          });
        }
      }
    }

    for (const emp of empleados) {
      const savedEmp = await prisma.empleado.upsert({
        where: {
          empresaId_legajo: {
            empresaId: empRow.id,
            legajo: emp.legajo
          }
        },
        update: {},
        create: {
          userId,
          empresaId: empRow.id,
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
          cbu: '',
          afiliadoSindicato: true,
          activo: emp.activo
        }
      });
      totalEmpleados++;
      if (item.name === 'ORTIZ' && !ortizEmp && emp.activo) {
        ortizEmp = savedEmp;
      }
    }

    const activosCount = empleados.filter((e) => e.activo).length;
    console.log(
      `  - ${empDat.razonSocial} (${item.name}): ${activosCount} activos / ${empleados.length} totales`
    );
  }

  // 3. Emitir 1 liquidación de muestra para ORTIZ (LLANES CARDOZO, Flora Corina) en el período actual
  if (ortizEmpresa && ortizEmp) {
    const periodo = getCurrentPeriodo();
    const [y, m] = periodo.split('-').map(Number);
    const fechaPago = new Date(Date.UTC(y, m, 3));
    const fechaPagoAportes = new Date(Date.UTC(y, m, 10));

    const calc = calcularLiquidacion({
      empresa: {
        id: ortizEmpresa.id,
        razonSocial: ortizEmpresa.razonSocial,
        cuit: ortizEmpresa.cuit,
        direccion: ortizEmpresa.direccion,
        provincia: ortizEmpresa.provincia,
        convenioNombre: ortizEmpresa.convenioNombre,
        nombreSindicato: ortizEmpresa.nombreSindicato,
        porcentajeSindicato: Number(ortizEmpresa.porcentajeSindicato),
        porcentajeSindicatoNoAfiliado: Number(ortizEmpresa.porcentajeSindicatoNoAfiliado),
        porcentajeFaecys: Number(ortizEmpresa.porcentajeFaecys),
        alicuotaArt: Number(ortizEmpresa.alicuotaArt),
        pagaSeguroVidaObligatorio: ortizEmpresa.pagaSeguroVidaObligatorio,
        pagaSeguroVidaCCT: ortizEmpresa.pagaSeguroVidaCCT,
        pagaSeguroRetiro: ortizEmpresa.pagaSeguroRetiro,
        pagaInacap: ortizEmpresa.pagaInacap,
        pagaContribucionOsecac: ortizEmpresa.pagaContribucionOsecac,
        aplicaAcuerdosNoRemunerativos: ortizEmpresa.aplicaAcuerdosNoRemunerativos
      },
      empleado: {
        id: ortizEmp.id,
        legajo: ortizEmp.legajo,
        nombre: ortizEmp.nombre,
        apellido: ortizEmp.apellido,
        cuil: ortizEmp.cuil,
        fechaIngreso: ortizEmp.fechaIngreso,
        categoria: ortizEmp.categoria,
        modalidadPago: ortizEmp.modalidadPago,
        sueldoBasico: Number(ortizEmp.sueldoBasico),
        banco: ortizEmp.banco,
        cbu: ortizEmp.cbu,
        afiliadoSindicato: ortizEmp.afiliadoSindicato
      },
      parametros: parametrosMap,
      conceptosEmpresa: ortizConceptosRules,
      periodo,
      diasTrabajados: 30,
      novedades: {
        redondearNeto: true,
        observaciones: 'Liquidación base importada de ORTIZ/CONCEPTO.DAT'
      }
    });

    await prisma.liquidacion.upsert({
      where: {
        empresaId_empleadoId_periodo_tipoLiquidacion: {
          empresaId: ortizEmpresa.id,
          empleadoId: ortizEmp.id,
          periodo,
          tipoLiquidacion: 'MENSUAL'
        }
      },
      update: {},
      create: {
        userId,
        empresaId: ortizEmpresa.id,
        empleadoId: ortizEmp.id,
        periodo,
        tipoLiquidacion: 'MENSUAL',
        fechaPago,
        fechaPagoAportes,
        diasTrabajados: 30,
        observaciones: 'Liquidación base importada de ORTIZ/CONCEPTO.DAT',
        totalRemunerativo: calc.totalRemunerativo,
        totalNoRemunerativo: calc.totalNoRemunerativo,
        totalDescuentos: calc.totalDescuentos,
        sueldoNeto: calc.sueldoNeto,
        costoTotalEmpleador: calc.costoTotalEmpleador,
        detalleJson: calc.detalle as unknown as Prisma.InputJsonValue
      }
    });
  }

  console.log(
    `Seed real completada: ${foldersToImport.length} empresas y ${totalEmpleados} empleados importados.`
  );
}

main()
  .catch((err) => {
    console.error('Error en seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
