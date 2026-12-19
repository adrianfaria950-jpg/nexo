// Pruebas del contador de minutos de nexo (scripts/minutos-github.mjs), con casos inventados (sin llamar a GitHub).
// Copia de tests/plantillas-minutos.test.mjs de sistema-agentes, con las rutas de nexo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AVISO, LIMITE_MES, mesAnterior, minutosTrabajo, recogerEjecuciones, repositorio, resumenMinutos, textoMinutos, todasLasPaginas, trabajoDelMes, trozosDelMes } from '../scripts/minutos-github.mjs';

const trabajo = (inicio, fin, extra = {}) => ({
  started_at: `2026-12-13T10:${inicio}Z`,
  completed_at: `2026-12-13T10:${fin}Z`,
  runner_name: 'GitHub Actions 1',
  conclusion: 'success',
  ...extra,
});

test('minutos: cada trabajo, redondeado al minuto hacia arriba; 0 si no empezó, se saltó o no tuvo equipo', () => {
  assert.equal(minutosTrabajo(trabajo('00:00', '00:01')), 1);
  assert.equal(minutosTrabajo(trabajo('00:00', '01:00')), 1);
  assert.equal(minutosTrabajo(trabajo('00:00', '01:01')), 2);
  assert.equal(minutosTrabajo(trabajo('00:00', '28:23')), 29);
  assert.equal(minutosTrabajo(trabajo('00:00', '00:00')), 0);
  assert.equal(minutosTrabajo(trabajo('00:00', '05:00', { conclusion: 'skipped' })), 0, 'PR en borrador: saltado');
  assert.equal(minutosTrabajo(trabajo('00:00', '00:03', { runner_name: '' })), 0, 'Bloqueado por GitHub: sin equipo');
  assert.equal(minutosTrabajo({ ...trabajo('00:00', '00:03'), started_at: null }), 0);
});

test('minutos: total del mes, por flujo y de una rama; aviso desde el 70 %', () => {
  const casos = [
    { nombre: 'CI', rama: 'a', trabajos: [trabajo('00:00', '28:01')] },
    { nombre: 'Lighthouse', rama: 'a', trabajos: [trabajo('00:00', '03:30')] },
    { nombre: 'CI', rama: 'b', trabajos: [trabajo('00:00', '10:00'), trabajo('00:00', '00:30', { conclusion: 'skipped' })] },
  ];
  const r = resumenMinutos(casos, 'a');
  assert.deepEqual(r, { total: 43, porFlujo: { CI: 39, Lighthouse: 4 }, deLaRama: 33, porcentaje: 2, aviso: false });
  assert.equal(LIMITE_MES, 2000);
  assert.equal(AVISO, 0.7);
  // 1.399 minutos: sin aviso; 1.400 (el 70 %): con aviso.
  const mucho = (m) => [{ nombre: 'CI', rama: 'x', trabajos: Array.from({ length: m }, () => trabajo('00:00', '01:00')) }];
  assert.equal(resumenMinutos(mucho(1399)).aviso, false);
  assert.equal(resumenMinutos(mucho(1400)).aviso, true);
  assert.match(textoMinutos(resumenMinutos(mucho(1400)), null, '2026-12'), /1400 de 2000 \(70 %\)[\s\S]*AVISO/);
  assert.doesNotMatch(textoMinutos(r, 'a', '2026-12'), /AVISO/);
  assert.match(textoMinutos(r, 'a', '2026-12'), /De la rama a: 33 min/);
});

test('minutos: el mes se consulta por semanas hasta su último día de verdad (30 días, febrero, bisiesto)', () => {
  assert.deepEqual(trozosDelMes('2026-12'), ['2026-12-01..2026-12-07', '2026-12-08..2026-12-14', '2026-12-15..2026-12-21', '2026-12-22..2026-12-28', '2026-12-29..2026-12-31']);
  assert.equal(trozosDelMes('2026-11').at(-1), '2026-11-29..2026-11-30');
  assert.equal(trozosDelMes('2027-02').at(-1), '2027-02-22..2027-02-28');
  assert.equal(trozosDelMes('2028-02').at(-1), '2028-02-29..2028-02-29');
  for (const malo of ['2026-13', '2026-00', '26-12', '2026-1', '2026-12-01']) assert.throws(() => trozosDelMes(malo), /Mes no válido/);
});

test('minutos: un reintento cuenta en el mes en que empezó, no en el de la ejecución (lección de Codex)', () => {
  const en = (dia, extra = {}) => ({ ...trabajo('00:00', '10:00'), started_at: `${dia}T23:50:00Z`, completed_at: `${dia}T23:59:59Z`, ...extra });
  // Creada el 30 de noviembre (intento 1) y relanzada el 1 de diciembre (intento 2).
  const relanzada = [{ nombre: 'CI', rama: 'a', trabajos: [en('2026-11-30'), en('2026-12-01')] }];
  assert.equal(resumenMinutos(relanzada, 'a', '2026-12').total, 10, 'diciembre: solo el reintento');
  assert.equal(resumenMinutos(relanzada, 'a', '2026-11').total, 10, 'noviembre: solo el primer intento');
  assert.equal(resumenMinutos(relanzada, 'a').total, 20, 'sin mes: los dos');
  assert.equal(trabajoDelMes({ started_at: null }, '2026-12'), false, 'sin empezar no es de ningún mes');
  assert.equal(trabajoDelMes(en('2026-12-31'), '2026-12'), true);
  assert.equal(trabajoDelMes(en('2027-01-01'), '2026-12'), false);
  assert.equal(mesAnterior('2026-12'), '2026-11');
  assert.equal(mesAnterior('2027-01'), '2026-12');
  assert.throws(() => mesAnterior('2026-13'), /Mes no válido/);
});

