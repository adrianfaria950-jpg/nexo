// Pruebas del servidor de Nexo de punta a punta: arrancan el servidor de verdad (en un puerto libre, con una base de
// datos en memoria) y le hablan por HTTP como lo haría el navegador.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBd } from '../app/bd.mjs';
import { crearServidor, COOKIE } from '../app/servidor.mjs';

const publico = fileURLToPath(new URL('../public', import.meta.url));
let bd;
let servidor;
let base;
let reloj = Date.parse('2026-12-15T12:00:00Z');

before(async () => {
  bd = abrirBd(':memory:');
  servidor = crearServidor({ bd, publico, ahora: () => reloj });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => { servidor.close(); bd.close(); });

/** Un "navegador" con su cookie de sesión. */
class Cliente {
  cookie = '';
  async pedir(metodo, ruta, datos, { cabeceras = {}, sinNexo = false } = {}) {
    const headers = { ...cabeceras };
    if (!sinNexo && metodo !== 'GET') headers['X-Nexo'] = '1';
    if (this.cookie) headers.Cookie = this.cookie;
    if (datos !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(`${base}${ruta}`, { method: metodo, headers, body: datos === undefined ? undefined : JSON.stringify(datos) });
    const setCookie = r.headers.get('set-cookie');
    if (setCookie) {
      const valor = setCookie.split(';')[0];
      this.cookie = valor.endsWith('=') ? '' : valor;
    }
    const tipo = r.headers.get('content-type') ?? '';
    const cuerpo = tipo.includes('json') ? await r.json() : await r.text();
    return { estado: r.status, cuerpo, cabeceras: r.headers, setCookie };
  }
}

let contador = 0;
async function nuevoUsuario(nombre = 'Prueba') {
  // Todas las pruebas salen de la misma IP: se vacía el contador de cuentas nuevas (su límite tiene su propia prueba).
  bd.prepare("DELETE FROM intentos_entrada WHERE clave LIKE 'registro:%'").run();
  const c = new Cliente();
  contador += 1;
  const email = `usuario${contador}@example.com`;
  const r = await c.pedir('POST', '/api/registro', { nombre, email, clave: 'clave-de-prueba-1' });
  assert.equal(r.estado, 201, JSON.stringify(r.cuerpo));
  const cats = (await c.pedir('GET', '/api/categorias')).cuerpo.categorias;
  c.email = email;
  c.cat = (n) => cats.find((x) => x.nombre === n).id;
  return c;
}

test('sirve la aplicación con cabeceras de seguridad y no deja leer archivos fuera de public/', async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<title>Nexo/);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  for (const ruta of ['/../package.json', '/%2e%2e/package.json', '/app/servidor.mjs', '/datos/nexo.db']) {
    const malo = await fetch(`${base}${ruta}`);
    assert.equal(malo.status, 404, ruta);
  }
  assert.equal((await fetch(`${base}/salud`)).status, 200);
});

test('registro: crea la cuenta con categorías iniciales, abre sesión y valida los datos', async () => {
  const c = new Cliente();
  const malos = [
    [{ nombre: '', email: 'a@example.com', clave: 'clave-larga-1' }, 'nombre'],
    [{ nombre: 'A', email: 'no-es-correo', clave: 'clave-larga-1' }, 'correo'],
    [{ nombre: 'A', email: 'a@example.com', clave: 'corta' }, '8 caracteres'],
  ];
  for (const [datos, texto] of malos) {
    const r = await c.pedir('POST', '/api/registro', datos);
    assert.equal(r.estado, 400);
    assert.match(r.cuerpo.error, new RegExp(texto));
  }
  const r = await c.pedir('POST', '/api/registro', { nombre: 'Ana', email: 'Ana.Registro@Example.com', clave: 'clave-larga-1' });
  assert.equal(r.estado, 201);
  assert.equal(r.cuerpo.usuario.email, 'ana.registro@example.com');
  assert.match(r.setCookie, new RegExp(`^${COOKIE}=[A-Za-z0-9_-]{40,};`));
  assert.match(r.setCookie, /HttpOnly/);
  assert.match(r.setCookie, /SameSite=Lax/);
  const cats = (await c.pedir('GET', '/api/categorias')).cuerpo.categorias;
  assert.equal(cats.length, 10);
  assert.ok(cats.some((x) => x.tipo === 'ingreso') && cats.some((x) => x.tipo === 'gasto'));
  const repetido = await new Cliente().pedir('POST', '/api/registro', { nombre: 'Otra', email: 'ana.registro@example.com', clave: 'clave-larga-2' });
  assert.equal(repetido.estado, 409);
});

test('como mucho 10 cuentas nuevas por IP cada 15 minutos', async () => {
  bd.prepare('DELETE FROM intentos_entrada').run();
  try {
    for (let i = 0; i < 10; i++) {
      const r = await new Cliente().pedir('POST', '/api/registro', { nombre: 'R', email: `limite${i}@example.com`, clave: 'clave-larga-1' });
      assert.equal(r.estado, 201);
    }
    const r = await new Cliente().pedir('POST', '/api/registro', { nombre: 'R', email: 'limite10@example.com', clave: 'clave-larga-1' });
    assert.equal(r.estado, 429);
  } finally {
    bd.prepare('DELETE FROM intentos_entrada').run();
  }
});

