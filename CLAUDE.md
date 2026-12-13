# CLAUDE.md - Sistema de Liquidación de Sueldos (Estudio Contable)

## Contexto y Propósito
Aplicación web interna de uso exclusivo para un Contador Público en Argentina. Permite gestionar empresas clientes con sus reglas particulares de convenio, administrar los legajos de empleados anidados dentro de cada empresa, ejecutar liquidaciones mensuales de haberes y exportar recibos de sueldo / costo empleador en formato `.xlsx` respetando plantillas oficiales.

## Stack Tecnológico
- **Framework:** Next.js (App Router) + TypeScript estricto
- **UI:** Tailwind CSS + shadcn/ui + TanStack Table + React Hook Form + Zod
- **Base de Datos:** PostgreSQL (Supabase/Neon) + Prisma ORM
- **Exportación Excel:** `exceljs` (inyección de datos sobre archivo `.xlsx` molde)
- **Estética:** Minimalista, **modo claro por defecto (fondo blanco, alto contraste y tipografía legible pensada para uso prolongado y personas mayores)**, tablas densas pero aireadas y limpias orientadas a productividad contable (sin efectos glow ni gradientes decorativos).

## Principios de UX/UI y Fluidez
- **Tema claro por defecto:** `ThemeProvider` configurado en `defaultTheme="light"` para garantizar máximo contraste y lectura cómoda desde el primer ingreso (con toggle opcional para modo oscuro).
- **Navegación superior horizontal:** Barra fija en la cabecera con las 4 secciones visibles con ícono + etiqueta grande a un clic, aprovechando el 100% del ancho para tablas contables.
- **Recálculo instantáneo:** En Liquidaciones, el ajuste de días trabajados recalcula en vivo en el cliente usando `engine.ts` sin esperar round-trips al servidor.
- **Estados explícitos y loading skeletons:** Cada ruta cuenta con `loading.tsx`, badges de alto contraste (`Liquidada` / `Pendiente` / `Parcial`) y textos 100% en español.

## Navegación y Estructura de Pantallas (4 Secciones)
La barra de navegación superior debe contener exclusivamente estas 4 rutas:
1. **Resumen (`/dashboard`):** KPIs del período actual (empresas activas, empleados activos, empresas liquidadas vs pendientes) y tabla rápida de estado mensual con acceso directo a liquidar o descargar Excel.
2. **Empresas (`/dashboard/empresas` y `/dashboard/empresas/[id]`):**
   - Lista de empresas clientes con sus reglas particulares de convenio.
   - Vista detalle `/empresas/[id]` con **Empleados/Legajos anidados** (no existe ruta global `/empleados`) y configuración de reglas específicas de esa empresa.
3. **Liquidaciones (`/dashboard/liquidaciones`):**
   - Selector de Empresa + Período (YYYY-MM) + Fecha de Pago.
   - Grilla de pre-liquidación mensual (permite ajustar días trabajados por empleado antes de confirmar).
   - Historial de liquidaciones emitidas con descarga individual `.xlsx`, descarga masiva `.zip` por lote y vista previa del desglose.
4. **Parámetros (`/dashboard/parametros`):**
   - Editor visual de constantes globales (porcentajes de ley, topes SIPA, montos fijos vigentes de seguros/INACAP y acuerdos paritarios no remunerativos). El usuario nunca edita código para actualizar valores.

## Modelo de Datos, Aislamiento Multi-Cuenta y Herencia de Configuración (Global -> Empresa)
- **Aislamiento por cuenta (`userId`):** Software multi-usuario para Contadores Públicos. Todos los modelos (`Empresa`, `Empleado`, `ParametroGlobal`, `Liquidacion`) almacenan `userId` (Clerk) y todas las consultas, mutaciones y descargas filtran estrictamente por el `userId` autenticado para garantizar privacidad total entre cuentas.

