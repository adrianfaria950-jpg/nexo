// Pruebas mínimas de los guiones que pide la skill cerrar-tarea: scripts/cierre-notas.mjs y scripts/despertares.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ruta = (nombre) => fileURLToPath(new URL(`../scripts/${nombre}`, import.meta.url));

function conArchivo(contenido, guion, argumentos) {
  const carpeta = mkdtempSync(join(tmpdir(), 'guion-'));
  try {
    const archivo = join(carpeta, 'notas.md');
    writeFileSync(archivo, contenido);
    return spawnSync(process.execPath, [ruta(guion), archivo, ...argumentos], { encoding: 'utf8' });
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

test('cierre-notas: todas las notas pasadas sale 0', () => {
  const notas = '- [x] 19-12-2026, 12:30 · EMPEZAR: inicio → pasada a docs/ESTADO.md\n'
    + '- [x] 19-12-2026, 13:00 · LISTO: fin → pasada a docs/ESTADO.md\n';
  assert.equal(conArchivo(notas, 'cierre-notas.mjs', []).status, 0);
});

test('cierre-notas: una nota sin pasar sale 1', () => {
  const notas = '- [x] 19-12-2026, 12:30 · EMPEZAR: inicio → pasada a docs/ESTADO.md\n'
    + '- [ ] 19-12-2026, 13:00 · LISTO: fin\n';
  assert.equal(conArchivo(notas, 'cierre-notas.mjs', []).status, 1);
});

test('despertares: un ID nuevo se puede procesar (sale 0)', () => {
  const registro = '- 19-12-2026, 17:20 · REVISION · ID: A-1 · APLICADO\n';
  assert.equal(conArchivo(registro, 'despertares.mjs', ['--id', 'A-2']).status, 0);
});

test('despertares: un ID ya procesado no se repite (sale 1)', () => {
  const registro = '- 19-12-2026, 17:20 · REVISION · ID: A-1 · APLICADO\n';
  assert.equal(conArchivo(registro, 'despertares.mjs', ['--id', 'A-1']).status, 1);
});

// --- Salidas de "no se puede comprobar" (2): los dos guiones fallan cerrados.

test('cierre-notas: sin nota LISTO no se puede comprobar (sale 2)', () => {
  const notas = '- [x] 19-12-2026, 12:30 · EMPEZAR: inicio → pasada a docs/ESTADO.md\n';
  assert.equal(conArchivo(notas, 'cierre-notas.mjs', []).status, 2);
});

test('cierre-notas: una línea con formato raro sale 2', () => {
  const notas = '- [x] 19-12-2026, 12:30 · EMPEZAR: inicio → pasada a docs/ESTADO.md\n'
    + 'texto suelto\n'
    + '- [x] 19-12-2026, 13:00 · LISTO: fin → pasada a docs/ESTADO.md\n';
  assert.equal(conArchivo(notas, 'cierre-notas.mjs', []).status, 2);
});

test('despertares: una línea con formato raro sale 2', () => {
  assert.equal(conArchivo('texto suelto\n', 'despertares.mjs', ['--id', 'A-1']).status, 2);
});

// --- Límites y bloqueos de despertares (función decidir, la misma que usa el guion).
const { decidir, LIMITES } = await import('../scripts/despertares.mjs');
const linea = (id, resultado) => ({ origen: 'REVISION', id: id.toLowerCase(), resultado });

test('despertares: con un BLOQUEADO en el registro sale 3', () => {
  assert.equal(decidir([linea('A-1', 'BLOQUEADO')], { id: 'A-2' }).codigo, 3);
});

test('despertares: un ID EN-CURSO no se procesa otra vez (1), tampoco tras un duplicado IGNORADO', () => {
  assert.equal(decidir([linea('A-1', 'EN-CURSO')], { id: 'A-1' }).codigo, 1);
  assert.equal(decidir([linea('A-1', 'EN-CURSO'), linea('A-1', 'IGNORADO')], { id: 'A-1' }).codigo, 1);
});

test('despertares: un EN-CURSO cortado y apuntado como FALLO se puede reintentar (0)', () => {
  assert.equal(decidir([linea('A-1', 'EN-CURSO'), linea('A-1', 'FALLO')], { id: 'A-1' }).codigo, 0);
});

test('despertares: al llegar al máximo de reactivaciones sale 3 (una antes, 0)', () => {
  const antes = Array.from({ length: LIMITES.reactivaciones - 1 }, (_, i) => linea(`R-${i}`, 'APLICADO'));
  assert.equal(decidir(antes, { id: 'NUEVO' }).codigo, 0);
  assert.equal(decidir([...antes, linea('R-x', 'APLICADO')], { id: 'NUEVO' }).codigo, 3);
});

test('despertares: al llegar al máximo de intentos de un ID sale 3 (uno antes, 0)', () => {
  const fallos = Array.from({ length: LIMITES.intentosPorId - 1 }, () => linea('A-1', 'FALLO'));
  assert.equal(decidir(fallos, { id: 'A-1' }).codigo, 0);
  assert.equal(decidir([...fallos, linea('A-1', 'FALLO')], { id: 'A-1' }).codigo, 3);
});

test('despertares: al llegar al máximo de cambios sale 3 (uno antes, 0)', () => {
  const cambios = Array.from({ length: LIMITES.cambios - 1 }, (_, i) => linea(`C-${i}`, 'CAMBIO'));
  assert.equal(decidir(cambios, { id: 'NUEVO', cambios: true, rondas: 0 }).codigo, 0);
  assert.equal(decidir([...cambios, linea('C-x', 'CAMBIO')], { id: 'NUEVO', cambios: true, rondas: 0 }).codigo, 3);
});

test('despertares: con el máximo de rondas de Codex, un cambio sale 3 (una antes, 0); sin cambios no cuenta', () => {
  assert.equal(decidir([], { id: 'NUEVO', cambios: true, rondas: LIMITES.rondas - 1 }).codigo, 0);
  assert.equal(decidir([], { id: 'NUEVO', cambios: true, rondas: LIMITES.rondas }).codigo, 3);
  assert.equal(decidir([], { id: 'NUEVO', rondas: LIMITES.rondas }).codigo, 0);
});

test('despertares: IGNORADO y EN-CURSO no cuentan como reactivación', () => {
  const apuntados = Array.from({ length: LIMITES.reactivaciones }, (_, i) => linea(`I-${i}`, i % 2 ? 'IGNORADO' : 'EN-CURSO'));
  assert.equal(decidir(apuntados, { id: 'NUEVO' }).codigo, 0);
});

test('despertares: los límites son los de la regla (10 reactivaciones, 3 cambios, 3 rondas, 2 intentos)', () => {
  assert.deepEqual(LIMITES, { reactivaciones: 10, cambios: 3, rondas: 3, intentosPorId: 2 });
});

// --- Ejecutados por un enlace simbólico: tienen que comprobar igual (antes salían 0 sin mirar nada).
for (const [guion, argumentos] of [['cierre-notas.mjs', []], ['despertares.mjs', ['--id', 'A-1']]]) {
  test(`${guion}: ejecutado por un enlace simbólico, un registro raro sigue saliendo 2`, () => {
    const carpeta = mkdtempSync(join(tmpdir(), 'enlace-'));
    try {
      const enlace = join(carpeta, guion);
      symlinkSync(ruta(guion), enlace);
      const archivo = join(carpeta, 'notas.md');
      writeFileSync(archivo, 'texto suelto\n');
      const r = spawnSync(process.execPath, [enlace, archivo, ...argumentos], { encoding: 'utf8' });
      assert.equal(r.status, 2);
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  });
}