test('la contraseña no se guarda tal cual y la sesión solo se guarda como huella', async () => {
  const c = await nuevoUsuario();
  const fila = bd.prepare('SELECT clave_hash FROM usuarios WHERE email = ?').get(c.email);
  assert.match(fila.clave_hash, /^scrypt\$/);
  assert.ok(!fila.clave_hash.includes('clave-de-prueba-1'));
  const token = c.cookie.split('=')[1];
  const sesiones = bd.prepare('SELECT token_hash FROM sesiones').all().map((s) => s.token_hash);
  assert.ok(!sesiones.includes(token));
});

test('entrar, comprobar la sesión y salir', async () => {
  const c = await nuevoUsuario('Bea');
  const otro = new Cliente();
  assert.equal((await otro.pedir('GET', '/api/sesion')).cuerpo.usuario, null);
  const mal = await otro.pedir('POST', '/api/entrar', { email: c.email, clave: 'otra-clave' });
  assert.equal(mal.estado, 401);
  assert.equal(mal.cuerpo.error, 'El correo o la contraseña no son correctos.');
  const noExiste = await otro.pedir('POST', '/api/entrar', { email: 'nadie@example.com', clave: 'otra-clave' });
  assert.equal(noExiste.cuerpo.error, mal.cuerpo.error, 'no se dice si el correo existe');
  const bien = await otro.pedir('POST', '/api/entrar', { email: c.email.toUpperCase(), clave: 'clave-de-prueba-1' });
  assert.equal(bien.estado, 200);
  assert.equal((await otro.pedir('GET', '/api/sesion')).cuerpo.usuario.nombre, 'Bea');
  const cookieVieja = otro.cookie;
  const salir = await otro.pedir('POST', '/api/salir');
  assert.equal(salir.estado, 200);
  assert.match(salir.setCookie, /Max-Age=0/);
  // La cookie vieja ya no vale aunque alguien la hubiera copiado.
  const r = await fetch(`${base}/api/resumen`, { headers: { Cookie: cookieVieja } });
  assert.equal(r.status, 401);
});

test('la sesión caduca a los 30 días', async () => {
  const c = await nuevoUsuario();
  const antes = reloj;
  reloj += 31 * 24 * 60 * 60 * 1000;
  try {
    assert.equal((await c.pedir('GET', '/api/resumen')).estado, 401);
  } finally {
    reloj = antes;
  }
});

test('demasiados intentos fallidos con un correo bloquean la entrada 15 minutos', async () => {
  bd.prepare('DELETE FROM intentos_entrada').run();
  const c = await nuevoUsuario();
  const atacante = new Cliente();
  for (let i = 0; i < 8; i++) assert.equal((await atacante.pedir('POST', '/api/entrar', { email: c.email, clave: `mala-${i}` })).estado, 401);
  const bloqueado = await atacante.pedir('POST', '/api/entrar', { email: c.email, clave: 'clave-de-prueba-1' });
  assert.equal(bloqueado.estado, 429);
  const antes = reloj;
  reloj += 16 * 60 * 1000;
  try {
    assert.equal((await atacante.pedir('POST', '/api/entrar', { email: c.email, clave: 'clave-de-prueba-1' })).estado, 200);
  } finally {
    reloj = antes;
    bd.prepare('DELETE FROM intentos_entrada').run();
  }
});

test('30 intentos fallidos desde una misma IP (con correos distintos) bloquean esa IP', async () => {
  bd.prepare('DELETE FROM intentos_entrada').run();
  const c = await nuevoUsuario();
  const atacante = new Cliente();
  try {
    for (let i = 0; i < 30; i++) assert.equal((await atacante.pedir('POST', '/api/entrar', { email: `probando${i}@example.com`, clave: 'mala' })).estado, 401);
    assert.equal((await atacante.pedir('POST', '/api/entrar', { email: c.email, clave: 'clave-de-prueba-1' })).estado, 429);
  } finally {
    bd.prepare('DELETE FROM intentos_entrada').run();
  }
});

test('sin la cabecera X-Nexo o desde otra web, los cambios se rechazan (CSRF)', async () => {
  const c = await nuevoUsuario();
  const datos = { tipo: 'gasto', importe: '10', fecha: '2026-12-01' };
  assert.equal((await c.pedir('POST', '/api/transacciones', datos, { sinNexo: true })).estado, 403);
  assert.equal((await c.pedir('POST', '/api/transacciones', datos, { cabeceras: { Origin: 'https://otra-web.example' } })).estado, 403);
  assert.equal((await c.pedir('POST', '/api/registro', { nombre: 'X', email: 'x@example.com', clave: 'clave-larga-1' }, { sinNexo: true })).estado, 403);
  assert.equal((await c.pedir('POST', '/api/transacciones', datos, { cabeceras: { Origin: base } })).estado, 201);
});

