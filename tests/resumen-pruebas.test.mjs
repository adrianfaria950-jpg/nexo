// Prueba de scripts/resumen-pruebas.mjs ("npm run test:resumen"): no imprime las pruebas que pasan, sí los fallos, y
// sale con el mismo código que "node --test".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Sin las variables NODE_TEST* del proceso que ejecuta esta prueba: si no, el node --test de dentro informa al de fuera.
const ENTORNO_LIMPIO = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('NODE_TEST')));
const guion = fileURLToPath(new URL('../scripts/resumen-pruebas.mjs', import.meta.url));

function ejecutar(contenido) {
  const carpeta = mkdtempSync(join(tmpdir(), 'resumen-'));
  try {
    const archivo = join(carpeta, 'caso.test.mjs');
    writeFileSync(archivo, contenido);
    return spawnSync(process.execPath, [guion, archivo], { encoding: 'utf8', env: ENTORNO_LIMPIO });
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

test('con todo en verde sale 0 y no imprime el nombre de la prueba que pasa', () => {
  const r = ejecutar("import { test } from 'node:test';\ntest('prueba-que-pasa-xyz', () => {});\n");
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /prueba-que-pasa-xyz/);
  assert.match(r.stdout, /# pass 1/);
});

test('con un fallo sale distinto de 0 e imprime el fallo', () => {
  const r = ejecutar("import { test } from 'node:test';\ntest('prueba-que-falla-xyz', () => { throw new Error('mal'); });\n");
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /prueba-que-falla-xyz/);
  assert.match(r.stdout, /# fail 1/);
});