test('minutos: se leen todas las páginas de GitHub y falla si faltan elementos (lección de Codex)', async () => {
  // GitHub simulado: 250 trabajos de 100 en 100 (3 páginas).
  const simulado = (total, cortaEn = Infinity) => {
    const pedidas = [];
    const pedir = async (ruta) => {
      pedidas.push(ruta);
      const pagina = Number(new URL(ruta, 'https://x/').searchParams.get('page'));
      const desde = (pagina - 1) * 100;
      const hasta = Math.min(desde + 100, total, cortaEn);
      return { total_count: total, jobs: Array.from({ length: Math.max(hasta - desde, 0) }, (_, i) => ({ id: desde + i })) };
    };
    return { pedir, pedidas };
  };
  const g = simulado(250);
  const todos = await todasLasPaginas('runs/1/jobs?filter=all', 'jobs', g.pedir);
  assert.equal(todos.length, 250, 'las 3 páginas, no solo la primera');
  assert.deepEqual(todos.map((t) => t.id), Array.from({ length: 250 }, (_, i) => i), 'cada trabajo una vez');
  assert.deepEqual(g.pedidas, [1, 2, 3].map((n) => `runs/1/jobs?filter=all&per_page=100&page=${n}`));
  // Justo 100: pide una página más, vacía, y termina.
  assert.equal((await todasLasPaginas('r?a=1', 'jobs', simulado(100).pedir)).length, 100);
  // GitHub dice 250 pero deja de dar en 120: error, no una cuenta corta.
  await assert.rejects(todasLasPaginas('r?a=1', 'jobs', simulado(250, 120).pedir), /GitHub dio 120 de 250/);
});

test('minutos: el mes recoge todas las páginas de trabajos y los reintentos de ejecuciones del mes anterior (lección de Codex)', async () => {
  const pagina = (lista, ruta) => {
    const n = Number(new URL(ruta, 'https://x/').searchParams.get('page'));
    return lista.slice((n - 1) * 100, n * 100);
  };
  const enDic = (i) => ({ id: i, started_at: '2026-12-02T10:00:00Z', completed_at: '2026-12-02T10:01:00Z', runner_name: 'r', conclusion: 'success' });
  // Ejecución 1 (creada el 2 de diciembre): 150 trabajos de 1 minuto. Ejecución 2 (creada el 30 de noviembre):
  // un intento en noviembre y un reintento el 1 de diciembre. Ejecución 3 (noviembre, sin reintento): no se consulta.
  const trabajos = {
    1: Array.from({ length: 150 }, (_, i) => enDic(i)),
    2: [
      { ...enDic(0), started_at: '2026-11-30T23:00:00Z', completed_at: '2026-11-30T23:05:00Z' },
      { ...enDic(1), started_at: '2026-12-01T00:10:00Z', completed_at: '2026-12-01T00:12:00Z' },
    ],
  };
  const pedidas = [];
  const pedir = async (ruta) => {
    pedidas.push(ruta);
    const runs = ruta.match(/runs\/(\d+)\/jobs\?filter=all/);
    if (runs) {
      const lista = trabajos[runs[1]];
      return { total_count: lista.length, jobs: pagina(lista, ruta) };
    }
    const creado = new URL(ruta, 'https://x/').searchParams.get('created');
    const lista = [];
    if (creado === '2026-12-01..2026-12-07') lista.push({ id: 1, name: 'CI', head_branch: 'a', updated_at: '2026-12-02T10:01:00Z' });
    if (creado === '2026-11-29..2026-11-30') {
      lista.push({ id: 2, name: 'CI', head_branch: 'b', updated_at: '2026-12-01T00:12:00Z' });
      lista.push({ id: 3, name: 'CI', head_branch: 'c', updated_at: '2026-11-30T12:00:00Z' });
    }
    return { total_count: lista.length, workflow_runs: pagina(lista, ruta) };
  };
  const datos = await recogerEjecuciones('2026-12', 'persona-inventada/mi-proyecto', pedir);
  assert.ok(pedidas.every((r) => r.startsWith('repos/persona-inventada/mi-proyecto/actions/runs')), 'siempre el repositorio dado');
  assert.deepEqual(datos.map((d) => [d.rama, d.trabajos.length]), [['b', 2], ['a', 150]]);
  assert.ok(!pedidas.some((r) => r.includes('runs/3/')), 'la de noviembre sin reintento no se consulta');
  const r = resumenMinutos(datos, 'a', '2026-12');
  assert.equal(r.deLaRama, 150, 'los 150 trabajos, de las 2 páginas');
  assert.equal(r.total, 152, '150 + el reintento de diciembre (2 min), sin el intento de noviembre');
});

