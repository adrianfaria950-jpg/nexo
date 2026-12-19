// Copia de plantillas/scripts/minutos-github.mjs de sistema-agentes (explicación en docs/sistema/GITHUB.md de sistema-agentes),
// con un cambio: busca reintentos en los dos meses anteriores (ver recogerEjecuciones).
// Contador de minutos: cuántos minutos de GitHub Actions se han gastado en el mes y cuántos el PR de una rama.
// Lo usa Claude Code para apuntarlo en buzon/ESTADO.md y en la Revisión propia de cada PR (aviso al 70 %).
//
// Uso: node scripts/minutos-github.mjs [rama] [AAAA-MM]
//   (por defecto, el mes de ahora; necesita "gh" con permiso de lectura del repositorio).
//   El repositorio (dueño/nombre) sale de la variable REPOSITORIO o, si no está, de la dirección de "origin" de git.
//   Ejemplo inventado: REPOSITORIO=persona-inventada/mi-proyecto node scripts/minutos-github.mjs
//
// Cálculo provisional: GitHub cobra cada trabajo ("job") redondeado al minuto hacia arriba. Aquí se suma, trabajo a
// trabajo, (fin − inicio) redondeado hacia arriba; los trabajos que no llegaron a empezar (sin equipo asignado, por
// ejemplo cuando GitHub los bloquea) o que se saltaron (PR en borrador) cuentan 0. La cuenta gratis trae 12 USD al mes,
// unos 2.000 minutos de Linux a 0,006 USD/min (docs.github.com, "GitHub Actions billing"): ese es el límite.
import { execFile, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

// Límite del mes en minutos. Cámbialo aquí si el de tu cuenta es otro (por ejemplo, con un presupuesto de pago).
export const LIMITE_MES = 2000;
export const AVISO = 0.7;
// dueño/nombre: el dueño, letras, números y guiones; el nombre, además puntos y _, pero nunca solo "." o "..".
const NOMBRE = /^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9._-]+$/;
// Direcciones de origin de github.com: https (con o sin usuario), ssh corta (usuario git, "github.com:") y ssh:// .
const ORIGIN = /^(?:https:\/\/(?:[^@/\s]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/;

/**
 * "dueño/nombre" del repositorio a partir de la variable REPOSITORIO o de la dirección de "origin" (https o ssh de
 * github.com). Falla con un mensaje claro si no lo encuentra: nunca se inventa un repositorio.
 */
export function repositorio(variable, direccionOrigin) {
  if (variable) {
    if (!NOMBRE.test(variable)) throw new Error(`REPOSITORIO no válido: ${variable} (se espera dueño/nombre)`);
    return variable;
  }
  const m = String(direccionOrigin ?? '').trim().match(ORIGIN);
  if (!m || !NOMBRE.test(m[1])) throw new Error('No sé qué repositorio contar: pon REPOSITORIO=dueño/nombre o usa un "origin" de github.com');
  return m[1];
}

/** Minutos de un trabajo: (fin − inicio) redondeado hacia arriba; 0 si no empezó, se saltó o no tiene equipo. */
export function minutosTrabajo(trabajo) {
  if (!trabajo.started_at || !trabajo.completed_at || !trabajo.runner_name || trabajo.conclusion === 'skipped') return 0;
  const ms = Date.parse(trabajo.completed_at) - Date.parse(trabajo.started_at);
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}

/** ¿Empezó el trabajo en el mes AAAA-MM (hora UTC)? Sin mes, siempre sí. */
export function trabajoDelMes(trabajo, mes = null) {
  return !mes || (typeof trabajo.started_at === 'string' && trabajo.started_at.startsWith(`${mes}-`));
}

/**
 * Resumen: total del mes, por flujo y, si se da una rama, lo de esa rama. "ejecuciones" es una lista de
 * { nombre, rama, trabajos: [...] }. Con "mes", solo cuentan los trabajos que empezaron ese mes: un reintento hecho
 * el 1 de diciembre de una ejecución creada el 30 de noviembre va a diciembre, no a noviembre (lección de una revisión de Codex).
 */
export function resumenMinutos(ejecuciones, rama = null, mes = null) {
  let total = 0;
  let deLaRama = 0;
  const porFlujo = {};
  for (const e of ejecuciones) {
    const m = e.trabajos.filter((j) => trabajoDelMes(j, mes)).reduce((t, j) => t + minutosTrabajo(j), 0);
    total += m;
    porFlujo[e.nombre] = (porFlujo[e.nombre] ?? 0) + m;
    if (rama && e.rama === rama) deLaRama += m;
  }
  const parte = total / LIMITE_MES;
  return { total, porFlujo, deLaRama, porcentaje: Math.round(parte * 100), aviso: parte >= AVISO };
}

/** El texto para el buzón y el PR. */
export function textoMinutos(r, rama, mes) {
  const flujos = Object.entries(r.porFlujo)
    .sort((a, b) => b[1] - a[1])
    .map(([n, m]) => `${n} ${m}`)
    .join(', ');
  const lineas = [
    `Minutos de GitHub Actions de ${mes} (cálculo provisional, scripts/minutos-github.mjs): ${r.total} de ${LIMITE_MES} (${r.porcentaje} %). Por flujo: ${flujos || 'ninguno'}.`,
  ];
  if (rama) lineas.push(`De la rama ${rama}: ${r.deLaRama} min.`);
  if (r.aviso) lineas.push(`⚠️ AVISO: más del ${Math.round(AVISO * 100)} % de los minutos del mes.`);
  return lineas.join('\n');
}

/**
 * Los trozos del mes para la consulta de GitHub: semanas (del 1 al 7, del 8 al 14…) hasta el último día de verdad del
 * mes. Con un día que no existe (por ejemplo, el 31 de noviembre), GitHub devuelve 0 ejecuciones sin error; y cada
 * consulta con filtro devuelve como mucho 1.000 (lección de una revisión de los especialistas).
 */
export function trozosDelMes(mes) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error(`Mes no válido: ${mes} (se espera AAAA-MM)`);
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const dd = (d) => String(d).padStart(2, '0');
  const trozos = [];
  for (let d = 1; d <= ultimo; d += 7) trozos.push(`${mes}-${dd(d)}..${mes}-${dd(Math.min(d + 6, ultimo))}`);
  return trozos;
}

/** El mes anterior a AAAA-MM (para los reintentos de ejecuciones creadas el mes de antes). */
export function mesAnterior(mes) {
  trozosDelMes(mes);
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

async function gh(ruta) {
  // Hasta 5 intentos si GitHub contesta con un error del servidor (5xx): con cientos de consultas seguidas, a veces
  // contesta 502 y al repetirla va bien (visto el 13-12-2026).
  for (let intento = 1; ; intento++) {
    try {
      const { stdout } = await promisify(execFile)('gh', ['api', ruta], { maxBuffer: 64 * 1024 * 1024 });
      return JSON.parse(stdout);
    } catch (error) {
      if (intento >= 5 || !/HTTP 5\d\d/.test(String(error.stderr ?? ''))) throw error;
      await new Promise((r) => setTimeout(r, 2000 * intento));
    }
  }
}

/**
 * Todas las páginas de una lista de GitHub; falla si se leen menos elementos de los que dice "total_count".
 * "pedir" es la consulta a GitHub (las pruebas le pasan respuestas simuladas).
 */
export async function todasLasPaginas(ruta, clave, pedir = gh) {
  const lista = [];
  let total = 0;
  for (let pagina = 1; ; pagina++) {
    // Tope: las listas de GitHub con filtro acaban en 1.000 (10 páginas); más de 50 sería un bucle sin fin.
    if (pagina > 50) throw new Error(`Más de 50 páginas en ${ruta}: GitHub no deja de dar resultados`);
    const r = await pedir(`${ruta}&per_page=100&page=${pagina}`);
    total = r.total_count;
    lista.push(...r[clave]);
    if (r[clave].length < 100) break;
  }
  if (lista.length < total) throw new Error(`GitHub dio ${lista.length} de ${total} en ${ruta}: la cuenta saldría corta`);
  return lista;
}

/**
 * Las ejecuciones del mes con todos sus trabajos: { nombre, rama, trabajos }. "pedir" es la consulta a GitHub (las
 * pruebas le pasan respuestas simuladas).
 */
export async function recogerEjecuciones(mes, REPO, pedir = gh) {
  const ejecuciones = [];
  // Las ejecuciones creadas los dos meses anteriores solo importan si se relanzaron (o siguieron) este mes: su
  // "updated_at" cambia con cada intento. Sus trabajos de antes los quita resumenMinutos por la fecha (lección de una
  // revisión de Codex). Dos meses y no uno: GitHub deja relanzar hasta 30 días después, y una ejecución del 31 de enero
  // se puede relanzar el 1 de marzo (en nexo, PR #4, Codex ronda 1; la plantilla de sistema-agentes mira solo uno).
  const previos = [mesAnterior(mesAnterior(mes)), mesAnterior(mes)].flatMap(trozosDelMes);
  for (const trozo of previos) {
    const previas = await todasLasPaginas(`repos/${REPO}/actions/runs?created=${trozo}`, 'workflow_runs', pedir);
    ejecuciones.push(...previas.filter((e) => e.updated_at >= `${mes}-01`));
  }
  for (const trozo of trozosDelMes(mes)) {
    ejecuciones.push(...(await todasLasPaginas(`repos/${REPO}/actions/runs?created=${trozo}`, 'workflow_runs', pedir)));
  }
  const datos = [];
  // De 8 en 8, para no tardar demasiado (una consulta por ejecución).
  for (let i = 0; i < ejecuciones.length; i += 8) {
    const trozo = await Promise.all(
      ejecuciones.slice(i, i + 8).map(async (e) => ({
        nombre: e.name,
        rama: e.head_branch,
        // filter=all: también los intentos anteriores de una ejecución relanzada (también cuentan); con todas las
        // páginas, por si pasan de 100 trabajos (lección de una revisión de Codex).
        trabajos: await todasLasPaginas(`repos/${REPO}/actions/runs/${e.id}/jobs?filter=all`, 'jobs', pedir),
      })),
    );
    datos.push(...trozo);
  }
  return datos;
}

async function main() {
  const [rama = null, mes = new Date().toISOString().slice(0, 7)] = process.argv.slice(2);
  let origin = '';
  try {
    origin = execFileSync('git', ['config', '--get', 'remote.origin.url'], { encoding: 'utf8' });
  } catch {
    // Sin "origin": solo vale la variable REPOSITORIO.
  }
  const repo = repositorio(process.env.REPOSITORIO, origin);
  console.log(textoMinutos(resumenMinutos(await recogerEjecuciones(mes, repo), rama, mes), rama, mes));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
