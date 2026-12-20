// Pruebas de las correcciones de la auditoría del supervisor de la app Nexo (tarea 5, buzon/PROPUESTAS/
// AUDITORIA-app-nexo.md): fallo 3 (anillo al 100 %), fallo 6 (categorías repetidas) y fallo 7 (registro con un correo
// que ya tiene cuenta). Los fallos 1, 2, 4, 5 y 8 son de la pantalla: los comprueba scripts/capturas-navegador.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { abrirBd } from '../app/bd.mjs';
import { crearServidor, MENSAJE_REGISTRO_FALLIDO } from '../app/servidor.mjs';
import { caminoTrozo } from '../public/graficos.js';

// ---------- Fallo 3: el camino del anillo ----------

/** Lee los arcos ("A") de un camino SVG con su punto de salida y de llegada. */
function arcos(camino) {
  const fichas = camino.match(/[MALZ]|-?\d+(?:\.\d+)?/g);
  const lista = [];
  let actual = null;
  let inicioTramo = null;
  for (let i = 0; i < fichas.length;) {
    const orden = fichas[i++];
    if (orden === 'M' || orden === 'L') {
      actual = [Number(fichas[i++]), Number(fichas[i++])];
      if (orden === 'M') inicioTramo = actual;
    } else if (orden === 'A') {
      const [rx, ry, , grande, sentido, x, y] = fichas.slice(i, i + 7).map(Number);
      i += 7;
      lista.push({ rx, ry, grande, sentido, desde: actual, hasta: [x, y] });
      actual = [x, y];
    } else if (orden === 'Z') {
      actual = inicioTramo;
    } else {
      throw new Error(`Orden inesperada en el camino: ${orden}`);
    }
  }
  return lista;
}

const igual = (a, b) => a[0] === b[0] && a[1] === b[1];

test('fallo 3: un trozo del 100 % (o casi) se dibuja como anillo entero, no como un arco que desaparece', () => {
  for (const fraccion of [1, 0.99999, 0.999999, 0.99995]) {
    const camino = caminoTrozo(-Math.PI / 2, fraccion, 100, 64);
    const lista = arcos(camino);
    assert.equal(lista.length, 4, `${fraccion}: dos medios arcos por fuera y dos por dentro (${camino})`);
    for (const a of lista) {
      assert.ok(!igual(a.desde, a.hasta), `${fraccion}: ningún arco empieza y acaba en el mismo punto (${camino})`);
    }
    assert.deepEqual(lista.map((a) => a.rx), [100, 100, 64, 64], `${fraccion}: radios de fuera y de dentro`);
    // Las dos mitades de cada circunferencia vuelven al punto de salida (la vuelta se cierra).
    assert.ok(igual(lista[1].hasta, lista[0].desde), `${fraccion}: la circunferencia de fuera se cierra`);
    assert.ok(igual(lista[3].hasta, lista[2].desde), `${fraccion}: la de dentro se cierra`);
    assert.equal((camino.match(/M/g) ?? []).length, 2, 'dos tramos: el borde de fuera y el hueco de dentro');
  }
});

test('fallo 3: el arco de dentro de antes (99,999 % redondeado a 2 decimales) sí desaparecía', () => {
  // La fórmula anterior: un solo arco hasta el 99,999 %. En el borde de dentro (radio 64) su principio y su final
  // quedaban en el mismo punto ("0.00" y "-0.00"), y un arco SVG así no se dibuja: desaparecía el hueco y salía un
  // círculo lleno. Esta prueba deja escrito por qué hace falta caminoTrozo. (Comparado como números.)
  const p = (a, radio) => [Number((Math.cos(a) * radio).toFixed(2)), Number((Math.sin(a) * radio).toFixed(2))];
  const inicio = -Math.PI / 2;
  assert.ok(igual(p(inicio, 64), p(inicio + 0.99999 * Math.PI * 2, 64)));
});

