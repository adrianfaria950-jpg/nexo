// Guion de cierre (ORDEN 004, T3): comprueba que todas las notas de hito de buzon/NOTAS/<PR>.md ya se pasaron a los
// documentos. Solo lee; no escribe nada ni toca GitHub. Sin dependencias.
//
// Uso:   node scripts/cierre-notas.mjs <archivo.md>      (por ejemplo ../buzon/buzon/NOTAS/57.md)
//        node scripts/cierre-notas.mjs --pr 57            (hace git fetch origin buzon y lee origin/buzon:buzon/NOTAS/57.md)
// Salida: 0 = todas pasadas; 1 = queda alguna nota sin pasar; 2 = no se puede comprobar (archivo ausente o vacío,
// línea con formato raro). Falla cerrado: ante la duda, no da el cierre por bueno.
//
// Formato de cada nota, una línea:
//   - [ ] 19-12-2026, 12:30 · EMPEZAR: texto            (sin pasar)
//   - [x] 19-12-2026, 12:30 · EMPEZAR: texto → pasada a docs/ESTADO.md   (pasada; el destino acaba en docs/ESTADO.md, DECISIONES.md o ERRORES.md, o en "PR #N (Texto para añadir después)" si el hilo no es el dueño de los documentos, C3)
// Hace falta al menos una nota EMPEZAR y una LISTO.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const HITOS = ['EMPEZAR', 'BLOQUEADO', 'FALLO', 'DECISIÓN', 'LISTO'];
// Destino de una nota pasada: uno de los tres documentos, o, si el hilo no es el dueño de los documentos (C3), el apartado
// "Texto para añadir después" de su PR (con el número).
const DESTINO = / → pasada a (docs\/(ESTADO|DECISIONES|ERRORES)\.md|PR #[1-9]\d* \(Texto para añadir después\))$/;
const NOTA = new RegExp(`^- \\[( |x)\\] \\d{2}-\\d{2}-\\d{4}, \\d{2}:\\d{2} · (${HITOS.join('|')}): \\S.*$`);

export function revisarNotas(texto) {
  const notas = [];
  const hitos = new Set();
  const pendientes = [];
  const errores = [];
  texto.split(/\r?\n/).forEach((linea, i) => {
    if (linea.trim() === '' || linea.startsWith('#')) return;
    const m = NOTA.exec(linea);
    if (!m) { errores.push(`línea ${i + 1}: formato no válido: ${linea}`); return; }
    if (m[1] === 'x' && !DESTINO.test(linea)) {
      errores.push(`línea ${i + 1}: nota [x] sin "→ pasada a docs/ESTADO.md" (o DECISIONES.md o ERRORES.md, o "PR #N (Texto para añadir después)") al final: ${linea}`);
      return;
    }
    notas.push(linea);
    hitos.add(m[2]);
    if (m[1] === ' ') pendientes.push(`línea ${i + 1}: ${linea}`);
  });
  for (const h of ['EMPEZAR', 'LISTO']) {
    if (!hitos.has(h)) errores.push(`falta la nota de ${h} (el hilo la escribe siempre)`);
  }
  return { notas, pendientes, errores };
}

function leerTexto(args) {
  const i = args.indexOf('--pr');
  if (i !== -1) {
    const n = args[i + 1];
    if (!/^\d+$/.test(n ?? '')) throw new Error('--pr necesita el número del PR');
    execFileSync('git', ['fetch', '-q', 'origin', 'buzon'], { stdio: ['ignore', 'pipe', 'pipe'] });
    return execFileSync('git', ['show', `origin/buzon:buzon/NOTAS/${n}.md`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  }
  if (!args[0]) throw new Error('uso: node scripts/cierre-notas.mjs <archivo.md> | --pr N');
  return readFileSync(args[0], 'utf8');
}

export function main(args) {
  let texto;
  try { texto = leerTexto(args); } catch (e) {
    console.error(`NO SE PUEDE COMPROBAR: ${e.message.split('\n')[0]}`);
    return 2;
  }
  const { notas, pendientes, errores } = revisarNotas(texto);
  if (errores.length) { console.error(`NO SE PUEDE COMPROBAR:\n${errores.join('\n')}`); return 2; }
  if (pendientes.length) {
    console.error(`NOTAS SIN PASAR (${pendientes.length} de ${notas.length}); pásalas a los documentos y márcalas:\n${pendientes.join('\n')}`);
    return 1;
  }
  console.log(`OK: ${notas.length} notas, todas pasadas a los documentos.`);
  return 0;
}

// Se ejecuta solo cuando es el programa principal. Se comparan las rutas REALES: con un enlace simbólico en la ruta,
// "process.argv[1]" y "import.meta.url" difieren y, sin esto, el guion saldría 0 sin comprobar nada (aviso P2 de Codex,
// nexo PR #3). Ante la duda, se ejecuta: nunca se sale en silencio con 0.
function esPrincipal() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return true;
  }
}
if (esPrincipal()) process.exitCode = main(process.argv.slice(2));
