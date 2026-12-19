// Prueba mínima de la tarea 2 (paso 7): comprueba que la base del proyecto está bien montada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const paquete = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('package.json se lee y el proyecto se llama nexo', () => {
  assert.equal(paquete.name, 'nexo');
  assert.equal(paquete.private, true);
});

test('package.json no tiene dependencias (no se instala nada sin permiso de Adrian)', () => {
  assert.equal(paquete.dependencies, undefined);
  assert.equal(paquete.devDependencies, undefined);
});

test('npm test busca las pruebas *.test.mjs de tests/', () => {
  assert.match(paquete.scripts.test, /tests\/\*\.test\.mjs/);
});

test('npm run test:resumen usa scripts/resumen-pruebas.mjs con las mismas pruebas', () => {
  assert.equal(paquete.scripts['test:resumen'], 'node scripts/resumen-pruebas.mjs tests/*.test.mjs');
});
