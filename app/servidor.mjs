// Servidor web de Nexo: sirve la aplicación (carpeta public/) y la API JSON (/api/...).
// Solo usa módulos que vienen con Node.js (http, fs, crypto, sqlite): no hay dependencias externas.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { CATEGORIAS_INICIALES, enTransaccion } from './bd.mjs';
import {
  hashClave, comprobarClave, HASH_FALSO, nuevoToken, huellaToken, leerCookies,
} from './seguridad.mjs';
import {
  aCentimos, aCentimosOCero, esFecha, esMes, mesDe, sumarMeses, ultimosMeses, transaccionesACsv, porcentaje, textoPlano,
} from './dinero.mjs';

export const COOKIE = 'nexo_sesion';
const DURACION_SESION_S = 30 * 24 * 60 * 60; // 30 días
const MAX_CUERPO = 32 * 1024; // 32 KB por petición
const VENTANA_FALLOS_MS = 15 * 60 * 1000;
const MAX_FALLOS_EMAIL = 8; // intentos fallidos de entrar con un mismo correo en 15 minutos
const MAX_FALLOS_IP = 30; // intentos fallidos desde una misma IP en 15 minutos (varias personas pueden compartir IP)
const MAX_REGISTROS = 10; // cuentas nuevas por IP en 15 minutos
const POR_PAGINA = 50;

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/manifest+json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/** Cabeceras de seguridad de todas las respuestas. */
const CABECERAS_SEGURIDAD = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
    "connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Es una aplicación privada de cada usuario: que no la indexen los buscadores.
  'X-Robots-Tag': 'noindex, nofollow',
};

/** Error con código HTTP y mensaje para el usuario (en español). */
class ErrorHttp extends Error {
  /** @param {number} estado @param {string} mensaje */
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

/**
 * Lee los archivos de public/ una vez al arrancar. Solo se sirven estos archivos: nada que venga en la dirección
 * puede leer otro archivo del disco.
 * @param {string} carpeta
 */
function leerPublicos(carpeta) {
  /** @type {Map<string, {cuerpo: Buffer, tipo: string}>} */
  const archivos = new Map();
  for (const nombre of readdirSync(carpeta, { recursive: true })) {
    const ruta = String(nombre).split('\\').join('/');
    const tipo = TIPOS_MIME[extname(ruta)];
    if (!tipo) continue;
    archivos.set(`/${ruta}`, { cuerpo: readFileSync(join(carpeta, ruta)), tipo });
  }
  return archivos;
}

/**
 * Crea el servidor de Nexo (sin arrancarlo: hay que llamar a .listen()).
 * @param {object} opciones
 * @param {import('node:sqlite').DatabaseSync} opciones.bd base de datos abierta con abrirBd()
 * @param {string} opciones.publico carpeta de la aplicación (public/)
 * @param {boolean} [opciones.cookieSegura] cookie solo por HTTPS (en producción, true)
 * @param {number} [opciones.detrasDeProxy] cuántos proxies de confianza hay delante (0 = ninguno). Con N, la IP del
 *   cliente es el valor N contando desde el final de X-Forwarded-For (los de la izquierda los puede inventar el cliente).
 * @param {() => number} [opciones.ahora] reloj en milisegundos (las pruebas lo cambian)
 */
export function crearServidor({ bd, publico, cookieSegura = false, detrasDeProxy = 0, ahora = Date.now }) {
  const archivos = leerPublicos(publico);
  const c = consultas(bd);


  const servidor = createServer(async (peticion, respuesta) => {
    // Con HTTPS (cookie segura), el navegador recuerda que solo debe entrar por HTTPS (HSTS).
    if (cookieSegura) respuesta.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      const url = new URL(peticion.url ?? '/', 'http://nexo.local');
      if (url.pathname.startsWith('/api/')) {
        await atenderApi(peticion, respuesta, url);
      } else if (url.pathname === '/salud') {
        enviarJson(respuesta, 200, { ok: true });
      } else {
        servirArchivo(peticion, respuesta, url.pathname);
      }
    } catch (error) {
      if (error instanceof ErrorHttp) {
        enviarJson(respuesta, error.estado, { error: error.message });
      } else {
        console.error('Error inesperado:', error);
        enviarJson(respuesta, 500, { error: 'Ha fallado algo en el servidor. Inténtalo de nuevo.' });
      }
    }
  });
  servidor.requestTimeout = 15_000;
  servidor.headersTimeout = 10_000;
  return servidor;