test('sin sesión la API responde 401 y no da datos', async () => {
  const anonimo = new Cliente();
  for (const ruta of ['/api/resumen', '/api/transacciones', '/api/categorias', '/api/objetivos', '/api/presupuestos', '/api/exportar.csv', '/api/evolucion']) {
    assert.equal((await anonimo.pedir('GET', ruta)).estado, 401, ruta);
  }
});

test('transacciones: crear, editar, eliminar y validar', async () => {
  const c = await nuevoUsuario();
  const creada = await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '45,90', fecha: '2026-12-03', categoria_id: c.cat('Alimentación'), descripcion: '  Compra  ' });
  assert.equal(creada.estado, 201);
  const t = creada.cuerpo.transaccion;
  assert.equal(t.importe_cent, 4590);
  assert.equal(t.descripcion, 'Compra');
  assert.equal(t.categoria, 'Alimentación');

  const editada = await c.pedir('PUT', `/api/transacciones/${t.id}`, { tipo: 'ingreso', importe: '100', fecha: '2026-12-04', categoria_id: c.cat('Nómina'), descripcion: 'Devolución' });
  assert.equal(editada.estado, 200);
  assert.equal(editada.cuerpo.transaccion.tipo, 'ingreso');
  assert.equal(editada.cuerpo.transaccion.importe_cent, 10000);

  const malos = [
    [{ tipo: 'otro', importe: '1', fecha: '2026-12-01' }, 'ingreso o un gasto'],
    [{ tipo: 'gasto', importe: '0', fecha: '2026-12-01' }, 'mayor que 0'],
    [{ tipo: 'gasto', importe: '-3', fecha: '2026-12-01' }, 'mayor que 0'],
    [{ tipo: 'gasto', importe: '1', fecha: '2026-02-30' }, 'fecha'],
    [{ tipo: 'gasto', importe: '1', fecha: '2026-12-01', categoria_id: c.cat('Nómina') }, 'es de ingresos'],
    [{ tipo: 'gasto', importe: '1', fecha: '2026-12-01', descripcion: 'x'.repeat(141) }, 'demasiados caracteres'],
  ];
  for (const [datos, texto] of malos) {
    const r = await c.pedir('POST', '/api/transacciones', datos);
    assert.equal(r.estado, 400, JSON.stringify(datos));
    assert.match(r.cuerpo.error, new RegExp(texto));
  }

  assert.equal((await c.pedir('DELETE', `/api/transacciones/${t.id}`)).estado, 200);
  assert.equal((await c.pedir('DELETE', `/api/transacciones/${t.id}`)).estado, 404);
  assert.equal((await c.pedir('GET', '/api/transacciones')).cuerpo.total, 0);
});

test('separación de datos: un usuario no ve, no cambia y no borra nada de otro', async () => {
  const ana = await nuevoUsuario('Ana');
  const luis = await nuevoUsuario('Luis');
  const t = (await ana.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '500', fecha: '2026-12-01', categoria_id: ana.cat('Vivienda'), descripcion: 'Secreto de Ana' })).cuerpo.transaccion;
  const o = (await ana.pedir('POST', '/api/objetivos', { nombre: 'Meta de Ana', meta: '1000' })).cuerpo.objetivo;
  await ana.pedir('PUT', '/api/presupuestos', { mes: '2026-12', categoria_id: ana.cat('Vivienda'), limite: '600' });
  const presuAna = (await ana.pedir('GET', '/api/presupuestos?mes=2026-12')).cuerpo.presupuestos[0];

  // Luis no ve nada de Ana.
  assert.equal((await luis.pedir('GET', '/api/transacciones')).cuerpo.total, 0);
  assert.equal((await luis.pedir('GET', '/api/transacciones?q=Secreto')).cuerpo.total, 0);
  assert.equal((await luis.pedir('GET', '/api/objetivos')).cuerpo.objetivos.length, 0);
  assert.equal((await luis.pedir('GET', '/api/presupuestos?mes=2026-12')).cuerpo.presupuestos.length, 0);
  assert.equal((await luis.pedir('GET', '/api/resumen?mes=2026-12')).cuerpo.gastos_cent, 0);
  assert.ok(!(await luis.pedir('GET', '/api/exportar.csv')).cuerpo.includes('Secreto'));
  const catsLuis = (await luis.pedir('GET', '/api/categorias')).cuerpo.categorias.map((x) => x.id);
  assert.ok(!catsLuis.includes(ana.cat('Vivienda')));

  // Luis no puede cambiar ni borrar lo de Ana (404, como si no existiera).
  assert.equal((await luis.pedir('PUT', `/api/transacciones/${t.id}`, { tipo: 'gasto', importe: '1', fecha: '2026-12-01' })).estado, 404);
  assert.equal((await luis.pedir('DELETE', `/api/transacciones/${t.id}`)).estado, 404);
  assert.equal((await luis.pedir('PUT', `/api/objetivos/${o.id}`, { nombre: 'Robado', meta: '1' })).estado, 404);
  assert.equal((await luis.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '5' })).estado, 404);
  assert.equal((await luis.pedir('DELETE', `/api/objetivos/${o.id}`)).estado, 404);
  assert.equal((await luis.pedir('DELETE', `/api/presupuestos/${presuAna.id}`)).estado, 404);
  assert.equal((await luis.pedir('PUT', `/api/categorias/${ana.cat('Vivienda')}`, { nombre: 'X', color: '#000000' })).estado, 404);
  assert.equal((await luis.pedir('DELETE', `/api/categorias/${ana.cat('Vivienda')}`)).estado, 404);
  // Ni usar una categoría de Ana en sus transacciones o presupuestos.
  assert.equal((await luis.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '1', fecha: '2026-12-01', categoria_id: ana.cat('Vivienda') })).estado, 400);
  assert.equal((await luis.pedir('PUT', '/api/presupuestos', { mes: '2026-12', categoria_id: ana.cat('Vivienda'), limite: '1' })).estado, 400);

  // Lo de Ana sigue igual.
  const deAna = (await ana.pedir('GET', '/api/transacciones')).cuerpo.transacciones;
  assert.equal(deAna.length, 1);
  assert.equal(deAna[0].descripcion, 'Secreto de Ana');
  assert.equal((await ana.pedir('GET', '/api/objetivos')).cuerpo.objetivos[0].nombre, 'Meta de Ana');
});