### 1. `Empresa` (Incluye overrides de convenio por cliente)
- Identificación: `id`, `razonSocial`, `cuit`, `direccion`, `provincia`, `convenioNombre` (ej. "CCT 130/75 - Comercio")
- Reglas Sindicales y ART propias de la empresa:
  - `nombreSindicato` (String, default `"Sindicato Empleados de Comercio"`)
  - `porcentajeSindicato` (Decimal, default `0.03` — tasa para empleados afiliados)
  - `porcentajeSindicatoNoAfiliado` (Decimal, default `0.02` — aporte solidario para no afiliados)
  - `porcentajeFaecys` (Decimal, default `0.005`)
  - `alicuotaArt` (Decimal, default `0.03` — varía según contrato ART de cada empresa)
- Switches de conceptos aplicables a esta empresa (Booleans):
  - `pagaSeguroVidaObligatorio` (default `true` - SCVO)
  - `pagaSeguroVidaCCT` (default `true` - Seguro de vida de convenio)
  - `pagaSeguroRetiro` (default `true` - ej. La Estrella 1.6%)
  - `pagaInacap` (default `true`)
  - `pagaContribucionOsecac` (default `true`)
  - `aplicaAcuerdosNoRemunerativos` (default `true`)
- Relación: `empleados` (1..N), `liquidaciones` (1..N)

### 2. `Empleado` (Siempre pertenece a una `Empresa`)
- `id`, `empresaId`, `legajo`, `nombre`, `apellido`, `cuil`, `fechaIngreso`, `categoria`, `sueldoBasico` (Decimal), `banco`, `cbu`, `afiliadoSindicato` (Boolean, default `true`), `activo` (Boolean, default `true`)

### 3. `ParametroGlobal` (Valores monetarios fijos y alícuotas nacionales)
- `id`, `clave` (unique), `categoria` (`APORTES`, `CONTRIBUCIONES`, `MONTOS_FIJOS_CCT`, `ACUERDOS_NR`), `nombreVisible`, `valor` (Decimal), `esPorcentaje` (Boolean), `textoEtiqueta` (String nullable, ej. `"Acuerdo Abril 2026"`)

### 4. `Liquidacion` (Snapshot inmutable del recibo emitido)
- `id`, `userId`, `empresaId`, `empleadoId`, `periodo` (`YYYY-MM`), `tipoLiquidacion` (`MENSUAL`, `QUINCENA_1`, `QUINCENA_2`, `SAC`, `VACACIONES`, `FINAL`), `fechaPago`, `fechaPagoAportes`, `diasTrabajados` (Int, default `30`), `observaciones` (String nullable), `totalRemunerativo`, `totalNoRemunerativo`, `totalDescuentos`, `sueldoNeto`, `costoTotalEmpleador`, `detalleJson` (JSON con el desglose exacto de novedades, conceptos personalizados y tasas calculadas en ese momento)

## Reglas del Motor de Liquidación (`src/lib/payroll/engine.ts`)
El motor debe ser puro, determinístico y combinar `Empleado` + `Empresa` (reglas particulares) + `ParametroGlobal` (valores base) + **Novedades y Conceptos Personalizados del período**:

1. **Liquidación individual personalizada (sin emisión masiva ciega):**
   - Cada recibo se liquida mediante formulario individual donde se registran novedades del mes (`diasTrabajados`, `feriadosTrabajados`, `horasExtras50`, `horasExtras100`, `diasEnfermedad`, `diasInasistencia`, `pierdePresentismo`) y conceptos adicionales libres (`REMUNERATIVO`, `NO_REMUNERATIVO` o `DESCUENTO`), además de `observaciones`.

2. **Haberes Remunerativos (`totalRemunerativo`):**
   - **Sueldo Básico:** `(sueldoBasico / 30) * diasTrabajados`
   - **Antigüedad:** `sueldoBasico * (aniosAntiguedad * 0.01)` *(calculado según fechaIngreso vs período liquidado)*
   - **Presentismo:** `(basicoCalculado + antiguedadCalculada) / 12` *(8,333%, o `0` si `pierdePresentismo === true`)*
   - **Feriados trabajados, horas extras (50% / 100%) y conceptos remunerativos personalizados** (premios, comisiones, etc.).