  /** @param {import('node:http').IncomingMessage} pet @param {import('node:http').ServerResponse} res @param {string} ruta */
  function servirArchivo(pet, res, ruta) {
    if (pet.method !== 'GET' && pet.method !== 'HEAD') throw new ErrorHttp(405, 'Método no permitido.');
    const archivo = archivos.get(ruta === '/' ? '/index.html' : ruta);
    if (!archivo) {
      res.writeHead(404, { ...CABECERAS_SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
      return;
    }
    res.writeHead(200, {
      ...CABECERAS_SEGURIDAD,
      'Content-Type': archivo.tipo,
      'Content-Length': archivo.cuerpo.length,
      'Cache-Control': 'no-cache',
    });
    res.end(pet.method === 'HEAD' ? undefined : archivo.cuerpo);
  }

  /** IP del cliente (para limitar los intentos de entrar). */
  function ipDe(pet) {
    if (detrasDeProxy) {
      // Cada proxy de confianza AÑADE un valor al final; los de la izquierda los puede inventar quien hace la petición.
      const xff = String(pet.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
      const valor = xff[xff.length - Number(detrasDeProxy)];
      if (valor) return valor.slice(0, 64);
    }
    return pet.socket.remoteAddress ?? 'desconocida';
  }

  /** Usuario de la sesión de la petición, o null. */
  function usuarioDe(pet) {
    const token = leerCookies(pet.headers.cookie)[COOKIE];
    if (!token || token.length > 100) return null;
    const fila = c.sesion.get(huellaToken(token), Math.floor(ahora() / 1000));
    return fila ?? null;
  }

  /**
   * Protección contra peticiones de otras webs (CSRF): toda petición que cambia algo tiene que llevar la cabecera
   * X-Nexo (una web ajena no puede ponerla sin permiso CORS, y Nexo no da ese permiso) y, si el navegador manda
   * Origin, tiene que ser el mismo sitio.
   */
  function comprobarOrigen(pet) {
    if (pet.headers['x-nexo'] !== '1') throw new ErrorHttp(403, 'Petición rechazada.');
    const origen = pet.headers.origin;
    if (origen) {
      let host;
      try { host = new URL(origen).host; } catch { throw new ErrorHttp(403, 'Petición rechazada.'); }
      if (host !== pet.headers.host) throw new ErrorHttp(403, 'Petición rechazada.');
    }
  }

  /** Cabecera Set-Cookie de la sesión. */
  function cookieSesion(token, maxAge) {
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cookieSegura ? '; Secure' : ''}`;
  }

  /** ¿Se ha pasado del límite de intentos esta clave (correo o IP)? */
  function bloqueado(clave, maximo) {
    const fila = c.intentoLeer.get(clave);
    if (!fila) return false;
    if (ahora() - fila.desde > VENTANA_FALLOS_MS) {
      c.intentoBorrar.run(clave);
      return false;
    }
    return fila.fallos >= maximo;
  }

  /** Apunta un intento (fallido o una cuenta nueva) para esa clave. */
  function apuntarIntento(clave) {
    c.intentosViejos.run(ahora() - VENTANA_FALLOS_MS); // la tabla no crece sin fin
    const fila = c.intentoLeer.get(clave);
    if (!fila || ahora() - fila.desde > VENTANA_FALLOS_MS) c.intentoNuevo.run(clave, ahora());
    else c.intentoSumar.run(clave);
  }

  /** Crea una sesión nueva y la manda en la cookie. */
  function abrirSesion(res, usuarioId) {
    const token = nuevoToken();
    c.sesionNueva.run(huellaToken(token), usuarioId, Math.floor(ahora() / 1000) + DURACION_SESION_S);
    c.sesionesCaducadas.run(Math.floor(ahora() / 1000));
    res.setHeader('Set-Cookie', cookieSesion(token, DURACION_SESION_S));
  }

  /**
   * La API. Rutas:
   *   POST /api/registro, /api/entrar, /api/salir · GET /api/sesion
   *   /api/categorias[/id] · /api/transacciones[/id] · GET /api/exportar.csv
   *   GET /api/resumen · GET /api/evolucion · /api/presupuestos[/id|/copiar] · /api/objetivos[/id[/aportar]]
   */
  async function atenderApi(pet, res, url) {
    const metodo = pet.method ?? 'GET';
    const partes = url.pathname.split('/').filter(Boolean).slice(1); // sin "api"
    const [recurso, idTexto, accion] = partes;
    if (partes.length > 3) throw new ErrorHttp(404, 'No existe esa dirección de la API.');
    const cambia = metodo !== 'GET' && metodo !== 'HEAD';
    if (cambia) comprobarOrigen(pet);
    const cuerpo = cambia ? await leerJson(pet) : {};

    // Rutas sin sesión.
    if (recurso === 'registro' && metodo === 'POST' && partes.length === 1) return registro(pet, res, cuerpo);
    if (recurso === 'entrar' && metodo === 'POST' && partes.length === 1) return entrar(pet, res, cuerpo);
    if (recurso === 'salir' && metodo === 'POST' && partes.length === 1) {
      const token = leerCookies(pet.headers.cookie)[COOKIE];
      if (token) c.sesionBorrar.run(huellaToken(token));
      res.setHeader('Set-Cookie', cookieSesion('', 0));
      return enviarJson(res, 200, { ok: true });
    }

    const usuario = usuarioDe(pet);
    // Preguntar si hay sesión no es un error: sin sesión responde 200 con usuario null (así el navegador no apunta un
    // error en la consola cada vez que alguien abre la página sin haber entrado).
    if (!usuario && metodo === 'GET' && recurso === 'sesion' && partes.length === 1) return enviarJson(res, 200, { usuario: null });
    if (!usuario) throw new ErrorHttp(401, 'Tu sesión ha caducado. Vuelve a entrar.');
    const uid = usuario.id;
    const id = idTexto === undefined ? null : aId(idTexto);
    const ruta = `${metodo} ${recurso}${idTexto === undefined ? '' : (id === null ? '/' + idTexto : '/:id')}${accion ? '/' + accion : ''}`;

    switch (ruta) {
      case 'GET sesion':
        return enviarJson(res, 200, { usuario: { nombre: usuario.nombre, email: usuario.email } });

      // ---------- Categorías ----------
      case 'GET categorias':
        return enviarJson(res, 200, { categorias: c.categorias.all(uid) });
      case 'POST categorias': {
        const datos = validarCategoria(cuerpo, true);
        nombreLibre(uid, datos.tipo, datos.nombre, null);
        const r = guardarUnico(() => c.categoriaNueva.run(uid, datos.nombre, datos.tipo, datos.color));
        return enviarJson(res, 201, { categoria: c.categoria.get(Number(r.lastInsertRowid), uid) });
      }
      case 'PUT categorias/:id': {
        const actual = existe(c.categoria.get(id, uid));
        const datos = validarCategoria({ ...cuerpo, tipo: actual.tipo }, false);
        // Si solo cambian el color o las mayúsculas, no se mira (así se puede editar una repetida de antes del arreglo).
        if (nombreComparable(datos.nombre) !== nombreComparable(actual.nombre)) nombreLibre(uid, actual.tipo, datos.nombre, id);
        guardarUnico(() => c.categoriaCambiar.run(datos.nombre, datos.color, id, uid));
        return enviarJson(res, 200, { categoria: c.categoria.get(id, uid) });
      }
      case 'DELETE categorias/:id': {
        existe(c.categoria.get(id, uid));
        const usadas = c.categoriaUsos.get(id, uid).n;
        c.categoriaBorrar.run(id, uid);
        return enviarJson(res, 200, { ok: true, transacciones_sin_categoria: usadas });
      }

      // ---------- Transacciones ----------
      case 'GET transacciones':
        return enviarJson(res, 200, listarTransacciones(uid, url.searchParams));
      case 'POST transacciones': {
        const d = validarTransaccion(uid, cuerpo);
        const r = c.transaccionNueva.run(uid, d.tipo, d.importe_cent, d.categoria_id, d.fecha, d.descripcion);
        return enviarJson(res, 201, { transaccion: c.transaccion.get(Number(r.lastInsertRowid), uid) });
      }
      case 'PUT transacciones/:id': {
        existe(c.transaccion.get(id, uid));
        const d = validarTransaccion(uid, cuerpo);
        c.transaccionCambiar.run(d.tipo, d.importe_cent, d.categoria_id, d.fecha, d.descripcion, id, uid);
        return enviarJson(res, 200, { transaccion: c.transaccion.get(id, uid) });
      }
      case 'DELETE transacciones/:id': {
        existe(c.transaccion.get(id, uid));
        c.transaccionBorrar.run(id, uid);
        return enviarJson(res, 200, { ok: true });
      }
      case 'GET exportar.csv': {
        const { donde, valores } = filtrosTransacciones(uid, url.searchParams);
        const filas = bd.prepare(`SELECT t.fecha, t.tipo, t.importe_cent, t.descripcion, k.nombre AS categoria
          FROM transacciones t LEFT JOIN categorias k ON k.id = t.categoria_id AND k.usuario_id = t.usuario_id
          WHERE ${donde} ORDER BY t.fecha DESC, t.id DESC`).all(...valores);
        const csv = transaccionesACsv(filas);
        res.writeHead(200, {
          ...CABECERAS_SEGURIDAD,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="nexo-transacciones-${new Date(ahora()).toISOString().slice(0, 10)}.csv"`,
          'Cache-Control': 'no-store',
        });
        return res.end(csv);
      }