test('historial: buscador, filtros, orden, totales y páginas', async () => {
  const c = await nuevoUsuario();
  const alta = (tipo, importe, fecha, cat, descripcion) => c.pedir('POST', '/api/transacciones', { tipo, importe, fecha, categoria_id: c.cat(cat), descripcion });
  await alta('ingreso', '2000', '2026-11-01', 'Nómina', 'Nómina noviembre');
  await alta('gasto', '700', '2026-11-02', 'Vivienda', 'Alquiler');
  await alta('gasto', '55,20', '2026-11-10', 'Alimentación', 'Supermercado 50%_off');
  await alta('gasto', '30', '2026-12-05', 'Ocio', 'Cine');
  await alta('ingreso', '2000', '2026-12-01', 'Nómina', 'Nómina diciembre');

  const q = async (params) => (await c.pedir('GET', `/api/transacciones?${new URLSearchParams(params)}`)).cuerpo;
  assert.equal((await q({})).total, 5);
  assert.equal((await q({ q: 'nómina' })).total, 2);
  assert.equal((await q({ q: 'alimentación' })).total, 1, 'busca también por el nombre de la categoría');
  assert.equal((await q({ q: '50%_' })).total, 1, '% y _ se buscan como texto');
  assert.equal((await q({ q: '%' })).total, 1);
  assert.equal((await q({ tipo: 'gasto' })).total, 3);
  assert.equal((await q({ categoria: String(c.cat('Vivienda')) })).total, 1);
  assert.equal((await q({ desde: '2026-12-01', hasta: '2026-12-31' })).total, 2);
  assert.equal((await q({ min: '50', max: '700' })).total, 2);
  const porImporte = await q({ orden: 'importe_asc', tipo: 'gasto' });
  assert.deepEqual(porImporte.transacciones.map((t) => t.importe_cent), [3000, 5520, 70000]);
  const todos = await q({});
  assert.equal(todos.ingresos_cent, 400000);
  assert.equal(todos.gastos_cent, 78520);
  assert.equal(todos.transacciones[0].fecha, '2026-12-05', 'las más recientes primero');
  for (const malo of [{ tipo: 'x' }, { desde: 'ayer' }, { orden: 'id; DROP TABLE' }, { categoria: 'abc' }, { min: '-1' }]) {
    assert.equal((await c.pedir('GET', `/api/transacciones?${new URLSearchParams(malo)}`)).estado, 400, JSON.stringify(malo));
  }
  for (let i = 0; i < 52; i++) await alta('gasto', '1', '2026-10-01', 'Ocio', `Café ${i}`);
  const p1 = await q({});
  const p2 = await q({ pagina: '2' });
  assert.equal(p1.transacciones.length, 50);
  assert.equal(p2.transacciones.length, 7);
  assert.equal(p2.total, 57);
});

