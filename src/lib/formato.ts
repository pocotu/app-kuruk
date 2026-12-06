import type { MetodoPago, Modulo, Operacion, Operador, Producto, TipoOperacion } from './api';

const formatoSoles = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
});

const formatoFecha = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatearSoles(monto: number): string {
  return formatoSoles.format(monto);
}

export function formatearFecha(fechaIso: string): string {
  return formatoFecha.format(new Date(fechaIso));
}

const formatoHora = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit' });

export function formatearHora(fechaIso: string): string {
  return formatoHora.format(new Date(fechaIso));
}

const formatoDia = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' });

/** "viernes, 5 de diciembre" */
export function formatearDia(fechaIso: string): string {
  return formatoDia.format(new Date(fechaIso));
}

/** Día en Lima como `AAAA-MM-DD` (sirve para agrupar y para filtros). */
export function diaLima(fecha: string | Date = new Date()): string {
  return new Date(fecha).toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}

/** Mes `AAAA-MM` desplazado `delta` meses. */
export function moverMes(mes: string, delta: number): string {
  const [anio, m] = mes.split('-').map(Number) as [number, number];
  const fecha = new Date(Date.UTC(anio, m - 1 + delta, 1));
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "diciembre de 2026" */
export function nombreMes(mes: string): string {
  return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-01T00:00:00Z`));
}

export function codigoProducto(id: number): string {
  return `PROD-${String(id).padStart(3, '0')}`;
}

export function codigoComprobante(id: number): string {
  return `VTA-${id}`;
}

export function codigoOperacion(id: number): string {
  return `OP-${id}`;
}

export function codigoCierre(id: number, fechaIso: string): string {
  return `CAJA-${diaLima(fechaIso).slice(0, 7).replace('-', '')}-${String(id).padStart(3, '0')}`;
}

/** Nombre, sigla corta y color de cada tipo de operación. */
export const TIPOS_OPERACION: Record<TipoOperacion, { nombre: string; sigla: string; clase: string }> = {
  Alta: { nombre: 'Alta', sigla: 'ALTA', clase: 'bg-blue-50 text-blue-800' },
  Portabilidad: { nombre: 'Portabilidad', sigla: 'PORTA', clase: 'bg-violet-50 text-violet-800' },
  Reposicion: { nombre: 'Reposición', sigla: 'REPO', clase: 'bg-stone-100 text-stone-700' },
  Renovacion: { nombre: 'Renovación', sigla: 'RENO', clase: 'bg-amber-50 text-amber-800' },
};

/** Módulos que el Administrador habilita a cada usuario. */
export const MODULOS: Record<Modulo, { nombre: string; detalle: string }> = {
  Ventas: { nombre: 'Ventas', detalle: 'Registrar, emitir y buscar comprobantes.' },
  Operaciones: { nombre: 'Operaciones de línea', detalle: 'Altas, portabilidades, reposiciones y renovaciones.' },
  Caja: { nombre: 'Caja', detalle: 'Ver lo cobrado en su caja personal.' },
  Inventario: { nombre: 'Inventario', detalle: 'Crear productos y cambiar precios, stock y ofertas.' },
};

export const OPERADORAS: Operador[] = ['Entel', 'Claro', 'Movistar', 'Bitel'];
export const METODOS_PAGO: MetodoPago[] = ['Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'];

/** Resumen de una línea: "Postpago · Mono S/ 49.90 · desde Claro". */
export function resumenPlan(o: Pick<Operacion, 'linea' | 'plan' | 'cargo_fijo' | 'operador_origen' | 'esim'>): string {
  const plan = [o.plan, o.cargo_fijo && formatearSoles(o.cargo_fijo)].filter(Boolean).join(' ');
  return [o.linea, plan, o.esim && 'eSIM', o.operador_origen && `desde ${o.operador_origen}`].filter(Boolean).join(' · ');
}

/** Texto y color del punto de stock: se lee sin depender del color. */
export function estadoStock(producto: Pick<Producto, 'stock' | 'nivel_stock'>) {
  if (producto.nivel_stock === 'Agotado') {
    return { texto: 'Agotado', punto: 'bg-red-500', tono: 'text-red-700' };
  }
  if (producto.nivel_stock === 'Bajo') {
    return { texto: `Quedan ${producto.stock}`, punto: 'bg-amber-500', tono: 'text-amber-800' };
  }
  return { texto: `${producto.stock} en stock`, punto: 'bg-emerald-500', tono: 'text-stone-600' };
}

export function claseBadgeEstado(estado: string): string {
  if (estado === 'Emitido') {
    return 'bg-emerald-50 text-emerald-800';
  }
  if (estado === 'Anulado') {
    return 'bg-stone-100 text-stone-600';
  }
  return 'bg-amber-50 text-amber-800';
}

/** "Carlos Mendoza" → "CM". */
export function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('');
}

/** "1 cobro", "3 cobros": cantidad con la palabra en singular o plural (plural regular con -s). */
export function contar(n: number, palabra: string): string {
  return `${n} ${n === 1 ? palabra : `${palabra}s`}`;
}
