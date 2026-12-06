import { defineMiddleware } from 'astro:middleware';
import { api, avisar, borrarSesion, MODULOS_CLIENTES, tiene, tieneSesion, tomarAviso, type Modulo, type Usuario } from './lib/api';
import { MODULOS } from './lib/formato';

const RUTAS_PUBLICAS = new Set(['/logout', '/inicio', '/_image']);

// Cada sección exige su módulo (la API vuelve a validarlo en cada pedido).
const MODULO_DE_RUTA: [string, Modulo | Modulo[]][] = [
  ['/comprobantes', 'Ventas'],
  ['/operaciones', 'Operaciones'],
  ['/caja', 'Caja'],
  ['/gestion', 'Inventario'],
  ['/clientes', MODULOS_CLIENTES],
];

export const onRequest = defineMiddleware(async function (context, next) {
  // Sin barra final: al prerenderizar, Astro pide `/inicio/`.
  const pathname = context.url.pathname.replace(/(.)\/$/, '$1');

  // Rutas que no dependen del usuario: cerrar sesión, la landing (estática) y el optimizador de imágenes de Astro.
  if (RUTAS_PUBLICAS.has(pathname)) {
    return next();
  }

  let usuario: Usuario | null = null;
  if (tieneSesion(context.cookies)) {
    const r = await api<Usuario>(context.cookies, 'GET', '/auth/me');
    if (r.ok) {
      usuario = r.data;
    } else if (r.status === 401) {
      borrarSesion(context.cookies);
    }
  }
  context.locals.user = usuario;

  if (pathname === '/login') {
    return usuario ? context.redirect('/panel') : next();
  }

  if (!usuario) {
    return context.redirect(pathname === '/' ? '/inicio' : '/login');
  }

  if (pathname.startsWith('/usuarios') && usuario.rol !== 'Administrador') {
    avisar(context.cookies, 'Solo el Administrador administra los usuarios.', 'aviso');
    return context.redirect('/panel');
  }
  const modulo = MODULO_DE_RUTA.find(([ruta]) => pathname.startsWith(ruta))?.[1];
  if (modulo && !tiene(usuario, modulo)) {
    const nombre = [modulo].flat().map((m) => MODULOS[m].nombre).join(' u ');
    avisar(context.cookies, `No tienes acceso a ${nombre}. Pídeselo al administrador.`, 'aviso');
    return context.redirect('/panel');
  }

  context.locals.aviso = tomarAviso(context.cookies);
  return next();
});