test('panel: saldo, ingresos, gastos, ahorro del mes, comparación y evolución', async () => {
  const c = await nuevoUsuario();
  const alta = (tipo, importe, fecha, cat) => c.pedir('POST', '/api/transacciones', { tipo, importe, fecha, categoria_id: cat && c.cat(cat) });
  await alta('ingreso', '1000', '2026-10-15', 'Nómina');
  await alta('gasto', '200', '2026-10-20', 'Ocio');
  await alta('ingreso', '2000', '2026-11-01', 'Nómina');
  await alta('gasto', '500', '2026-11-03', 'Vivienda');
  await alta('ingreso', '2500', '2026-12-01', 'Nómina');
  await alta('gasto', '750', '2026-12-02', 'Vivienda');
  await alta('gasto', '250', '2026-12-09', 'Alimentación');
  await alta('gasto', '100', '2026-12-31', null);
  await alta('gasto', '999', '2027-01-01', 'Ocio'); // del mes siguiente: no cuenta en diciembre

  const r = (await c.pedir('GET', '/api/resumen?mes=2026-12')).cuerpo;
  assert.equal(r.ingresos_cent, 250000);
  assert.equal(r.gastos_cent, 110000);
  assert.equal(r.ahorro_cent, 140000);
  assert.equal(r.tasa_ahorro, 56);
  assert.equal(r.saldo_cent, (1000 - 200 + 2000 - 500 + 2500 - 750 - 250 - 100) * 100);
  assert.deepEqual(r.anterior, { ingresos_cent: 200000, gastos_cent: 50000, ahorro_cent: 150000 });
  assert.deepEqual(r.gastos_por_categoria.map((g) => [g.categoria, g.total_cent]), [['Vivienda', 75000], ['Alimentación', 25000], ['Sin categoría', 10000]]);
  assert.equal(r.ultimas.length, 5);

  const vacio = (await c.pedir('GET', '/api/resumen?mes=2026-06')).cuerpo;
  assert.equal(vacio.tasa_ahorro, null, 'sin ingresos no se divide entre cero');
  assert.equal(vacio.saldo_cent, 0);

  const evo = (await c.pedir('GET', '/api/evolucion?mes=2026-12&meses=3')).cuerpo.meses;
  assert.deepEqual(evo.map((m) => m.mes), ['2026-10', '2026-11', '2026-12']);
  assert.deepEqual(evo.map((m) => m.saldo_cent), [80000, 230000, 370000]);
  assert.deepEqual(evo.map((m) => m.ahorro_cent), [80000, 150000, 140000]);
  const evo6 = (await c.pedir('GET', '/api/evolucion?mes=2027-01&meses=6')).cuerpo.meses;
  assert.equal(evo6.length, 6);
  assert.equal(evo6[5].saldo_cent, 370000 - 99900);
  assert.equal((await c.pedir('GET', '/api/evolucion?meses=7')).estado, 400);
  assert.equal((await c.pedir('GET', '/api/resumen?mes=2026-13')).estado, 400);
  // Sin mes, usa el mes del reloj del servidor (diciembre de 2026 en estas pruebas).
  assert.equal((await c.pedir('GET', '/api/resumen')).cuerpo.mes, '2026-12');
});

test('categorías: crear, renombrar, no repetir y borrar deja las transacciones sin categoría', async () => {
  const c = await nuevoUsuario();
  const nueva = await c.pedir('POST', '/api/categorias', { nombre: 'Mascotas', tipo: 'gasto', color: '#AA22CC' });
  assert.equal(nueva.estado, 201);
  assert.equal(nueva.cuerpo.categoria.color, '#aa22cc');
  const id = nueva.cuerpo.categoria.id;
  assert.equal((await c.pedir('POST', '/api/categorias', { nombre: 'Mascotas', tipo: 'gasto', color: '#000000' })).estado, 409);
  assert.equal((await c.pedir('POST', '/api/categorias', { nombre: 'Mascotas', tipo: 'ingreso', color: '#000000' })).estado, 201, 'mismo nombre en otro tipo sí vale');
  assert.equal((await c.pedir('POST', '/api/categorias', { nombre: 'Mala', tipo: 'gasto', color: 'red' })).estado, 400);
  assert.equal((await c.pedir('POST', '/api/categorias', { nombre: 'Mala', tipo: 'otro', color: '#000000' })).estado, 400);
  const renombrada = await c.pedir('PUT', `/api/categorias/${id}`, { nombre: 'Animales', color: '#112233', tipo: 'ingreso' });
  assert.equal(renombrada.cuerpo.categoria.nombre, 'Animales');
  assert.equal(renombrada.cuerpo.categoria.tipo, 'gasto', 'el tipo no cambia al editar');
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '20', fecha: '2026-12-01', categoria_id: id });
  await c.pedir('PUT', '/api/presupuestos', { mes: '2026-12', categoria_id: id, limite: '50' });
  const borrada = await c.pedir('DELETE', `/api/categorias/${id}`);
  assert.equal(borrada.cuerpo.transacciones_sin_categoria, 1);
  const t = (await c.pedir('GET', '/api/transacciones')).cuerpo.transacciones[0];
  assert.equal(t.categoria_id, null);
  assert.equal((await c.pedir('GET', '/api/transacciones?categoria=ninguna')).cuerpo.total, 1);
  assert.equal((await c.pedir('GET', '/api/presupuestos?mes=2026-12')).cuerpo.presupuestos.length, 0);
});