      // ---------- Panel ----------
      case 'GET resumen':
        return enviarJson(res, 200, resumen(uid, leerMes(url.searchParams.get('mes'))));
      case 'GET evolucion': {
        const meses = Number(url.searchParams.get('meses') ?? 12);
        if (![3, 6, 12, 24].includes(meses)) throw new ErrorHttp(400, 'El periodo tiene que ser 3, 6, 12 o 24 meses.');
        return enviarJson(res, 200, evolucion(uid, leerMes(url.searchParams.get('mes')), meses));
      }

      // ---------- Presupuestos ----------
      case 'GET presupuestos': {
        const mes = leerMes(url.searchParams.get('mes'));
        return enviarJson(res, 200, { mes, presupuestos: presupuestosDelMes(uid, mes) });
      }
      case 'PUT presupuestos': {
        const mes = leerMes(cuerpo.mes, true);
        const categoria = c.categoria.get(aId(cuerpo.categoria_id), uid);
        if (!categoria || categoria.tipo !== 'gasto') throw new ErrorHttp(400, 'Elige una categoría de gasto.');
        const limite = aCentimos(cuerpo.limite);
        if (limite === null) throw new ErrorHttp(400, 'El límite tiene que ser un importe mayor que 0 (por ejemplo, 250 o 99,90).');
        c.presupuestoGuardar.run(uid, categoria.id, mes, limite);
        return enviarJson(res, 200, { mes, presupuestos: presupuestosDelMes(uid, mes) });
      }
      case 'POST presupuestos/copiar': {
        const mes = leerMes(cuerpo.mes, true);
        const r = c.presupuestosCopiar.run(uid, mes, uid, sumarMeses(mes, -1));
        return enviarJson(res, 200, { mes, copiados: Number(r.changes), presupuestos: presupuestosDelMes(uid, mes) });
      }
      case 'DELETE presupuestos/:id': {
        existe(c.presupuesto.get(id, uid));
        c.presupuestoBorrar.run(id, uid);
        return enviarJson(res, 200, { ok: true });
      }

