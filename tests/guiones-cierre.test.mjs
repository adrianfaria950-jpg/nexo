// Pruebas mínimas de los guiones que pide la skill cerrar-tarea: scripts/cierre-notas.mjs y scripts/despertares.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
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