test('minutos: el repositorio sale de REPOSITORIO o de "origin", y nunca se inventa', () => {
  assert.equal(repositorio('persona-inventada/mi-proyecto', ''), 'persona-inventada/mi-proyecto');
  assert.equal(repositorio('', 'https://github.com/persona-inventada/mi-proyecto.git\n'), 'persona-inventada/mi-proyecto');
  assert.equal(repositorio(undefined, `git${'@'}github.com:persona-inventada/mi.proyecto.git`), 'persona-inventada/mi.proyecto');
  assert.equal(repositorio(undefined, 'https://github.com/persona-inventada/mi-proyecto'), 'persona-inventada/mi-proyecto');
  // La variable manda sobre "origin".
  assert.equal(repositorio('otra/cosa', 'https://github.com/persona-inventada/mi-proyecto'), 'otra/cosa');
  for (const malo of ['sin-barra', 'a/b/c', '../x', 'a b/c']) assert.throws(() => repositorio(malo, ''), /REPOSITORIO no válido/);
  for (const origin of ['', 'https://gitlab.com/a/b.git', '/tmp/repo-local', null]) {
    assert.throws(() => repositorio(undefined, origin), /No sé qué repositorio contar/);
  }
});

// ---- Correcciones de la Revisión propia del PR 8 de sistema-agentes ----

test('minutos: "origin" solo vale si es de github.com de verdad, y el nombre nunca es "." ni ".."', () => {
  for (const origin of [
    'https://mygithub.com/a/b',
    'https://otro.example/github.com/a/b.git',
    'https://github.com.example/a/b',
    'https://github.com/a/b/c',
    'https://github.com/a/..',
  ]) {
    assert.throws(() => repositorio(undefined, origin), /No sé qué repositorio contar/, origin);
  }
  assert.equal(repositorio(undefined, `https://usuario${'@'}github.com/persona-inventada/mi-proyecto.git`), 'persona-inventada/mi-proyecto');
  assert.equal(repositorio(undefined, `ssh://git${'@'}github.com/persona-inventada/mi-proyecto.git`), 'persona-inventada/mi-proyecto');
  for (const malo of ['a/..', 'a/.']) assert.throws(() => repositorio(malo, ''), /REPOSITORIO no válido/, malo);
  assert.equal(repositorio('a/.b', ''), 'a/.b');
});

test('minutos: el programa entero lee REPOSITORIO y para con un mensaje claro si no vale (sin llamar a GitHub)', () => {
  const programa = join(import.meta.dirname, '..', 'scripts', 'minutos-github.mjs');
  // Con un PATH vacío no hay "gh": si el programa intentara consultar GitHub, fallaría con otro mensaje.
  const r = spawnSync(process.execPath, [programa], { env: { REPOSITORIO: 'no-vale', PATH: '' }, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /REPOSITORIO no válido: no-vale/);
  // Sin REPOSITORIO y fuera de un repositorio de git: tampoco se inventa uno.
  const fuera = mkdtempSync(join(tmpdir(), 'minutos-fuera-'));
  try {
    const s = spawnSync(process.execPath, [programa], { cwd: fuera, env: { PATH: process.env.PATH, GIT_CEILING_DIRECTORIES: tmpdir() }, encoding: 'utf8' });
    assert.notEqual(s.status, 0);
    assert.match(s.stderr, /No sé qué repositorio contar/);
  } finally {
    rmSync(fuera, { recursive: true, force: true });
  }
});

// ---- Propia de nexo (PR #4, Codex ronda 1) ----

test('minutos: cuenta el reintento de una ejecución creada dos meses antes (GitHub deja relanzar hasta 30 días después)', async () => {
  // Ejecución creada el 31 de enero y relanzada el 1 de marzo: su trabajo de marzo (10 minutos) cuenta en marzo.
  const trabajos = [
    { id: 0, started_at: '2027-01-31T23:00:00Z', completed_at: '2027-01-31T23:05:00Z', runner_name: 'r', conclusion: 'success' },
    { id: 1, started_at: '2027-03-01T00:00:00Z', completed_at: '2027-03-01T00:10:00Z', runner_name: 'r', conclusion: 'success' },
  ];
  const pedir = async (ruta) => {
    if (/runs\/7\/jobs\?filter=all/.test(ruta)) return { total_count: trabajos.length, jobs: trabajos };
    const creado = new URL(ruta, 'https://x/').searchParams.get('created');
    const lista = creado === '2027-01-29..2027-01-31' ? [{ id: 7, name: 'CI', head_branch: 'a', updated_at: '2027-03-01T00:10:00Z' }] : [];
    return { total_count: lista.length, workflow_runs: lista };
  };
  const r = resumenMinutos(await recogerEjecuciones('2027-03', 'persona-inventada/mi-proyecto', pedir), 'a', '2027-03');
  assert.equal(r.total, 10, 'el reintento de marzo cuenta; el intento de enero no');
});
