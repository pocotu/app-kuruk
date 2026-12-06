// Lee operaciones escritas en el formato del cuaderno de la tienda, por ejemplo:
//
//   06-04-2026
//   ALTA MONO 79.90 V2 MICHA        ← tipo (ALTA o VR, PORTA u OSS, REPO, RENO), línea, plan, cargo fijo (y operador si es portabilidad)
//   72587718| 984133017| 568205258  ← DNI | número | orden
//   89511710102337352866            ← ICCID del chip (o IMEI del equipo en una renovación)
//   ----------------------------
//
// Lo que no reconoce lo deja vacío para completarlo a mano; la API valida todo al guardar.

import type { Operador } from './api';
import { OPERADORAS, TIPOS_OPERACION } from './formato';

export interface OperacionLeida {
  dia: string | null;
  tipo: 'Alta' | 'Portabilidad' | 'Reposicion' | 'Renovacion' | null;
  linea: 'Prepago' | 'Postpago';
  plan: string | null;
  cargo_fijo: number | null;
  operador_origen: Operador | null;
  dni: string;
  telefono: string;
  numero_orden: string | null;
  esim: boolean;
  iccid: string | null;
  correo: string | null;
  equipo: string | null;
  imei: string | null;
  modalidad: 'Contado' | 'Financiado' | null;
  nota: string | null;
  /** El bloque original, para mostrarlo junto al resultado. */
  texto: string;
}

const TIPOS: [RegExp, NonNullable<OperacionLeida['tipo']>][] = [
  [/^(VR|ALTA)\b/, 'Alta'],
  [/^(OSS|PORTA(BILIDAD)?)\b/, 'Portabilidad'],
  [/^(RE5?PO)\b/, 'Reposicion'],
  [/^(RENO|VEP)\b/, 'Renovacion'],
];
const PLANES = ['LLAA', 'BASE', 'MONO', 'FLEX', 'CAPTURA'];
// Palabras del título de una renovación que no son parte del modelo del equipo.
const RUIDO_EQUIPO = /^(RENO|VEP|FINANCIADO|AL|CONTADO|CON|INICIAL|ADELANTO|DE|V2|MICHA|BBL|OT\S*|CXC\S*|\d*SOL(ES)?|[\d.,+-]+)$/;

const FECHA = /^\s*(\d{2})-(\d{2})-(\d{4})/;
const SEPARADOR = /^\s*-{5,}\s*$/;
const CORREO = /[\w.+-]+@[\w-]+\.[\w.]+/;
const ICCID = /\b89\d{17,18}\b/;
const IMEI = /\b\d{15}\b/;

const capital = (palabra: string) => palabra.charAt(0) + palabra.slice(1).toLowerCase();

/** Lee todas las operaciones de un texto con fechas (DD-MM-AAAA) y bloques separados por guiones. */
export function leerNotas(texto: string): OperacionLeida[] {
  const operaciones: OperacionLeida[] = [];
  let dia: string | null = null;
  let bloque: string[] = [];

  const cerrarBloque = () => {
    if (bloque.some((linea) => linea.trim())) {
      operaciones.push(leerOperacion(bloque.join('\n'), dia));
    }
    bloque = [];
  };

  for (const linea of texto.split(/\r?\n/)) {
    const fecha = FECHA.exec(linea);
    if (fecha) {
      cerrarBloque();
      dia = `${fecha[3]}-${fecha[2]}-${fecha[1]}`;
    } else if (SEPARADOR.test(linea)) {
      cerrarBloque();
    } else {
      bloque.push(linea);
    }
  }
  cerrarBloque();
  return operaciones;
}

/** Lee una sola operación (título, línea de números, chip o IMEI y notas). */
export function leerOperacion(texto: string, dia: string | null = null): OperacionLeida {
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lineaTitulo = lineas.find((l) => TIPOS.some(([patron]) => patron.test(l.toUpperCase()))) ?? lineas.find((l) => /[a-z]/i.test(l)) ?? '';
  const titulo = lineaTitulo.replace(CORREO, '').toUpperCase();
  const palabras = titulo.split(/\s+/);

  const tipo = TIPOS.find(([patron]) => patron.test(titulo))?.[1] ?? null;
  const renovacion = tipo === 'Renovacion';

  // DNI | número | orden: separados por "|" o "-"; un campo vacío se respeta ("75347897| |133115921").
  const lineaNumeros = lineas.find((l) => /\d{6,}/.test(l) && /[|-]/.test(l) && !ICCID.test(l)) ?? '';
  const [dni = '', telefono = '', orden = ''] = lineaNumeros.split(/[|-]/).map((p) => p.replace(/\D/g, ''));

  const resto = lineas.filter((l) => l !== lineaNumeros && l !== lineaTitulo);
  const iccid = renovacion ? null : (texto.match(ICCID)?.[0] ?? null);
  const imei = renovacion ? (resto.join(' ').match(IMEI)?.[0] ?? null) : null;

  // Notas: lo que va después de "+" en el título y las líneas que no son datos.
  const extras = [
    ...(lineaTitulo.includes('+') ? [lineaTitulo.slice(lineaTitulo.indexOf('+')).replace(CORREO, '').trim()] : []),
    ...resto
      .map((l) => l.replace(ICCID, '').replace(IMEI, '').replace(CORREO, '').replace(/\bESIM\b/gi, '').trim())
      .filter((l) => /[a-z]{3,}/i.test(l)),
  ];

  return {
    dia,
    tipo,
    linea: /\bPRE\b|FLEX/.test(titulo) ? 'Prepago' : 'Postpago',
    plan: renovacion ? null : palabras.filter((p) => PLANES.includes(p)).map((p) => (p === 'LLAA' ? p : capital(p))).join(' ') || null,
    cargo_fijo: renovacion ? null : Number(titulo.match(/\b\d{2,3}\.\d{2}\b/)?.[0]) || null,
    operador_origen: OPERADORAS.find((o) => titulo.includes(o.toUpperCase())) ?? null,
    dni,
    telefono,
    numero_orden: orden || null,
    esim: /\bESIM\b/i.test(texto),
    iccid,
    correo: texto.match(CORREO)?.[0] ?? null,
    equipo: renovacion ? palabras.filter((p) => !RUIDO_EQUIPO.test(p)).map(capital).join(' ') || null : null,
    imei,
    modalidad: renovacion ? (/CONTADO/.test(titulo) ? 'Contado' : /FINANCIADO|VEP/.test(titulo) ? 'Financiado' : null) : null,
    nota: extras.join(' · ') || null,
    texto: lineas.join('\n'),
  };
}


/** Escribe una operación en el formato del cuaderno (lo inverso de leerOperacion). */
export function escribirOperacion(o: Omit<OperacionLeida, 'dia' | 'texto' | 'tipo'> & { tipo: keyof typeof TIPOS_OPERACION }): string {
  const titulo =
    o.tipo === 'Renovacion'
      ? [TIPOS_OPERACION[o.tipo].sigla, o.equipo, o.modalidad]
      : [TIPOS_OPERACION[o.tipo].sigla, o.linea === 'Prepago' ? 'PRE' : o.plan ? null : 'POST', o.plan, o.cargo_fijo?.toFixed(2), o.operador_origen, o.esim && 'ESIM'];
  return [
    titulo.filter(Boolean).join(' ').toUpperCase(),
    `${o.dni}| ${o.telefono}| ${o.numero_orden ?? ''}`,
    o.tipo === 'Renovacion' ? o.imei : (o.iccid ?? (o.esim ? 'ESIM' : null)),
    o.correo,
    o.nota,
  ]
    .filter(Boolean)
    .join('\n');
}