test('presupuestos: guardar, cambiar, gastado del mes, copiar del mes anterior y borrar', async () => {
  const c = await nuevoUsuario();
  const ocio = c.cat('Ocio');
  assert.equal((await c.pedir('PUT', '/api/presupuestos', { mes: '2026-11', categoria_id: ocio, limite: '100' })).estado, 200);
  assert.equal((await c.pedir('PUT', '/api/presupuestos', { mes: '2026-11', categoria_id: ocio, limite: '120,50' })).cuerpo.presupuestos[0].limite_cent, 12050);
  assert.equal((await c.pedir('PUT', '/api/presupuestos', { mes: '2026-11', categoria_id: c.cat('Nómina'), limite: '10' })).estado, 400, 'solo categorías de gasto');
  assert.equal((await c.pedir('PUT', '/api/presupuestos', { mes: '2026-11', categoria_id: ocio, limite: '0' })).estado, 400);
  assert.equal((await c.pedir('PUT', '/api/presupuestos', { categoria_id: ocio, limite: '10' })).estado, 400, 'falta el mes');
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '130', fecha: '2026-11-20', categoria_id: ocio });
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '99', fecha: '2026-12-01', categoria_id: ocio });
  const nov = (await c.pedir('GET', '/api/presupuestos?mes=2026-11')).cuerpo.presupuestos[0];
  assert.equal(nov.gastado_cent, 13000);
  assert.equal(nov.porcentaje, 108);
  assert.equal(nov.restante_cent, -950);

  const copia = await c.pedir('POST', '/api/presupuestos/copiar', { mes: '2026-12' });
  assert.equal(copia.cuerpo.copiados, 1);
  assert.equal(copia.cuerpo.presupuestos[0].gastado_cent, 9900);
  assert.equal((await c.pedir('POST', '/api/presupuestos/copiar', { mes: '2026-12' })).cuerpo.copiados, 0, 'no duplica');
  const id = copia.cuerpo.presupuestos[0].id;
  assert.equal((await c.pedir('DELETE', `/api/presupuestos/${id}`)).estado, 200);
  assert.equal((await c.pedir('GET', '/api/presupuestos?mes=2026-12')).cuerpo.presupuestos.length, 0);
  assert.equal((await c.pedir('GET', '/api/presupuestos?mes=2026-11')).cuerpo.presupuestos.length, 1);
});

test('objetivos: crear, aportar, retirar, progreso, editar y borrar', async () => {
  const c = await nuevoUsuario();
  const r = await c.pedir('POST', '/api/objetivos', { nombre: 'Viaje', meta: '1000', ahorrado: '250', fecha_limite: '2027-06-30', color: '#14b8a6' });
  assert.equal(r.estado, 201);
  const o = r.cuerpo.objetivo;
  assert.equal(o.porcentaje, 25);
  assert.equal(o.falta_cent, 75000);
  const aportado = (await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '800' })).cuerpo.objetivo;
  assert.equal(aportado.ahorrado_cent, 105000);
  assert.equal(aportado.porcentaje, 100, 'el progreso no pasa de 100 %');
  assert.equal(aportado.falta_cent, 0);
  const retirado = (await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '5,50', retirar: true })).cuerpo.objetivo;
  assert.equal(retirado.ahorrado_cent, 104450);
  assert.equal((await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '2000', retirar: true })).estado, 400, 'no se retira más de lo ahorrado');
  assert.equal((await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '0' })).estado, 400);
  const editado = await c.pedir('PUT', `/api/objetivos/${o.id}`, { nombre: 'Viaje largo', meta: '2000', ahorrado: '1044,50', fecha_limite: null, color: '#000000' });
  assert.equal(editado.cuerpo.objetivo.porcentaje, 52);
  assert.equal(editado.cuerpo.objetivo.fecha_limite, null);
  assert.equal((await c.pedir('POST', '/api/objetivos', { nombre: 'Malo', meta: '0' })).estado, 400);
  assert.equal((await c.pedir('POST', '/api/objetivos', { nombre: 'Malo', meta: '10', fecha_limite: '2027-02-31' })).estado, 400);
  assert.equal((await c.pedir('DELETE', `/api/objetivos/${o.id}`)).estado, 200);
  assert.equal((await c.pedir('GET', '/api/objetivos')).cuerpo.objetivos.length, 0);
});

test('exportar CSV: solo las del usuario, con los filtros, fórmulas desactivadas y descarga', async () => {
  const c = await nuevoUsuario();
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '12,30', fecha: '2026-12-02', categoria_id: c.cat('Ocio'), descripcion: '=1+1' });
  await c.pedir('POST', '/api/transacciones', { tipo: 'ingreso', importe: '1000', fecha: '2026-11-01', categoria_id: c.cat('Nómina'), descripcion: 'Sueldo' });
  const r = await c.pedir('GET', '/api/exportar.csv');
  assert.equal(r.estado, 200);
  assert.match(r.cabeceras.get('content-type'), /text\/csv/);
  assert.match(r.cabeceras.get('content-disposition'), /attachment; filename="nexo-transacciones-2026-12-15\.csv"/);
  const lineas = r.cuerpo.replace(/^\uFEFF/, '').trim().split('\r\n');
  assert.equal(lineas.length, 3);
  assert.equal(lineas[1], "2026-12-02;Gasto;Ocio;'=1+1;-12,30");
  assert.equal(lineas[2], '2026-11-01;Ingreso;Nómina;Sueldo;1000,00');
  const filtrado = await c.pedir('GET', '/api/exportar.csv?tipo=ingreso');
  assert.equal(filtrado.cuerpo.replace(/^\uFEFF/, '').trim().split('\r\n').length, 2);
});