3. **Haberes No Remunerativos (`totalNoRemunerativo`):** *(Separados explícitamente en UI y cálculo)*
   - Acuerdos paritarios vigentes (si `empresa.aplicaAcuerdosNoRemunerativos === true`) con su proporcional de Antigüedad y Presentismo, más **conceptos no remunerativos personalizados**.

4. **Descuentos al Trabajador (`totalDescuentos`):**
   - **Jubilación (11%):** `totalRemunerativo * param.JUBILACION`
   - **Ley 19.032 / PAMI (3%):** `totalRemunerativo * param.LEY_19032`
   - **Obra Social (3%):** `(totalRemunerativo + totalNoRemunerativo) * param.OBRA_SOCIAL`
   - **Sindicato (tasa diferenciada por afiliación):** Si `empleado.afiliadoSindicato` usa `empresa.porcentajeSindicato` (ej. 3%); si no está afiliado usa `empresa.porcentajeSindicatoNoAfiliado` (ej. 2%).
   - **FAECyS (si `empresa.porcentajeFaecys > 0`):** `(totalRemunerativo + totalNoRemunerativo) * empresa.porcentajeFaecys`
   - **Descuentos generales (`SEGURO_VIDA_EMPLEADO`, `FONDO_COMUN_EMPLEADO`) y descuentos personalizados** (adelantos, inasistencias, etc.).
   - **Sueldo Neto:** `totalRemunerativo + totalNoRemunerativo - totalDescuentos`

4. **Contribuciones Patronales y Costo Empleador (`costoTotalEmpleador`):**
   - **ART + FFEP:** `((totalRemunerativo + totalNoRemunerativo) * empresa.alicuotaArt) + param.SUMA_FIJA_FFEP`
   - **Contribución SIPA (18%):** `Math.max(0, totalRemunerativo - param.MINIMO_NO_IMPONIBLE_SIPA) * param.CONTRIBUCION_SIPA`
   - **Contribución Obra Social (6%):** `(totalRemunerativo + totalNoRemunerativo) * param.CONTRIBUCION_OBRA_SOCIAL`
   - **Conceptos condicionales según switches de `Empresa`:**
     - Si `empresa.pagaSeguroVidaObligatorio`: sumar `param.MONTO_SCVO`
     - Si `empresa.pagaContribucionOsecac`: sumar `param.MONTO_CONTRIBUCION_OSECAC`
     - Si `empresa.pagaInacap`: sumar `param.MONTO_INACAP`
     - Si `empresa.pagaSeguroRetiro`: sumar `totalRemunerativo * param.ALICUOTA_SEGURO_RETIRO`
     - Si `empresa.pagaSeguroVidaCCT`: sumar `param.MONTO_SEGURO_VIDA_CCT`
   - **Costo Total Empleador:** `totalRemunerativo + totalNoRemunerativo + subTotalContribuciones`

## Generación de Excel (`src/lib/payroll/excel-generator.ts`)
- Usar `exceljs` tomando como base `src/templates/recibo-base.xlsx`.
- Inyectar los datos de cabecera, conceptos, tasas propias de la empresa (ej. `empresa.porcentajeSindicato`, `empresa.nombreSindicato`, `empresa.alicuotaArt`) y poner en `0` los conceptos cuyo switch esté desactivado en la empresa, manteniendo intactas las fórmulas `=SUM(...)` de la plantilla.

## Convenciones
- Todo el dominio, interfaz, mensajes y rutas en **español**.
- Formatear moneda como ARS (`$ 1.108.122,00`) y fechas como `DD/MM/YYYY`.
- Validar inputs con `Zod` en cliente y servidor.