      // ---------- Objetivos de ahorro ----------
      case 'GET objetivos':
        return enviarJson(res, 200, { objetivos: c.objetivos.all(uid).map(conProgreso) });
      case 'POST objetivos': {
        const d = validarObjetivo(cuerpo);
        const r = c.objetivoNuevo.run(uid, d.nombre, d.meta_cent, d.ahorrado_cent, d.fecha_limite, d.color);
        return enviarJson(res, 201, { objetivo: conProgreso(c.objetivo.get(Number(r.lastInsertRowid), uid)) });
      }
      case 'PUT objetivos/:id': {
        existe(c.objetivo.get(id, uid));
        const d = validarObjetivo(cuerpo);
        c.objetivoCambiar.run(d.nombre, d.meta_cent, d.ahorrado_cent, d.fecha_limite, d.color, id, uid);
        return enviarJson(res, 200, { objetivo: conProgreso(c.objetivo.get(id, uid)) });
      }
      case 'POST objetivos/:id/aportar': {
        const actual = existe(c.objetivo.get(id, uid));
        const importe = aCentimos(cuerpo.importe);
        if (importe === null) throw new ErrorHttp(400, 'Escribe un importe mayor que 0.');
        const nuevo = actual.ahorrado_cent + (cuerpo.retirar === true ? -importe : importe);
        if (nuevo < 0) throw new ErrorHttp(400, 'No puedes retirar más de lo que llevas ahorrado.');
        if (nuevo > 99_999_999_999) throw new ErrorHttp(400, 'El importe es demasiado grande.');
        c.objetivoAhorrado.run(nuevo, id, uid);
        return enviarJson(res, 200, { objetivo: conProgreso(c.objetivo.get(id, uid)) });
      }
      case 'DELETE objetivos/:id': {
        existe(c.objetivo.get(id, uid));
        c.objetivoBorrar.run(id, uid);
        return enviarJson(res, 200, { ok: true });
      }
      default:
        throw new ErrorHttp(404, 'No existe esa dirección de la API.');
    }
  }

  // ---------- Registro y entrada ----------

  function registro(pet, res, cuerpo) {
    const nombre = texto(cuerpo.nombre, 'El nombre', 1, 60);
    const email = leerEmail(cuerpo.email);
    const clave = leerClave(cuerpo.clave);
    const claveIp = `registro:${ipDe(pet)}`;
    if (bloqueado(claveIp, MAX_REGISTROS)) throw new ErrorHttp(429, 'Demasiadas cuentas nuevas desde aquí. Espera 15 minutos.');
    // La huella de la contraseña se calcula siempre, también si el correo ya existe: así las dos respuestas tardan
    // lo mismo y el tiempo no delata qué correos tienen cuenta.
    const hash = hashClave(clave);
    if (c.usuarioPorEmail.get(email)) {
      apuntarIntento(claveIp); // también cuenta: así no se pueden probar correos sin límite
      // Mensaje genérico: no dice que ese correo tenga cuenta (auditoría del supervisor, fallo 7).
      throw new ErrorHttp(409, MENSAJE_REGISTRO_FALLIDO);
    }
    const usuarioId = enTransaccion(bd, () => {
      const r = c.usuarioNuevo.run(email, nombre, hash);
      const nuevoId = Number(r.lastInsertRowid);
      for (const [n, t, col] of CATEGORIAS_INICIALES) c.categoriaNueva.run(nuevoId, n, t, col);
      return nuevoId;
    });
    apuntarIntento(claveIp);
    abrirSesion(res, usuarioId);
    return enviarJson(res, 201, { usuario: { nombre, email } });
  }

  function entrar(pet, res, cuerpo) {
    const email = typeof cuerpo.email === 'string' ? cuerpo.email.trim().toLowerCase().slice(0, 254) : '';
    const clave = typeof cuerpo.clave === 'string' ? cuerpo.clave.slice(0, 200) : '';
    if (!email || !clave) throw new ErrorHttp(400, 'Escribe tu correo y tu contraseña.');
    const claves = [`ip:${ipDe(pet)}`, `email:${email}`];
    if (bloqueado(claves[0], MAX_FALLOS_IP) || bloqueado(claves[1], MAX_FALLOS_EMAIL)) {
      throw new ErrorHttp(429, 'Demasiados intentos fallidos. Espera 15 minutos y vuelve a probar.');
    }
    const usuario = c.usuarioPorEmail.get(email);
    const ok = comprobarClave(clave, usuario ? usuario.clave_hash : HASH_FALSO) && Boolean(usuario);
    if (!ok) {
      for (const k of claves) apuntarIntento(k);
      throw new ErrorHttp(401, 'El correo o la contraseña no son correctos.');
    }
    c.intentoBorrar.run(`email:${email}`);
    abrirSesion(res, usuario.id);
    return enviarJson(res, 200, { usuario: { nombre: usuario.nombre, email: usuario.email } });
  }

  // ---------- Transacciones ----------

  /** WHERE común de la lista, el CSV: siempre empieza por el usuario. */
  function filtrosTransacciones(uid, p) {
    const donde = ['t.usuario_id = ?'];
    const valores = [uid];
    const desde = p.get('desde');
    const hasta = p.get('hasta');
    if (desde) { if (!esFecha(desde)) throw new ErrorHttp(400, 'La fecha "desde" no es válida.'); donde.push('t.fecha >= ?'); valores.push(desde); }
    if (hasta) { if (!esFecha(hasta)) throw new ErrorHttp(400, 'La fecha "hasta" no es válida.'); donde.push('t.fecha <= ?'); valores.push(hasta); }
    const tipo = p.get('tipo');
    if (tipo) { if (tipo !== 'ingreso' && tipo !== 'gasto') throw new ErrorHttp(400, 'El tipo no es válido.'); donde.push('t.tipo = ?'); valores.push(tipo); }
    const categoria = p.get('categoria');
    if (categoria === 'ninguna') donde.push('t.categoria_id IS NULL');
    else if (categoria) { const cid = aId(categoria); if (cid === null) throw new ErrorHttp(400, 'La categoría no es válida.'); donde.push('t.categoria_id = ?'); valores.push(cid); }
    const q = (p.get('q') ?? '').trim().slice(0, 100);
    if (q) {
      const patron = `%${textoPlano(q).replace(/[\\%_]/g, (m) => '\\' + m)}%`;
      donde.push(`(plano(t.descripcion) LIKE ? ESCAPE '\\' OR t.categoria_id IN (SELECT id FROM categorias WHERE usuario_id = ? AND plano(nombre) LIKE ? ESCAPE '\\'))`);
      valores.push(patron, uid, patron);
    }
    const min = p.get('min');
    const max = p.get('max');
    if (min) { const v = aCentimos(min); if (v === null) throw new ErrorHttp(400, 'El importe mínimo no es válido.'); donde.push('t.importe_cent >= ?'); valores.push(v); }
    if (max) { const v = aCentimos(max); if (v === null) throw new ErrorHttp(400, 'El importe máximo no es válido.'); donde.push('t.importe_cent <= ?'); valores.push(v); }
    return { donde: donde.join(' AND '), valores };
  }

  function listarTransacciones(uid, p) {
    const { donde, valores } = filtrosTransacciones(uid, p);
    const ordenes = {
      fecha_desc: 't.fecha DESC, t.id DESC', fecha_asc: 't.fecha ASC, t.id ASC',
      importe_desc: 't.importe_cent DESC, t.id DESC', importe_asc: 't.importe_cent ASC, t.id ASC',
    };
    const orden = ordenes[p.get('orden') ?? 'fecha_desc'];
    if (!orden) throw new ErrorHttp(400, 'El orden no es válido.');
    const pagina = Math.max(1, Math.min(10_000, Number.parseInt(p.get('pagina') ?? '1', 10) || 1));
    const totales = bd.prepare(`SELECT count(*) AS total,
        coalesce(sum(CASE WHEN t.tipo = 'ingreso' THEN t.importe_cent END), 0) AS ingresos_cent,
        coalesce(sum(CASE WHEN t.tipo = 'gasto' THEN t.importe_cent END), 0) AS gastos_cent
      FROM transacciones t WHERE ${donde}`).get(...valores);
    const transacciones = bd.prepare(`SELECT t.id, t.tipo, t.importe_cent, t.categoria_id, t.fecha, t.descripcion,
        k.nombre AS categoria, k.color AS color
      FROM transacciones t LEFT JOIN categorias k ON k.id = t.categoria_id AND k.usuario_id = t.usuario_id
      WHERE ${donde} ORDER BY ${orden} LIMIT ? OFFSET ?`).all(...valores, POR_PAGINA, (pagina - 1) * POR_PAGINA);
    return { ...totales, pagina, por_pagina: POR_PAGINA, transacciones };
  }

  function validarTransaccion(uid, cuerpo) {
    const tipo = cuerpo.tipo;
    if (tipo !== 'ingreso' && tipo !== 'gasto') throw new ErrorHttp(400, 'Elige si es un ingreso o un gasto.');
    const importe = aCentimos(cuerpo.importe);
    if (importe === null) throw new ErrorHttp(400, 'El importe tiene que ser mayor que 0, con 2 decimales como mucho (por ejemplo, 12,50).');
    if (!esFecha(cuerpo.fecha)) throw new ErrorHttp(400, 'La fecha no es válida.');
    const descripcion = texto(cuerpo.descripcion ?? '', 'La descripción', 0, 140);
    let categoriaId = null;
    if (cuerpo.categoria_id !== null && cuerpo.categoria_id !== undefined && cuerpo.categoria_id !== '') {
      const cat = c.categoria.get(aId(cuerpo.categoria_id), uid);
      if (!cat) throw new ErrorHttp(400, 'La categoría no existe.');
      if (cat.tipo !== tipo) throw new ErrorHttp(400, `La categoría "${cat.nombre}" es de ${cat.tipo === 'gasto' ? 'gastos' : 'ingresos'}.`);
      categoriaId = cat.id;
    }
    return { tipo, importe_cent: importe, categoria_id: categoriaId, fecha: cuerpo.fecha, descripcion };
  }

  /**
   * 409 si el usuario ya tiene otra categoría del mismo tipo que se llama igual sin contar mayúsculas, tildes ni
   * espacios de más ("Mascotas", "mascotas" y "MÁSCOTAS" son la misma). `id` es la que se está editando (o null).
   */
  function nombreLibre(uid, tipo, nombre, id) {
    const clave = nombreComparable(nombre);
    const repetida = c.categorias.all(uid).some((k) => k.tipo === tipo && k.id !== id && nombreComparable(k.nombre) === clave);
    if (repetida) throw new ErrorHttp(409, 'Ya tienes una categoría con ese nombre.');
  }

  function validarCategoria(cuerpo, nueva) {
    const nombre = texto(cuerpo.nombre, 'El nombre', 1, 40);
    const tipo = cuerpo.tipo;
    if (nueva && tipo !== 'ingreso' && tipo !== 'gasto') throw new ErrorHttp(400, 'Elige si la categoría es de ingresos o de gastos.');
    const color = typeof cuerpo.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(cuerpo.color) ? cuerpo.color.toLowerCase() : null;
    if (!color) throw new ErrorHttp(400, 'El color no es válido.');
    return { nombre, tipo, color };
  }

  function validarObjetivo(cuerpo) {
    const nombre = texto(cuerpo.nombre, 'El nombre', 1, 60);
    const meta = aCentimos(cuerpo.meta);
    if (meta === null) throw new ErrorHttp(400, 'La meta tiene que ser un importe mayor que 0.');
    const ahorrado = aCentimosOCero(cuerpo.ahorrado);
    if (ahorrado === null) throw new ErrorHttp(400, 'Lo ahorrado tiene que ser un importe válido (o 0).');
    let fecha = null;
    if (cuerpo.fecha_limite) {
      if (!esFecha(cuerpo.fecha_limite)) throw new ErrorHttp(400, 'La fecha límite no es válida.');
      fecha = cuerpo.fecha_limite;
    }
    const color = typeof cuerpo.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(cuerpo.color) ? cuerpo.color.toLowerCase() : '#6366f1';
    return { nombre, meta_cent: meta, ahorrado_cent: ahorrado, fecha_limite: fecha, color };
  }

  // ---------- Panel ----------

  function resumen(uid, mes) {
    const inicio = `${mes}-01`;
    const fin = `${sumarMeses(mes, 1)}-01`;
    const delMes = c.totalesEntre.get(uid, inicio, fin);
    const anterior = c.totalesEntre.get(uid, `${sumarMeses(mes, -1)}-01`, inicio);
    const saldo = c.saldoHasta.get(uid, fin).saldo_cent;
    const ahorro = delMes.ingresos_cent - delMes.gastos_cent;
    return {
      mes,
      saldo_cent: saldo,
      ingresos_cent: delMes.ingresos_cent,
      gastos_cent: delMes.gastos_cent,
      ahorro_cent: ahorro,
      tasa_ahorro: delMes.ingresos_cent > 0 ? Math.round((ahorro / delMes.ingresos_cent) * 100) : null,
      anterior: { ingresos_cent: anterior.ingresos_cent, gastos_cent: anterior.gastos_cent,
        ahorro_cent: anterior.ingresos_cent - anterior.gastos_cent },
      gastos_por_categoria: c.gastosPorCategoria.all(uid, inicio, fin),
      ultimas: bd.prepare(`SELECT t.id, t.tipo, t.importe_cent, t.fecha, t.descripcion, t.categoria_id,
          k.nombre AS categoria, k.color AS color
        FROM transacciones t LEFT JOIN categorias k ON k.id = t.categoria_id AND k.usuario_id = t.usuario_id
        WHERE t.usuario_id = ? ORDER BY t.fecha DESC, t.id DESC LIMIT 5`).all(uid),
      presupuestos: presupuestosDelMes(uid, mes),
    };
  }

  function evolucion(uid, hasta, n) {
    const meses = ultimosMeses(hasta, n);
    const primero = `${meses[0]}-01`;
    const fin = `${sumarMeses(hasta, 1)}-01`;
    let saldo = c.saldoHasta.get(uid, primero).saldo_cent;
    /** @type {Map<string, {ingresos_cent:number,gastos_cent:number}>} */
    const porMes = new Map();
    for (const f of c.totalesPorMes.all(uid, primero, fin)) porMes.set(f.mes, f);
    return {
      meses: meses.map((mes) => {
        const f = porMes.get(mes) ?? { ingresos_cent: 0, gastos_cent: 0 };
        saldo += f.ingresos_cent - f.gastos_cent;
        return { mes, ingresos_cent: f.ingresos_cent, gastos_cent: f.gastos_cent,
          ahorro_cent: f.ingresos_cent - f.gastos_cent, saldo_cent: saldo };
      }),
    };
  }

  function presupuestosDelMes(uid, mes) {
    return c.presupuestosMes.all(`${mes}-01`, `${sumarMeses(mes, 1)}-01`, uid, mes).map((p) => ({
      ...p, porcentaje: porcentaje(p.gastado_cent, p.limite_cent), restante_cent: p.limite_cent - p.gastado_cent,
    }));
  }

  function conProgreso(o) {
    return { ...o, porcentaje: Math.min(100, porcentaje(o.ahorrado_cent, o.meta_cent)),
      falta_cent: Math.max(0, o.meta_cent - o.ahorrado_cent) };
  }

  function leerMes(valor, obligatorio = false) {
    if (valor === null || valor === undefined || valor === '') {
      if (obligatorio) throw new ErrorHttp(400, 'Falta el mes.');
      return mesDe(new Date(ahora()));
    }
    if (!esMes(valor)) throw new ErrorHttp(400, 'El mes no es válido (forma AAAA-MM).');
    return valor;
  }
}

