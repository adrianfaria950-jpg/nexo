// Guion de comprobación de despertares (ORDEN 005, B2, fase 2): dice si un hilo que vigila su PR después de TERMINADO
// puede procesar una instrucción del supervisor, mirando su registro buzon/NOTAS/<PR>-despertares.md. Solo lee; no
// escribe nada ni toca GitHub. Sin dependencias. Regla entera: CLAUDE.md, viñeta "Vigilar el PR hasta la fusión".
//
// Uso:   node scripts/despertares.mjs <archivo.md> --id <ID> [--cambios --rondas <N>]
//        node scripts/despertares.mjs --pr 57 --id <ID> [--cambios --rondas <N>]
//          (--pr hace git fetch origin buzon y lee origin/buzon:buzon/NOTAS/57-despertares.md; si aún no existe, es
//           el primer despertar)
//   --cambios: la instrucción va a cambiar archivos del PR. --rondas: rondas de Codex ya gastadas en el PR (todas).
// Salida: 0 = se puede procesar; 1 = ese ID ya está procesado o en curso (no se procesa: se apunta como IGNORADO);
//         3 = BLOQUEADO (límite alcanzado: escribir BLOQUEADO, dejar de vigilar y avisar);
//         2 = no se puede comprobar (línea rara, ID no válido, mal uso). Falla cerrado: ante la duda, no se procesa.
//
// Formato de cada línea del registro (una por despertar, hora de TZ=Europe/Madrid date):
//   - 19-12-2026, 17:20 · REVISION · ID: 005-E1-2 · CAMBIO · commit fc0843e
// Origen: REVISION, LINEA, COMENTARIO, CI, CODEX, PROPIO u OTRO. ID: el de la instrucción, o "-" si no lleva.
// Resultado: EN-CURSO (se apunta y se sube ANTES de actuar; si el push a buzon falla, no se actúa), CAMBIO (aplicada
// con commit), APLICADO (aplicada sin cambiar archivos), NO-APLICADO (rechazada), FALLO (intento que no terminó; si un
// proceso se cortó tras EN-CURSO, se apunta FALLO a mano), AVISO (CI en rojo o aviso de Codex: BLOQUEADO con el aviso,
// se sigue vigilando y esperando al supervisor), IGNORADO (solo apuntado) o BLOQUEADO (límite: deja de vigilar).
// Cuentan como reactivación todos menos IGNORADO y EN-CURSO. Intentos de un ID = sus líneas FALLO.
// "Descontando las rondas": cada cambio necesita otra ronda de Codex, así que con --rondas N ya gastadas (todas las del
// PR) un cambio más solo cabe si N < 3; además, como mucho 3 CAMBIO después de TERMINADO.
// Límite conocido: el guion cree lo que dice el registro y lo que el hilo declara (--cambios, --rondas).
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LIMITES = { reactivaciones: 10, cambios: 3, rondas: 3, intentosPorId: 2 };
export const ORIGENES = ['REVISION', 'LINEA', 'COMENTARIO', 'CI', 'CODEX', 'PROPIO', 'OTRO'];
export const RESULTADOS = ['EN-CURSO', 'CAMBIO', 'APLICADO', 'NO-APLICADO', 'FALLO', 'AVISO', 'IGNORADO', 'BLOQUEADO'];
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const LINEA = new RegExp(`^- \\d{2}-\\d{2}-\\d{4}, \\d{2}:\\d{2} · (${ORIGENES.join('|')}) · ID: (-|[A-Za-z0-9][A-Za-z0-9._-]{0,63}) · (${RESULTADOS.join('|')})( · .*)?$`);
// Un ID ya está procesado cuando tiene un resultado final; FALLO no lo cierra (cuenta como intento).
const FINALES = new Set(['CAMBIO', 'APLICADO', 'NO-APLICADO']);

export function leerRegistro(texto) {
  const despertares = [];
  const errores = [];
  texto.split(/\r?\n/).forEach((linea, i) => {
    if (linea.trim() === '' || linea.startsWith('#')) return;
    const m = LINEA.exec(linea);
    if (!m) { errores.push(`línea ${i + 1}: formato no válido: ${linea}`); return; }
    despertares.push({ origen: m[1], id: m[2] === '-' ? null : m[2].toLowerCase(), resultado: m[3] });
  });
  return { despertares, errores };
}