test('peticiones raras: JSON roto, cuerpo enorme, ids no válidos y rutas que no existen', async () => {
  const c = await nuevoUsuario();
  const roto = await fetch(`${base}/api/transacciones`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', Cookie: c.cookie }, body: '{roto' });
  assert.equal(roto.status, 400);
  const lista = await fetch(`${base}/api/transacciones`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', Cookie: c.cookie }, body: '[1,2]' });
  assert.equal(lista.status, 400);
  const enorme = await fetch(`${base}/api/transacciones`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', Cookie: c.cookie }, body: JSON.stringify({ descripcion: 'x'.repeat(40_000) }) });
  assert.equal(enorme.status, 413);
  const sinJson = await fetch(`${base}/api/transacciones`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'text/plain', Cookie: c.cookie }, body: 'hola' });
  assert.equal(sinJson.status, 415);
  for (const ruta of ['/api/transacciones/abc', '/api/transacciones/1.5', '/api/transacciones/-1', '/api/transacciones/0']) {
    assert.equal((await c.pedir('DELETE', ruta)).estado, 404, ruta);
  }
  assert.equal((await c.pedir('GET', '/api/no-existe')).estado, 404);
  assert.equal((await c.pedir('GET', '/api/objetivos/1/aportar/mas')).estado, 404);
  const cookieFalsa = await fetch(`${base}/api/resumen`, { headers: { Cookie: `${COOKIE}=inventada` } });
  assert.equal(cookieFalsa.status, 401);
});

test('objetivos con 0 € ahorrados: se crean y se editan aunque el formulario envíe "0,00"', async () => {
  const c = await nuevoUsuario();
  const o = (await c.pedir('POST', '/api/objetivos', { nombre: 'Sin ahorro', meta: '300', ahorrado: '0,00' })).cuerpo.objetivo;
  assert.equal(o.ahorrado_cent, 0);
  const editado = await c.pedir('PUT', `/api/objetivos/${o.id}`, { nombre: 'Sin ahorro', meta: '300,00', ahorrado: '0,00', fecha_limite: null, color: '#6366f1' });
  assert.equal(editado.estado, 200, JSON.stringify(editado.cuerpo));
  assert.equal((await c.pedir('PUT', `/api/objetivos/${o.id}`, { nombre: 'X', meta: '300', ahorrado: '-1' })).estado, 400);
});

test('retirar de un objetivo: justo todo deja 0; un céntimo más da error', async () => {
  const c = await nuevoUsuario();
  const o = (await c.pedir('POST', '/api/objetivos', { nombre: 'Hucha', meta: '100', ahorrado: '20' })).cuerpo.objetivo;
  assert.equal((await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '20,01', retirar: true })).estado, 400);
  const r = await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '20', retirar: true });
  assert.equal(r.estado, 200);
  assert.equal(r.cuerpo.objetivo.ahorrado_cent, 0);
  assert.equal((await c.pedir('POST', `/api/objetivos/${o.id}/aportar`, { importe: '0,01', retirar: true })).estado, 400);
});

test('evolución: el saldo del primer mes incluye lo anterior a la ventana', async () => {
  const c = await nuevoUsuario();
  await c.pedir('POST', '/api/transacciones', { tipo: 'ingreso', importe: '1000', fecha: '2026-01-31' });
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '20', fecha: '2026-12-01' });
  const meses = (await c.pedir('GET', '/api/evolucion?mes=2026-12&meses=3')).cuerpo.meses;
  assert.deepEqual(meses.map((m) => m.saldo_cent), [100000, 100000, 98000]);
});

test('tasa de ahorro: se redondea al entero más cercano y puede ser negativa', async () => {
  const c = await nuevoUsuario();
  await c.pedir('POST', '/api/transacciones', { tipo: 'ingreso', importe: '300', fecha: '2026-08-01' });
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '100', fecha: '2026-08-02' });
  assert.equal((await c.pedir('GET', '/api/resumen?mes=2026-08')).cuerpo.tasa_ahorro, 67);
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '350', fecha: '2026-08-03' });
  assert.equal((await c.pedir('GET', '/api/resumen?mes=2026-08')).cuerpo.tasa_ahorro, -50);
});