// ---------- Ayudas comunes ----------

/** Consultas preparadas una sola vez (no en cada petición). Todas filtran por usuario. */
function consultas(bd) {
  const p = (sql) => bd.prepare(sql);
  return {
    usuarioPorEmail: p('SELECT id, nombre, email, clave_hash FROM usuarios WHERE email = ?'),
    usuarioNuevo: p('INSERT INTO usuarios (email, nombre, clave_hash) VALUES (?, ?, ?)'),
    sesion: p(`SELECT u.id, u.nombre, u.email FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = ? AND s.caduca > ?`),
    sesionNueva: p('INSERT INTO sesiones (token_hash, usuario_id, caduca) VALUES (?, ?, ?)'),
    sesionBorrar: p('DELETE FROM sesiones WHERE token_hash = ?'),
    sesionesCaducadas: p('DELETE FROM sesiones WHERE caduca <= ?'),
    intentoLeer: p('SELECT fallos, desde FROM intentos_entrada WHERE clave = ?'),
    intentoNuevo: p('INSERT OR REPLACE INTO intentos_entrada (clave, fallos, desde) VALUES (?, 1, ?)'),
    intentoSumar: p('UPDATE intentos_entrada SET fallos = fallos + 1 WHERE clave = ?'),
    intentoBorrar: p('DELETE FROM intentos_entrada WHERE clave = ?'),
    intentosViejos: p('DELETE FROM intentos_entrada WHERE desde < ?'),

    categorias: p('SELECT id, nombre, tipo, color FROM categorias WHERE usuario_id = ? ORDER BY tipo DESC, nombre COLLATE NOCASE'),
    categoria: p('SELECT id, nombre, tipo, color FROM categorias WHERE id = ? AND usuario_id = ?'),
    categoriaNueva: p('INSERT INTO categorias (usuario_id, nombre, tipo, color) VALUES (?, ?, ?, ?)'),
    categoriaCambiar: p('UPDATE categorias SET nombre = ?, color = ? WHERE id = ? AND usuario_id = ?'),
    categoriaBorrar: p('DELETE FROM categorias WHERE id = ? AND usuario_id = ?'),
    categoriaUsos: p('SELECT count(*) AS n FROM transacciones WHERE categoria_id = ? AND usuario_id = ?'),

    transaccion: p(`SELECT t.id, t.tipo, t.importe_cent, t.categoria_id, t.fecha, t.descripcion,
        k.nombre AS categoria, k.color AS color
      FROM transacciones t LEFT JOIN categorias k ON k.id = t.categoria_id AND k.usuario_id = t.usuario_id
      WHERE t.id = ? AND t.usuario_id = ?`),
    transaccionNueva: p(`INSERT INTO transacciones (usuario_id, tipo, importe_cent, categoria_id, fecha, descripcion)
      VALUES (?, ?, ?, ?, ?, ?)`),
    transaccionCambiar: p(`UPDATE transacciones SET tipo = ?, importe_cent = ?, categoria_id = ?, fecha = ?, descripcion = ?
      WHERE id = ? AND usuario_id = ?`),
    transaccionBorrar: p('DELETE FROM transacciones WHERE id = ? AND usuario_id = ?'),

    totalesEntre: p(`SELECT coalesce(sum(CASE WHEN tipo = 'ingreso' THEN importe_cent END), 0) AS ingresos_cent,
        coalesce(sum(CASE WHEN tipo = 'gasto' THEN importe_cent END), 0) AS gastos_cent
      FROM transacciones WHERE usuario_id = ? AND fecha >= ? AND fecha < ?`),
    saldoHasta: p(`SELECT coalesce(sum(CASE WHEN tipo = 'ingreso' THEN importe_cent ELSE -importe_cent END), 0) AS saldo_cent
      FROM transacciones WHERE usuario_id = ? AND fecha < ?`),
    totalesPorMes: p(`SELECT substr(fecha, 1, 7) AS mes,
        coalesce(sum(CASE WHEN tipo = 'ingreso' THEN importe_cent END), 0) AS ingresos_cent,
        coalesce(sum(CASE WHEN tipo = 'gasto' THEN importe_cent END), 0) AS gastos_cent
      FROM transacciones WHERE usuario_id = ? AND fecha >= ? AND fecha < ? GROUP BY mes`),
    gastosPorCategoria: p(`SELECT t.categoria_id, coalesce(k.nombre, 'Sin categoría') AS categoria,
        coalesce(k.color, '#94a3b8') AS color, sum(t.importe_cent) AS total_cent
      FROM transacciones t LEFT JOIN categorias k ON k.id = t.categoria_id AND k.usuario_id = t.usuario_id
      WHERE t.usuario_id = ? AND t.tipo = 'gasto' AND t.fecha >= ? AND t.fecha < ?
      GROUP BY t.categoria_id ORDER BY total_cent DESC`),

    presupuestosMes: p(`SELECT b.id, b.categoria_id, b.mes, b.limite_cent, k.nombre AS categoria, k.color AS color,
        coalesce((SELECT sum(t.importe_cent) FROM transacciones t WHERE t.usuario_id = b.usuario_id
          AND t.categoria_id = b.categoria_id AND t.tipo = 'gasto' AND t.fecha >= ? AND t.fecha < ?), 0) AS gastado_cent
      FROM presupuestos b JOIN categorias k ON k.id = b.categoria_id AND k.usuario_id = b.usuario_id
      WHERE b.usuario_id = ? AND b.mes = ? ORDER BY k.nombre COLLATE NOCASE`),
    presupuesto: p('SELECT id FROM presupuestos WHERE id = ? AND usuario_id = ?'),
    presupuestoGuardar: p(`INSERT INTO presupuestos (usuario_id, categoria_id, mes, limite_cent) VALUES (?, ?, ?, ?)
      ON CONFLICT (usuario_id, categoria_id, mes) DO UPDATE SET limite_cent = excluded.limite_cent`),
    presupuestosCopiar: p(`INSERT OR IGNORE INTO presupuestos (usuario_id, categoria_id, mes, limite_cent)
      SELECT ?, categoria_id, ?, limite_cent FROM presupuestos WHERE usuario_id = ? AND mes = ?`),
    presupuestoBorrar: p('DELETE FROM presupuestos WHERE id = ? AND usuario_id = ?'),

    objetivos: p(`SELECT id, nombre, meta_cent, ahorrado_cent, fecha_limite, color FROM objetivos WHERE usuario_id = ?
      ORDER BY (ahorrado_cent >= meta_cent), coalesce(fecha_limite, '9999-12-31'), id`),
    objetivo: p('SELECT id, nombre, meta_cent, ahorrado_cent, fecha_limite, color FROM objetivos WHERE id = ? AND usuario_id = ?'),
    objetivoNuevo: p(`INSERT INTO objetivos (usuario_id, nombre, meta_cent, ahorrado_cent, fecha_limite, color)
      VALUES (?, ?, ?, ?, ?, ?)`),
    objetivoCambiar: p(`UPDATE objetivos SET nombre = ?, meta_cent = ?, ahorrado_cent = ?, fecha_limite = ?, color = ?
      WHERE id = ? AND usuario_id = ?`),
    objetivoAhorrado: p('UPDATE objetivos SET ahorrado_cent = ? WHERE id = ? AND usuario_id = ?'),
    objetivoBorrar: p('DELETE FROM objetivos WHERE id = ? AND usuario_id = ?'),
  };
}

