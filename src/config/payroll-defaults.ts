/**
 * Constantes iniciales del dominio de liquidación de sueldos (Argentina).
 * Sirven como valores semilla para ParametroGlobal y defaults de Empresa.
 */

export type ParametroCategoria =
  | 'APORTES'
  | 'CONTRIBUCIONES'
  | 'MONTOS_FIJOS_CCT'
  | 'ACUERDOS_NR';

export interface ParametroDefault {
  clave: string;
  categoria: ParametroCategoria;
  nombreVisible: string;
  valor: number;
  esPorcentaje: boolean;
  textoEtiqueta: string | null;
}

export const PARAMETROS_GLOBALES_DEFAULTS: ParametroDefault[] = [
  // Aportes del trabajador
  {
    clave: 'JUBILACION',
    categoria: 'APORTES',
    nombreVisible: 'Jubilación (SIPA)',
    valor: 0.11,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'LEY_19032',
    categoria: 'APORTES',
    nombreVisible: 'Ley 19.032 (PAMI)',
    valor: 0.03,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'OBRA_SOCIAL',
    categoria: 'APORTES',
    nombreVisible: 'Obra Social',
    valor: 0.03,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'TOPE_MINIMO_SIPA',
    categoria: 'APORTES',
    nombreVisible: 'Tope Mínimo Imponible SIPA',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'TOPE_MAXIMO_SIPA',
    categoria: 'APORTES',
    nombreVisible: 'Tope Máximo Imponible SIPA (0 = sin tope)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'SEGURO_VIDA_EMPLEADO',
    categoria: 'APORTES',
    nombreVisible: 'Seguro de Vida (Desc. Empleado · modo Global)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'FONDO_COMUN_EMPLEADO',
    categoria: 'APORTES',
    nombreVisible: 'Fondo Común (Desc. Empleado)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },

  // Contribuciones patronales
  {
    clave: 'CONTRIBUCION_SIPA',
    categoria: 'CONTRIBUCIONES',
    nombreVisible: 'Contribución SIPA',
    valor: 0.18,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'CONTRIBUCION_OBRA_SOCIAL',
    categoria: 'CONTRIBUCIONES',
    nombreVisible: 'Contribución Obra Social',
    valor: 0.06,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'MINIMO_NO_IMPONIBLE_SIPA',
    categoria: 'CONTRIBUCIONES',
    nombreVisible: 'Mínimo No Imponible SIPA',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'SUMA_FIJA_FFEP',
    categoria: 'CONTRIBUCIONES',
    nombreVisible: 'Suma Fija FFEP (ART)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },

  // Montos fijos y alícuotas CCT
  {
    clave: 'MONTO_SCVO',
    categoria: 'MONTOS_FIJOS_CCT',
    nombreVisible: 'Seguro de Vida Obligatorio (SCVO)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'MONTO_SEGURO_VIDA_CCT',
    categoria: 'MONTOS_FIJOS_CCT',
    nombreVisible: 'Seguro de Vida CCT',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'ALICUOTA_SEGURO_RETIRO',
    categoria: 'MONTOS_FIJOS_CCT',
    nombreVisible: 'Seguro de Retiro (La Estrella)',
    valor: 0.016,
    esPorcentaje: true,
    textoEtiqueta: null
  },
  {
    clave: 'MONTO_INACAP',
    categoria: 'MONTOS_FIJOS_CCT',
    nombreVisible: 'INACAP',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'MONTO_CONTRIBUCION_OSECAC',
    categoria: 'MONTOS_FIJOS_CCT',
    nombreVisible: 'Contribución Sindical (Monto fijo)',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },

  // Acuerdos paritarios no remunerativos
  {
    clave: 'ACUERDO_NR_1',
    categoria: 'ACUERDOS_NR',
    nombreVisible: 'Acuerdo No Remunerativo 1',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  },
  {
    clave: 'ACUERDO_NR_2',
    categoria: 'ACUERDOS_NR',
    nombreVisible: 'Acuerdo No Remunerativo 2',
    valor: 0,
    esPorcentaje: false,
    textoEtiqueta: null
  }
];

export const EMPRESA_REGLAS_DEFAULTS = {
  convenioNombre: 'CCT 130/75 - Comercio',
  nombreSindicato: 'Sindicato Empleados de Comercio',
  porcentajeSindicato: 0.03,
  porcentajeSindicatoNoAfiliado: 0.02,
  porcentajeFaecys: 0.005,
  nombrePresentismo: 'Adicional por asistencia y puntualidad',
  porcentajePresentismo: 0.083333,
  seguroVidaModo: 'GLOBAL' as const,
  seguroVidaValor: 0,
  seguroVidaEnQuincena1: true,
  seguroVidaEnQuincena2: true,
  alicuotaArt: 0.03,
  pagaSeguroVidaObligatorio: true,
  pagaSeguroVidaCCT: true,
  pagaSeguroRetiro: true,
  pagaInacap: true,
  pagaContribucionOsecac: true,
  porcentajeContribucionSindical: 0,
  aplicaAcuerdosNoRemunerativos: true
} as const;

export const DIAS_MES_ESTANDAR = 30;