// Devuelve { codigo, motivo } para un despertar nuevo con ese ID.
export function decidir(despertares, { id, cambios = false, rondas = 0 }) {
  const clave = id.toLowerCase();
  if (despertares.some((d) => d.resultado === 'BLOQUEADO')) {
    return { codigo: 3, motivo: 'el registro ya tiene un BLOQUEADO: el hilo no vigila este PR' };
  }
  const delId = despertares.filter((d) => d.id === clave);
  if (delId.some((d) => FINALES.has(d.resultado))) {
    return { codigo: 1, motivo: `el ID ${id} ya está procesado: no se procesa otra vez (apúntalo como IGNORADO)` };
  }
  // Un EN-CURSO sigue abierto hasta una línea posterior de ese ID que no sea IGNORADO (un duplicado apuntado no lo
  // libera; aviso P1 de Codex, PR #63).
  const abierto = delId.reduce((enCurso, d) => (d.resultado === 'EN-CURSO' ? true : d.resultado === 'IGNORADO' ? enCurso : false), false);
  if (abierto) {
    return { codigo: 1, motivo: `el ID ${id} ya está EN-CURSO en otro proceso (si ese proceso se cortó, apunta FALLO y vuelve a mirar)` };
  }
  const reactivaciones = despertares.filter((d) => d.resultado !== 'IGNORADO' && d.resultado !== 'EN-CURSO').length;
  if (reactivaciones >= LIMITES.reactivaciones) {
    return { codigo: 3, motivo: `ya van ${reactivaciones} reactivaciones después de TERMINADO (máximo ${LIMITES.reactivaciones})` };
  }
  const intentos = delId.filter((d) => d.resultado === 'FALLO').length;
  if (intentos >= LIMITES.intentosPorId) {
    return { codigo: 3, motivo: `el ID ${id} ya lleva ${intentos} intentos (máximo ${LIMITES.intentosPorId})` };
  }
  if (cambios) {
    const hechos = despertares.filter((d) => d.resultado === 'CAMBIO').length;
    if (hechos >= LIMITES.cambios) {
      return { codigo: 3, motivo: `ya van ${hechos} reactivaciones con cambios (máximo ${LIMITES.cambios})` };
    }
    if (rondas >= LIMITES.rondas) {
      return { codigo: 3, motivo: `ya van ${rondas} rondas de Codex (máximo ${LIMITES.rondas} sin la autorización de Adrian en GitHub)` };
    }
  }
  return { codigo: 0, motivo: `se puede procesar el ID ${id} (reactivación ${reactivaciones + 1} de ${LIMITES.reactivaciones})` };
}

function opciones(args) {
  const o = { archivo: null, pr: null, id: null, cambios: false, rondas: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--cambios') o.cambios = true;
    else if (a === '--id' || a === '--pr' || a === '--rondas') {
      const v = args[++i];
      if (v === undefined) throw new Error(`${a} necesita un valor`);
      o[a.slice(2)] = v;
    } else if (!a.startsWith('--') && o.archivo === null) o.archivo = a;
    else throw new Error(`opción no válida: ${a}`);
  }
  if (!o.id || !ID.test(o.id)) throw new Error('--id necesita un ID válido (letras, números, punto, guion)');
  if ((o.archivo === null) === (o.pr === null)) throw new Error('uso: node scripts/despertares.mjs <archivo.md> | --pr N, con --id <ID> [--cambios --rondas N]');
  if (o.pr !== null && !/^[1-9]\d*$/.test(o.pr)) throw new Error('--pr necesita el número del PR');
  if (o.cambios && !/^\d+$/.test(o.rondas ?? '')) throw new Error('--cambios necesita --rondas <N> (rondas de Codex ya gastadas)');
  if (!o.cambios && o.rondas !== null) throw new Error('--rondas solo va con --cambios');
  return { ...o, rondas: Number(o.rondas ?? 0) };
}

function leerTexto(o) {
  if (o.archivo !== null) return readFileSync(o.archivo, 'utf8');
  execFileSync('git', ['fetch', '-q', 'origin', 'buzon'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ruta = `buzon/NOTAS/${o.pr}-despertares.md`;
  // Solo "el archivo no está en buzon/NOTAS" cuenta como primer despertar; cualquier otro error para (falla cerrado).
  const lista = execFileSync('git', ['ls-tree', '--name-only', 'origin/buzon', 'buzon/NOTAS/'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (!lista.split('\n').includes(ruta)) return ''; // primer despertar: aún no hay registro
  return execFileSync('git', ['show', `origin/buzon:${ruta}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function main(args) {
  let o; let texto;
  try { o = opciones(args); texto = leerTexto(o); } catch (e) {
    console.error(`NO SE PUEDE COMPROBAR: ${e.message.split('\n')[0]}`);
    return 2;
  }
  const { despertares, errores } = leerRegistro(texto);
  if (errores.length) { console.error(`NO SE PUEDE COMPROBAR:\n${errores.join('\n')}`); return 2; }
  const { codigo, motivo } = decidir(despertares, o);
  const titulo = { 0: 'ADELANTE', 1: 'NO SE PROCESA', 3: 'BLOQUEADO' }[codigo];
  (codigo === 0 ? console.log : console.error)(`${titulo}: ${motivo}`);
  return codigo;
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