/** Envía una respuesta JSON con las cabeceras de seguridad. */
function enviarJson(res, estado, datos) {
  const cuerpo = JSON.stringify(datos);
  res.writeHead(estado, {
    ...CABECERAS_SEGURIDAD,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
    'Cache-Control': 'no-store',
  });
  res.end(cuerpo);
}

/** Lee el cuerpo JSON de la petición (como mucho 32 KB). Devuelve siempre un objeto. */
async function leerJson(pet) {
  const tipo = String(pet.headers['content-type'] ?? '');
  const trozos = [];
  let largo = 0;
  for await (const trozo of pet) {
    largo += trozo.length;
    if (largo > MAX_CUERPO) throw new ErrorHttp(413, 'La petición es demasiado grande.');
    trozos.push(trozo);
  }
  if (largo === 0) return {};
  if (!tipo.startsWith('application/json')) throw new ErrorHttp(415, 'Los datos tienen que ir en JSON.');
  let datos;
  try { datos = JSON.parse(Buffer.concat(trozos).toString('utf8')); } catch { throw new ErrorHttp(400, 'Los datos no se entienden (JSON no válido).'); }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new ErrorHttp(400, 'Los datos tienen que ser un objeto.');
  return datos;
}

/** Número de id válido (entero positivo) o null. */
function aId(valor) {
  const texto = String(valor ?? '');
  if (!/^[1-9]\d{0,15}$/.test(texto)) return null;
  const n = Number(texto);
  return Number.isSafeInteger(n) ? n : null;
}