test('fallo 3: los trozos normales siguen siendo un solo arco por fuera y otro por dentro', () => {
  for (const [fraccion, grande] of [[0.25, 0], [0.5, 0], [0.75, 1], [0.999, 1]]) {
    const camino = caminoTrozo(-Math.PI / 2, fraccion, 100, 64);
    const lista = arcos(camino);
    assert.equal(lista.length, 2, `${fraccion}: ${camino}`);
    assert.equal(lista[0].grande, grande, `${fraccion}: arco grande si pasa de media vuelta`);
    for (const a of lista) assert.ok(!igual(a.desde, a.hasta), `${fraccion}: el arco se ve`);
  }
  // Un cuarto de vuelta desde arriba acaba a la derecha.
  assert.deepEqual(arcos(caminoTrozo(-Math.PI / 2, 0.25, 100, 64))[0].hasta, [100, 0]);
});

// ---------- Fallos 6 y 7: el servidor ----------

const publico = fileURLToPath(new URL('../public', import.meta.url));
let bd;
let servidor;
let base;

before(async () => {
  bd = abrirBd(':memory:');
  servidor = crearServidor({ bd, publico, ahora: () => Date.parse('2026-12-15T12:00:00Z') });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => { servidor.close(); bd.close(); });

/** Un "navegador" con su cookie de sesión. */
class Cliente {
  cookie = '';
  async pedir(metodo, ruta, datos) {
    const headers = {};
    if (metodo !== 'GET') headers['X-Nexo'] = '1';
    if (this.cookie) headers.Cookie = this.cookie;
    if (datos !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(`${base}${ruta}`, { method: metodo, headers, body: datos === undefined ? undefined : JSON.stringify(datos) });
    const setCookie = r.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    return { estado: r.status, cuerpo: await r.json(), setCookie };
  }
}

let contador = 0;
async function nuevoUsuario() {
  bd.prepare("DELETE FROM intentos_entrada WHERE clave LIKE 'registro:%'").run();
  const c = new Cliente();
  contador += 1;
  c.email = `auditoria${contador}@example.com`;
  const r = await c.pedir('POST', '/api/registro', { nombre: 'Prueba', email: c.email, clave: 'clave-de-prueba-1' });
  assert.equal(r.estado, 201, JSON.stringify(r.cuerpo));
  return c;
}

test('fallo 6: no deja crear ni renombrar categorías repetidas cambiando mayúsculas, tildes o espacios', async () => {
  const c = await nuevoUsuario();
  const nueva = (nombre, tipo = 'gasto') => c.pedir('POST', '/api/categorias', { nombre, tipo, color: '#123456' });
  assert.equal((await nueva('Mascotas')).estado, 201);
  for (const repetido of ['mascotas', 'MASCOTAS', 'Máscotas', '  mascotas  ', 'MÀSCOTAS']) {
    const r = await nueva(repetido);
    assert.equal(r.estado, 409, `"${repetido}" es la misma categoría que "Mascotas"`);
    assert.equal(r.cuerpo.error, 'Ya tienes una categoría con ese nombre.');
  }
  // Con las categorías iniciales también ("Alimentación" ya existe).
  assert.equal((await nueva('ALIMENTACION')).estado, 409);
  assert.equal((await nueva('Comida  de   casa')).estado, 201);
  assert.equal((await nueva('comida de casa')).estado, 409, 'los espacios seguidos cuentan como uno');
  assert.equal((await nueva('Mas\u200bcotas')).estado, 409, 'un carácter invisible no la hace distinta');
  assert.equal((await nueva('Año nuevo')).estado, 201);
  assert.equal((await nueva('Ano nuevo')).estado, 201, 'la ñ no es una n con tilde: son nombres distintos');
  assert.equal((await nueva('AÑO NUEVO')).estado, 409);
  // En otro tipo sí vale (como antes), y otro usuario puede tener la suya.
  assert.equal((await nueva('mascotas', 'ingreso')).estado, 201);
  const otro = await nuevoUsuario();
  assert.equal((await otro.pedir('POST', '/api/categorias', { nombre: 'MASCOTAS', tipo: 'gasto', color: '#123456' })).estado, 201);

  // Renombrar: no a otra que ya existe; sí cambiar las mayúsculas o el color de la misma.
  const lista = (await c.pedir('GET', '/api/categorias')).cuerpo.categorias;
  const id = lista.find((k) => k.nombre === 'Mascotas' && k.tipo === 'gasto').id;
  assert.equal((await c.pedir('PUT', `/api/categorias/${id}`, { nombre: 'alimentación', color: '#123456' })).estado, 409);
  const misma = await c.pedir('PUT', `/api/categorias/${id}`, { nombre: 'MASCOTAS', color: '#654321' });
  assert.equal(misma.estado, 200);
  assert.equal(misma.cuerpo.categoria.nombre, 'MASCOTAS');
  // Una repetida creada antes del arreglo (se mete a mano en la base de datos) se puede seguir editando: cambiar su
  // color o sus mayúsculas no choca con su gemela.
  const uid = bd.prepare('SELECT usuario_id FROM categorias WHERE id = ?').get(id).usuario_id;
  const gemela = Number(bd.prepare("INSERT INTO categorias (usuario_id, nombre, tipo, color) VALUES (?, 'mascotas', 'gasto', '#000000')").run(uid).lastInsertRowid);
  assert.equal((await c.pedir('PUT', `/api/categorias/${gemela}`, { nombre: 'mascotas', color: '#ffffff' })).estado, 200);
  assert.equal((await c.pedir('PUT', `/api/categorias/${gemela}`, { nombre: 'Mascotas', color: '#ffffff' })).estado, 200);
  assert.equal((await c.pedir('PUT', `/api/categorias/${gemela}`, { nombre: 'Alimentacion', color: '#ffffff' })).estado, 409);
});

test('fallo 7: el registro con un correo que ya tiene cuenta no lo dice, y la app sigue funcionando', async () => {
  const ana = await nuevoUsuario();
  bd.prepare("DELETE FROM intentos_entrada WHERE clave LIKE 'registro:%'").run();
  const repetido = await new Cliente().pedir('POST', '/api/registro', { nombre: 'Otra', email: ana.email.toUpperCase(), clave: 'otra-clave-larga' });
  assert.equal(repetido.estado, 409);
  assert.equal(repetido.cuerpo.error, MENSAJE_REGISTRO_FALLIDO);
  assert.equal(repetido.setCookie, null, 'no abre ninguna sesión');
  // El mensaje no dice que el correo exista.
  assert.doesNotMatch(repetido.cuerpo.error, /ya (hay|existe)|ese correo|registrad/i);
  assert.doesNotMatch(repetido.cuerpo.error, new RegExp(ana.email.split('@')[0], 'i'));
  // La cuenta de Ana no cambia: sigue entrando con su contraseña, y la nueva no vale.
  assert.equal((await new Cliente().pedir('POST', '/api/entrar', { email: ana.email, clave: 'clave-de-prueba-1' })).estado, 200);
  assert.equal((await new Cliente().pedir('POST', '/api/entrar', { email: ana.email, clave: 'otra-clave-larga' })).estado, 401);
  // Un correo nuevo sigue creando la cuenta.
  assert.equal((await new Cliente().pedir('POST', '/api/registro', { nombre: 'Nueva', email: 'nueva-auditoria@example.com', clave: 'clave-larga-1' })).estado, 201);
});

test('fallo 7: el correo repetido calcula la huella de la contraseña igual que uno nuevo (el tiempo no lo delata)', async () => {
  const ana = await nuevoUsuario();
  const medir = async (email) => {
    bd.prepare("DELETE FROM intentos_entrada WHERE clave LIKE 'registro:%'").run();
    const t = performance.now();
    await new Cliente().pedir('POST', '/api/registro', { nombre: 'X', email, clave: 'clave-larga-de-prueba' });
    return performance.now() - t;
  };
  const existentes = [];
  const nuevos = [];
  for (let i = 0; i < 3; i++) {
    existentes.push(await medir(ana.email));
    nuevos.push(await medir(`tiempo${i}@example.com`));
  }
  const mediana = (v) => v.sort((a, b) => a - b)[1];
  // Antes, el correo repetido respondía sin calcular scrypt (mucho más rápido). Ahora los dos lo calculan: el repetido
  // no puede tardar menos de la mitad que uno nuevo (margen amplio para no fallar en un ordenador cargado).
  assert.ok(mediana(existentes) > mediana(nuevos) / 2, `repetido ${mediana(existentes).toFixed(1)} ms, nuevo ${mediana(nuevos).toFixed(1)} ms`);
});
