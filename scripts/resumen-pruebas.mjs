// "npm run test:resumen" (SA-022.1): ejecuta LAS MISMAS pruebas que "npm test" (node --test, con los mismos argumentos
// que se le den) pero imprime solo lo que hace falta para trabajar: los fallos COMPLETOS, los avisos (omitidas,
// pendientes, canceladas) y los totales. Las pruebas que pasan no se imprimen.
//
// Regla de oro: un fallo SIEMPRE se ve. Ante cualquier duda (no hay totales, el código de salida no cuadra con lo
// leído, el proceso murió por una señal, el filtro falló) se imprime la salida entera, sin filtrar.
// El código de salida es el de "node --test", tal cual.
//
// Uso:  node scripts/resumen-pruebas.mjs [argumentos de node --test, por ejemplo tests/*.test.mjs]
// El PR sigue pegando el resumen de "npm test" (esta orden es para trabajar, no para sustituirlo).
import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Sangría (espacios al principio) de una línea. */
const sangria = (linea) => linea.length - linea.trimStart().length;

/**
 * Filtra una salida TAP de node --test. Quita solo lo que está seguro de ser ruido: las líneas "ok N - nombre" de
 * pruebas que pasan (sin SKIP ni TODO) con su bloque de datos YAML, las líneas "# Subtest:" y los "1..N" con sangría.
 * Todo lo demás se conserva (por eso cualquier formato nuevo se ve, no se esconde).
 * @param {string} tap
 * @returns {string}
 */
export function filtrarTap(tap) {
  const salida = [];
  // Bloque de datos YAML de un resultado ("  ---" ... "  ..."): se copia ENTERO si es de un "not ok" o de un
  // SKIP/TODO, y se quita entero si es de un "ok". Dentro de un bloque NUNCA se interpreta ninguna línea (un mensaje de
  // error multilínea puede contener algo que parezca "ok 1 - ...").
  let bloque = null; // { sangria, copiar }
  let pendiente = null; // resultado recién leído que aún puede abrir un bloque
  for (const linea of tap.split('\n')) {
    if (bloque) {
      if (bloque.copiar) salida.push(linea);
      if (linea === `${' '.repeat(bloque.sangria)}...`) bloque = null;
      continue;
    }
    if (pendiente) {
      const abre = linea === `${' '.repeat(pendiente.sangria + 2)}---`;
      const copiar = pendiente.copiar;
      const sangriaResultado = pendiente.sangria;
      pendiente = null;
      if (abre) {
        bloque = { sangria: sangriaResultado + 2, copiar };
        if (copiar) salida.push(linea);
        continue;
      }
    }
    const texto = linea.trimStart();
    if (/^# Subtest: /.test(texto)) continue;
    if (sangria(linea) > 0 && /^1\.\.\d+$/.test(texto)) continue;
    const resultado = /^(not )?ok \d+ - /.exec(texto);
    if (resultado) {
      const pasa = !resultado[1] && !/ # (SKIP|TODO)\b/i.test(texto);
      pendiente = { sangria: sangria(linea), copiar: !pasa };
      if (!pasa) salida.push(linea);
      continue;
    }
    salida.push(linea);
  }
  return salida.join('\n');
}

/** Lee un total del TAP ("# fail 2"). Devuelve null si no está. */
function total(tap, nombre) {
  // La ÚLTIMA coincidencia: un console.log de una prueba también sale como "# ..." y va antes de los totales reales.
  const todas = [...tap.matchAll(new RegExp(`^# ${nombre} (\\d+)\\s*$`, 'gm'))];
  return todas.length ? Number(todas[todas.length - 1][1]) : null;
}

/**
 * Decide qué se imprime. Devuelve { texto, filtrado }.
 * Se imprime la salida entera si no hay totales, si el código de salida no cuadra con los fallos leídos o si el
 * filtro dejó fuera algún "not ok".
 */
export function resumir(tap, codigo, senal) {
  const fallosLeidos = total(tap, 'fail');
  const sinTotales = total(tap, 'tests') === null || fallosLeidos === null;
  const noCuadra = senal !== null || (codigo === 0) !== (fallosLeidos === 0 && !/^\s*not ok /m.test(tap));
  if (sinTotales || noCuadra) return { texto: tap, filtrado: false };
  const texto = filtrarTap(tap);
  const nok = (s) => (s.match(/^\s*not ok /gm) ?? []).length;
  if (nok(texto) !== nok(tap)) return { texto: tap, filtrado: false };
  return { texto, filtrado: true };
}

function principal() {
  const args = process.argv.slice(2);
  if (args.some((a) => /^--test-reporter/.test(a))) {
    process.stderr.write('test:resumen: usa su propio reporter (tap); no admite --test-reporter ni --test-reporter-destination. Usa npm test.\n');
    process.exitCode = 2;
    return;
  }
  const hijo = spawn(process.execPath, ['--test', '--test-reporter=tap', ...args], {
    stdio: ['inherit', 'pipe', 'pipe'],
    env: process.env,
  });
  const trozos = [];
  const errores = [];
  hijo.stdout.on('data', (d) => trozos.push(d));
  hijo.stderr.on('data', (d) => errores.push(d));
  hijo.on('error', (e) => {
    process.stderr.write(`test:resumen: no pude ejecutar node --test: ${e.message}\n`);
    process.exitCode = 1;
  });
  hijo.on('close', (codigo, senal) => {
    const tap = Buffer.concat(trozos).toString('utf8');
    const { texto, filtrado } = resumir(tap, codigo, senal);
    process.stdout.write(texto.endsWith('\n') ? texto : `${texto}\n`);
    const err = Buffer.concat(errores).toString('utf8');
    if (err) process.stderr.write(err);
    if (!filtrado) process.stderr.write('test:resumen: salida SIN filtrar (no se pudo comprobar que no se esconde nada).\n');
    // Sin process.exit(): con la salida en una tubería cortaría lo que aún no se ha escrito (y podría esconder un fallo).
    process.exitCode = senal !== null ? 1 : (codigo ?? 1);
  });
}

// Se ejecuta solo cuando es el programa principal. Se comparan las rutas REALES: con enlaces simbólicos (una carpeta
// enlazada, /tmp en macOS) "process.argv[1]" y "import.meta.url" difieren y, sin esto, no correría ninguna prueba y saldría 0.
function esPrincipal() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return true; // ante la duda, ejecutar (nunca salir en silencio con 0 sin haber corrido las pruebas)
  }
}
if (esPrincipal()) principal();