/** Respuesta del registro cuando no se puede crear la cuenta con ese correo (no dice si ya existe). */
export const MENSAJE_REGISTRO_FALLIDO = 'No se ha podido crear la cuenta con esos datos. Si ya tienes cuenta, entra con tu correo y tu contraseña.';

/**
 * Nombre para comparar: sin tildes, sin mayúsculas, sin caracteres invisibles (de anchura cero) y con los espacios
 * seguidos contados como uno. La ñ se conserva ("Año" y "Ano" son distintas).
 */
function nombreComparable(nombre) {
  return String(nombre).replace(/\p{Cf}/gu, '').normalize('NFC').toLocaleLowerCase('es').split('ñ').map(textoPlano).join('ñ')
    .replace(/\s+/g, ' ').trim();
}

/** Comprueba que existe (y es del usuario, porque las consultas filtran por él); si no, 404. */
function existe(fila) {
  if (!fila) throw new ErrorHttp(404, 'No existe (o no es tuyo).');
  return fila;
}

/** Guarda y convierte el error de "repetido" de SQLite en un mensaje claro. */
function guardarUnico(fn) {
  try {
    return fn();
  } catch (e) {
    if (String(e?.message).includes('UNIQUE')) throw new ErrorHttp(409, 'Ya tienes una categoría con ese nombre.');
    throw e;
  }
}

/** Texto obligatorio u opcional, sin espacios a los lados, con largo máximo. */
function texto(valor, nombre, min, max) {
  if (typeof valor !== 'string') throw new ErrorHttp(400, `${nombre} tiene un formato no válido.`);
  const t = valor.trim().replace(/[\u0000-\u001f\u007f]/g, ' ');
  if (t.length < min) throw new ErrorHttp(400, `Falta ${nombre.toLowerCase()}.`);
  if (t.length > max) throw new ErrorHttp(400, `${nombre} tiene demasiados caracteres (máximo ${max}).`);
  return t;
}

function leerEmail(valor) {
  const email = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErrorHttp(400, 'El correo no es válido.');
  return email;
}

function leerClave(valor) {
  if (typeof valor !== 'string' || valor.length < 8) throw new ErrorHttp(400, 'La contraseña tiene que tener al menos 8 caracteres.');
  if (valor.length > 200) throw new ErrorHttp(400, 'La contraseña es demasiado larga (máximo 200 caracteres).');
  return valor;
}
