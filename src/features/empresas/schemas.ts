import { z } from 'zod';

export const empresaSchema = z.object({
  razonSocial: z.string().trim().min(2, 'Ingresá la razón social'),
  cuit: z
    .string()
    .trim()
    .min(11, 'Ingresá un CUIT válido')
    .max(15, 'CUIT demasiado largo'),
  direccion: z.string().trim().min(2, 'Ingresá la dirección'),
  provincia: z.string().trim().min(2, 'Ingresá la provincia'),
  convenioNombre: z.string().trim().min(2, 'Ingresá el convenio'),
  nombreSindicato: z.string().trim().min(2, 'Ingresá el nombre del sindicato'),
  porcentajeSindicato: z.coerce.number().min(0).max(100),
  porcentajeSindicatoNoAfiliado: z.coerce.number().min(0).max(100),
  porcentajeFaecys: z.coerce.number().min(0).max(100),
  nombrePresentismo: z.string().trim().min(2, 'Ingresá el nombre del presentismo'),
  porcentajePresentismo: z.coerce.number().min(0).max(100),
  seguroVidaModo: z.enum(['GLOBAL', 'FIJO', 'PORCENTAJE', 'NINGUNO']).default('GLOBAL'),
  seguroVidaValor: z.coerce.number().min(0),
  seguroVidaEnQuincena1: z.boolean().default(true),
  seguroVidaEnQuincena2: z.boolean().default(true),
  alicuotaArt: z.coerce.number().min(0).max(100),
  pagaSeguroVidaObligatorio: z.boolean(),
  pagaSeguroVidaCCT: z.boolean(),
  pagaSeguroRetiro: z.boolean(),
  pagaInacap: z.boolean(),
  pagaContribucionOsecac: z.boolean(),
  porcentajeContribucionSindical: z.coerce.number().min(0).max(100).default(0),
  aplicaAcuerdosNoRemunerativos: z.boolean(),
  activa: z.boolean().default(true)
});

export type EmpresaFormValues = z.infer<typeof empresaSchema>;

export const empleadoSchema = z.object({
  empresaId: z.string().min(1),
  legajo: z.string().trim().min(1, 'Ingresá el número de legajo'),
  nombre: z.string().trim().min(2, 'Ingresá el nombre'),
  apellido: z.string().trim().min(2, 'Ingresá el apellido'),
  cuil: z.string().trim().min(11, 'Ingresá un CUIL válido').max(15),
  dni: z.string().trim().default(''),
  sexo: z.string().trim().default(''),
  domicilio: z.string().trim().default(''),
  fechaNacimiento: z.string().default(''),
  nacionalidad: z.string().trim().default('Argentina'),
  fechaIngreso: z.string().min(1, 'Ingresá la fecha de ingreso'),
  fechaEgreso: z.string().default(''),
  categoria: z.string().trim().min(2, 'Ingresá la categoría'),
  cargo: z.string().trim().default(''),
  modalidadPago: z.enum(['MENSUAL', 'JORNAL_HORA']).default('MENSUAL'),
  sueldoBasico: z.coerce.number().positive('El sueldo básico debe ser mayor a 0'),
  banco: z.string().trim().default(''),
  cbu: z.string().trim().default(''),
  afiliadoSindicato: z.boolean().default(true),
  activo: z.boolean().default(true)
});

export type EmpleadoFormValues = z.infer<typeof empleadoSchema>;

export const conceptoEmpresaSchema = z.object({
  empresaId: z.string().min(1),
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

export type ConceptoEmpresaFormValues = z.infer<typeof conceptoEmpresaSchema>;
