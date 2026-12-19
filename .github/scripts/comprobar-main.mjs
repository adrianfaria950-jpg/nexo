// Copia de plantillas/.github/scripts/comprobar-main.mjs de sistema-agentes (explicación en docs/sistema/GITHUB.md de sistema-agentes).
// Aviso de main. Lo ejecuta .github/workflows/aviso-main.yml.
// Comprueba que cada commit nuevo de la línea principal de main sea el "commit de fusión" de un PR ya fusionado
// en main. Si no (alguien subió directamente a main) o si la subida fue forzada, termina con código 1 y el
// workflow se pone en rojo. No bloquea nada: GitHub no deja proteger main en un repositorio privado
// con el plan gratuito.
// Solo lee: la API de GitHub (con el GITHUB_TOKEN de solo lectura del workflow) y el historial de git local.
// Sin dependencias: solo Node.js.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CEROS = /^0+$/;
const SHA = /^[0-9a-f]{40}$/;

/** Indica si un commit es el commit de fusión de alguno de esos PR, fusionado en main. */
export function vieneDeUnPR(sha, prs) {
  return prs.some((pr) => pr.merged_at && pr.merge_commit_sha === sha && pr.base?.ref === 'main');
}

/**
 * Decide qué commits hay que revisar según el evento.
 * - push: los commits de primer padre entre "before" y "after" (o solo "after" si no se puede calcular).
 * - workflow_dispatch: el commit que se escribe a mano (para probar el aviso sin tocar main).
 * Devuelve { commits, problemas } (problemas = avisos que ya no dependen de la API).
 */
export function commitsARevisar(nombreEvento, evento, listarCommits) {
  const problemas = [];
  if (nombreEvento === 'workflow_dispatch') {
    const sha = String(evento.inputs?.commit ?? '').trim().toLowerCase();
    if (!SHA.test(sha)) {
      return { commits: [], problemas: ['El commit escrito a mano no es un SHA completo de 40 caracteres.'] };
    }
    return { commits: [sha], problemas };
  }
  if (nombreEvento !== 'push') {
    return { commits: [], problemas: [`Evento no previsto: ${nombreEvento}.`] };
  }
  const { before = '', after = '', forced = false } = evento;
  if (CEROS.test(after)) {
    return { commits: [], problemas: ['Se ha borrado la rama main.'] };
  }
  if (forced) {
    problemas.push('La subida a main fue forzada (se reescribió el historial).');
  }
  if (CEROS.test(before)) {
    return { commits: [after], problemas };
  }
  let commits;
  try {
    commits = listarCommits(before, after);
  } catch {
    commits = [];
  }
  if (commits.length === 0) {
    commits = [after];
  }
  return { commits, problemas };
}

/** Revisa los commits con la API (consultarPRs devuelve los PR asociados a un commit). */
export async function comprobar({ nombreEvento, evento, listarCommits, consultarPRs }) {
  const { commits, problemas } = commitsARevisar(nombreEvento, evento, listarCommits);
  const correctos = [];
  for (const sha of commits) {
    const prs = await consultarPRs(sha);
    const pr = prs.find((p) => vieneDeUnPR(sha, [p]));
    if (pr) {
      correctos.push(`${sha.slice(0, 7)}: commit de fusión del PR #${pr.number}.`);
    } else {
      problemas.push(`${sha.slice(0, 7)}: no es el commit de fusión de ningún PR fusionado en main.`);
    }
  }
  return { correctos, problemas };
}

/** Commits de primer padre entre dos SHA, del más antiguo al más nuevo (necesita el historial completo). */
export function listarCommitsConGit(antes, despues) {
  const salida = execFileSync('git', ['rev-list', '--first-parent', '--reverse', `${antes}..${despues}`], {
    encoding: 'utf8',
  });
  return salida.split('\n').filter((linea) => SHA.test(linea));
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/** PR asociados a un commit (API de GitHub). Reintenta un poco por si GitHub aún no los ha enlazado. */
async function consultarPRsEnGitHub(sha) {
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/commits/${sha}/pulls`;
  let prs = [];
  for (let intento = 1; intento <= 3; intento += 1) {
    const respuesta = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (!respuesta.ok) {
      throw new Error(`La API de GitHub respondió ${respuesta.status} para ${sha.slice(0, 7)}.`);
    }
    prs = await respuesta.json();
    if (vieneDeUnPR(sha, prs)) return prs;
    if (intento < 3) await esperar(10_000);
  }
  return prs;
}

async function principal() {
  const evento = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const { correctos, problemas } = await comprobar({
    nombreEvento: process.env.GITHUB_EVENT_NAME,
    evento,
    listarCommits: listarCommitsConGit,
    consultarPRs: consultarPRsEnGitHub,
  });
  const lineas = ['## Aviso de main', ''];
  for (const texto of correctos) lineas.push(`- Bien: ${texto}`);
  for (const texto of problemas) lineas.push(`- AVISO: ${texto}`);
  lineas.push(
    '',
    problemas.length === 0
      ? 'Todo lo que ha llegado a main viene de un PR fusionado.'
      : 'Ha llegado a main algo que no viene de un PR fusionado. Revísalo (ver docs/sistema/GITHUB.md de sistema-agentes).',
  );
  const informe = lineas.join('\n');
  console.log(informe);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${informe}\n`);
  process.exitCode = problemas.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((error) => {
    console.error(`AVISO: no se pudo comprobar main: ${error.message}`);
    process.exitCode = 1;
  });
}