test('el buscador no distingue tildes, eñes ni mayúsculas', async () => {
  const c = await nuevoUsuario();
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '5', fecha: '2026-12-01', descripcion: 'ÓPTICA Ñandú' });
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '5', fecha: '2026-12-01', descripcion: 'óptica minúscula' });
  const q = async (texto) => (await c.pedir('GET', `/api/transacciones?q=${encodeURIComponent(texto)}`)).cuerpo.total;
  assert.equal(await q('óptica'), 2);
  assert.equal(await q('OPTICA'), 2);
  assert.equal(await q('ñandú'), 1);
  assert.equal(await q('nandu'), 1);
  assert.equal(await q('alimentacion'), 0);
  await c.pedir('POST', '/api/transacciones', { tipo: 'gasto', importe: '5', fecha: '2026-12-01', categoria_id: c.cat('Alimentación'), descripcion: 'compra' });
  assert.equal(await q('ALIMENTACION'), 1, 'también busca por el nombre de la categoría sin tildes');
});

test('con dos proxies de confianza, la IP es la penúltima de X-Forwarded-For', async () => {
  const bd2 = abrirBd(':memory:');
  const s2 = crearServidor({ bd: bd2, publico, detrasDeProxy: 2, ahora: () => reloj });
  await new Promise((r) => s2.listen(0, '127.0.0.1', r));
  const base2 = `http://127.0.0.1:${s2.address().port}`;
  try {
    for (let i = 0; i < 30; i++) {
      await fetch(`${base2}/api/entrar`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.${i}, 7.7.7.7, 172.16.0.${i}` }, body: JSON.stringify({ email: `y${i}@example.com`, clave: 'mala' }) });
    }
    const filas = bd2.prepare("SELECT clave, fallos FROM intentos_entrada WHERE clave LIKE 'ip:%'").all();
    assert.deepEqual(filas.map((f) => [f.clave, f.fallos]), [['ip:7.7.7.7', 30]]);
  } finally {
    s2.close();
    bd2.close();
  }
});

test('los intentos de más de 15 minutos se borran de la base de datos', async () => {
  bd.prepare('DELETE FROM intentos_entrada').run();
  const c = new Cliente();
  await c.pedir('POST', '/api/entrar', { email: 'viejo@example.com', clave: 'mala' });
  const antes = reloj;
  reloj += 16 * 60 * 1000;
  try {
    await c.pedir('POST', '/api/entrar', { email: 'nuevo@example.com', clave: 'mala' });
    const claves = bd.prepare('SELECT clave FROM intentos_entrada').all().map((f) => f.clave);
    assert.ok(!claves.includes('email:viejo@example.com'));
    assert.ok(claves.includes('email:nuevo@example.com'));
  } finally {
    reloj = antes;
    bd.prepare('DELETE FROM intentos_entrada').run();
  }
});

test('detrás de un proxy, la IP inventada en X-Forwarded-For no salta el límite; con HTTPS manda HSTS y cookie Secure', async () => {
  const bd2 = abrirBd(':memory:');
  const s2 = crearServidor({ bd: bd2, publico, detrasDeProxy: 1, cookieSegura: true, ahora: () => reloj });
  await new Promise((r) => s2.listen(0, '127.0.0.1', r));
  const base2 = `http://127.0.0.1:${s2.address().port}`;
  try {
    const registro = await fetch(`${base2}/api/registro`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': '9.9.9.9' }, body: JSON.stringify({ nombre: 'P', email: 'proxy@example.com', clave: 'clave-larga-1' }) });
    assert.equal(registro.status, 201);
    assert.match(registro.headers.get('set-cookie'), /; Secure/);
    assert.equal(registro.headers.get('strict-transport-security'), 'max-age=31536000');
    for (let i = 0; i < 30; i++) {
      // El atacante cambia el primer valor en cada intento; el último (el del proxy) es siempre el mismo.
      const r = await fetch(`${base2}/api/entrar`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.${i}, 9.9.9.9` }, body: JSON.stringify({ email: `x${i}@example.com`, clave: 'mala' }) });
      assert.equal(r.status, 401);
    }
    const bloqueado = await fetch(`${base2}/api/entrar`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': '1.2.3.4, 9.9.9.9' }, body: JSON.stringify({ email: 'proxy@example.com', clave: 'clave-larga-1' }) });
    assert.equal(bloqueado.status, 429);
    const otraIp = await fetch(`${base2}/api/entrar`, { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': '8.8.8.8' }, body: JSON.stringify({ email: 'proxy@example.com', clave: 'clave-larga-1' }) });
    assert.equal(otraIp.status, 200);
  } finally {
    s2.close();
    bd2.close();
  }
});

test('registrar un correo que ya existe también cuenta para el límite de cuentas por IP', async () => {
  bd.prepare('DELETE FROM intentos_entrada').run();
  const c = await nuevoUsuario();
  try {
    // La cuenta de nuevoUsuario ya contó 1: 9 intentos repetidos más llegan al límite de 10.
    for (let i = 0; i < 9; i++) assert.equal((await new Cliente().pedir('POST', '/api/registro', { nombre: 'R', email: c.email, clave: 'clave-larga-1' })).estado, 409);
    assert.equal((await new Cliente().pedir('POST', '/api/registro', { nombre: 'R', email: c.email, clave: 'clave-larga-1' })).estado, 429);
  } finally {
    bd.prepare('DELETE FROM intentos_entrada').run();
  }
});
