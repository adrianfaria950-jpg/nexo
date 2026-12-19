// Pruebas de los workflows de nexo (.github/). Copia de tests/plantillas-workflows.test.mjs de sistema-agentes,
// adaptada a nexo: sin Lighthouse, "Pruebas" con 10 minutos y sin "Compilar". Estas pruebas solo leen los workflows y
// prueban su lógica; que GitHub los ejecute se comprueba en el PR (borrador, "listo" y después de fusionar).
// Leen los workflows como texto (sin dependencias para leer YAML) y comprueban que tienen los pasos pedidos con la
// versión fijada. La lógica del aviso de main se prueba con casos inventados, sin llamar a GitHub.
// Lo que NO pueden comprobar: que GitHub ejecute los workflows. Eso se vio en el proyecto original.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commitsARevisar, comprobar, listarCommitsConGit, vieneDeUnPR } from '../.github/scripts/comprobar-main.mjs';

const RAIZ = join(import.meta.dirname, '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8');
const SECRETOS = leer('.github/workflows/secretos.yml');
const AVISO = leer('.github/workflows/aviso-main.yml');
const SCRIPT = leer('.github/scripts/comprobar-main.mjs');
// El workflow sin las líneas de comentario (los comentarios explican, por ejemplo, por qué no se usa gitleaks-action).
const sinComentarios = (texto) => texto.replace(/^\s*#.*\n/gm, '');

const VERSION = '8.30.1';
const HUELLA = '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb';
const CHECKOUT = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1';

test('secretos.yml se ejecuta en cada PR y en cada subida a main, solo con permiso de lectura', () => {
  assert.match(SECRETOS, /^on:\n {2}pull_request:\n {2}push:\n {4}branches: \[main\]\n/m);
  assert.match(SECRETOS, /^permissions:\n {2}contents: read\n\n/m);
  assert.doesNotMatch(SECRETOS, /: write\b/);
});

test('secretos.yml descarga Gitleaks 8.30.1 oficial y comprueba su huella SHA-256 antes de usarlo', () => {
  assert.match(SECRETOS, new RegExp(`GITLEAKS_VERSION: '${VERSION.replaceAll('.', '\\.')}'`));
  assert.match(SECRETOS, new RegExp(`GITLEAKS_SHA256: '${HUELLA}'`));
  assert.match(
    SECRETOS,
    /"https:\/\/github\.com\/gitleaks\/gitleaks\/releases\/download\/v\$\{GITLEAKS_VERSION\}\/\$archivo"/,
  );
  assert.match(SECRETOS, /archivo="gitleaks_\$\{GITLEAKS_VERSION\}_linux_x64\.tar\.gz"/);
  // La huella se comprueba antes de descomprimir y ejecutar.
  const comprobacion = SECRETOS.indexOf('| sha256sum -c -');
  assert.ok(comprobacion > 0, 'falta sha256sum -c');
  assert.ok(comprobacion < SECRETOS.indexOf('tar -xzf'), 'la huella debe comprobarse antes de descomprimir');
  // Nada de la acción oficial (contrato de uso no libre) ni de versiones sin fijar.
  assert.doesNotMatch(sinComentarios(SECRETOS), /gitleaks-action|releases\/latest|'latest'/);
});

test('secretos.yml revisa todo el historial, sin internet y sin mostrar los secretos', () => {
  assert.match(SECRETOS, /fetch-depth: 0\n/);
  assert.match(SECRETOS, /sudo unshare -n -- sudo -u "\$\(id -un\)" -- "\$RUNNER_TEMP\/gitleaks\/gitleaks" git \\/);
  assert.match(SECRETOS, /--redact\b/);
  assert.match(SECRETOS, /--exit-code 1\b/);
  // Sin opciones que limiten el historial revisado.
  assert.doesNotMatch(SECRETOS, /--log-opts|--baseline-path|--no-git/);
});

test('secretos y aviso de main fijan actions/checkout por SHA y no guardan la credencial', () => {
  for (const texto of [SECRETOS, AVISO]) {
    const usos = texto.match(/uses: .+/g);
    assert.deepEqual(usos, [`uses: ${CHECKOUT}`]);
    assert.match(texto, /persist-credentials: false\n/);
  }
});

test('aviso-main.yml se ejecuta al subir a main (y a mano), solo con permisos de lectura', () => {
  assert.match(AVISO, /^on:\n {2}push:\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m);
  assert.match(AVISO, /^permissions:\n {2}contents: read\n {2}pull-requests: read\n\n/m);
  assert.doesNotMatch(AVISO, /: write\b|pull_request:/);
  assert.match(AVISO, /fetch-depth: 0\n/);
  assert.match(AVISO, /run: node \.github\/scripts\/comprobar-main\.mjs\n/);
});

test('el script del aviso no tiene dependencias y solo consulta la API de GitHub', () => {
  const importaciones = [...SCRIPT.matchAll(/^import .+ from '([^']+)';$/gm)].map((m) => m[1]);
  assert.ok(importaciones.length > 0);
  for (const modulo of importaciones) assert.match(modulo, /^node:/);
  const direcciones = SCRIPT.match(/https?:\/\/[^\s`'"]+/g);
  assert.deepEqual([...new Set(direcciones.map((d) => new URL(d.replace(/\$\{.*$/, '')).host))], ['api.github.com']);
  assert.doesNotMatch(SCRIPT, /method:/);
});

// --- Lógica del aviso de main con casos inventados ---

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
const CEROS = '0'.repeat(40);
const prFusionado = (sha, numero = 1, base = 'main') => ({
  number: numero,
  merged_at: '2026-12-09T22:00:00Z',
  merge_commit_sha: sha,
  base: { ref: base },
});

test('vieneDeUnPR: solo vale el commit de fusión de un PR fusionado en main', () => {
  assert.equal(vieneDeUnPR(A, [prFusionado(A)]), true);
  assert.equal(vieneDeUnPR(A, []), false, 'commit sin PR');
  assert.equal(vieneDeUnPR(A, [prFusionado(B)]), false, 'commit de dentro de un PR, no su fusión');
  assert.equal(vieneDeUnPR(A, [{ ...prFusionado(A), merged_at: null }]), false, 'PR sin fusionar');
  assert.equal(vieneDeUnPR(A, [prFusionado(A, 1, 'otra-rama')]), false, 'PR fusionado en otra rama');
});

test('commitsARevisar: casos de subida y del botón manual', () => {
  const lista = () => [B, C];
  assert.deepEqual(commitsARevisar('push', { before: A, after: C, forced: false }, lista), { commits: [B, C], problemas: [] });
  assert.deepEqual(commitsARevisar('push', { before: CEROS, after: C }, lista).commits, [C]);
  const forzada = commitsARevisar('push', { before: A, after: C, forced: true }, () => {
    throw new Error('before ya no existe');
  });
  assert.deepEqual(forzada.commits, [C]);
  assert.match(forzada.problemas[0], /forzada/);
  assert.match(commitsARevisar('push', { before: A, after: CEROS }, lista).problemas[0], /borrado la rama main/);
  assert.deepEqual(commitsARevisar('workflow_dispatch', { inputs: { commit: ` ${A.toUpperCase()} ` } }, lista).commits, [A]);
  assert.match(commitsARevisar('workflow_dispatch', { inputs: { commit: '1edc6a2' } }, lista).problemas[0], /SHA completo/);
  assert.match(commitsARevisar('pull_request', {}, lista).problemas[0], /Evento no previsto/);
});

test('comprobar: verde con un PR fusionado, rojo con un commit directo o una subida forzada', async () => {
  const consultarPRs = async (sha) => (sha === B ? [prFusionado(B, 49)] : []);
  const verde = await comprobar({
    nombreEvento: 'push',
    evento: { before: A, after: B, forced: false },
    listarCommits: () => [B],
    consultarPRs,
  });
  assert.deepEqual(verde, { correctos: ['bbbbbbb: commit de fusión del PR #49.'], problemas: [] });

  const directo = await comprobar({
    nombreEvento: 'push',
    evento: { before: A, after: C, forced: false },
    listarCommits: () => [B, C],
    consultarPRs,
  });
  assert.deepEqual(directo.problemas, ['ccccccc: no es el commit de fusión de ningún PR fusionado en main.']);

  const forzada = await comprobar({
    nombreEvento: 'push',
    evento: { before: A, after: B, forced: true },
    listarCommits: () => [B],
    consultarPRs,
  });
  assert.equal(forzada.problemas.length, 1);
  assert.match(forzada.problemas[0], /forzada/);
});

// ---- Pruebas de 2 en 2 en GitHub, las de tiempos solas, y límite de tiempo ----

// En nexo, 10 para las pruebas: `npm test` tarda menos de 1 s en local (19-12-2026).
test('cada workflow tiene su límite de tiempo (10 minutos las pruebas; 15 los demás)', () => {
  const limites = { 'ci.yml': 10, 'secretos.yml': 15, 'aviso-main.yml': 15 };
  for (const [archivo, minutos] of Object.entries(limites)) {
    const texto = sinComentarios(leer(`.github/workflows/${archivo}`));
    const trabajos = texto.match(/^ {4}runs-on:/gm)?.length ?? 0;
    const limitesPuestos = [...texto.matchAll(/^ {4}timeout-minutes: (\d+)$/gm)].map((m) => Number(m[1]));
    assert.equal(trabajos, 1, `${archivo}: un solo trabajo`);
    assert.deepEqual(limitesPuestos, [minutos], `${archivo}: timeout-minutes ${minutos}`);
  }
});

test('en GitHub se ejecutan todas las pruebas, una sola vez: de 2 en 2 y, después, solas las de tiempos', () => {
  const CI = sinComentarios(leer('.github/workflows/ci.yml'));
  const paquete = JSON.parse(leer('package.json'));
  const patron = paquete.config.pruebas_solas;
  // Los dos pasos, en este orden, y no "npm test" (que repetiría todas las pruebas de una vez).
  const juntas = CI.indexOf('run: npm run test:juntas');
  const solas = CI.indexOf('run: npm run test:solas');
  assert.ok(juntas > 0 && solas > juntas, 'Primero las de 2 en 2 y después las solas');
  assert.ok(!/run: npm test\b/.test(CI));
  // Los mismos archivos que "npm test", con el mismo patrón para saltar y para elegir: ninguna se pierde ni se repite.
  const { test: todas, 'test:juntas': j, 'test:solas': s } = paquete.scripts;
  assert.equal(j, todas.replace('--test-reporter=spec', '--test-reporter=spec --test-concurrency=2 --test-skip-pattern="$npm_package_config_pruebas_solas"'));
  assert.equal(s, todas.replace('--test-reporter=spec', '--test-reporter=spec --test-concurrency=1 --test-name-pattern="$npm_package_config_pruebas_solas"'));
  // El patrón (en nexo, el de la plantilla; hoy no coincide con ninguna prueba) no puede estar vacío ni tener trozos vacíos (un trozo vacío elegiría
  // todas las pruebas y las ejecutaría dos veces).
  assert.ok(patron.length > 0 && patron.split('|').every((trozo) => trozo.trim().length > 0), 'patrón de las solas mal escrito');
});

// ---- Para ahorrar minutos: las pruebas solo con el PR en "listo" ----

test('"Pruebas" no se ejecuta con el PR en borrador; sí al pasar a "listo" y en main', () => {
  for (const archivo of ['ci.yml']) {
    const texto = sinComentarios(leer(`.github/workflows/${archivo}`));
    assert.match(
      texto,
      /^on:\n {2}pull_request:\n {4}types: \[opened, synchronize, reopened, ready_for_review\]\n {2}push:\n {4}branches: \[main\]\n/m,
      `${archivo}: en los PR (también al pasar a "listo") y al subir a main`,
    );
    const condiciones = [...texto.matchAll(/^ {4}if: (.*)$/gm)].map((m) => m[1]);
    assert.deepEqual(condiciones, ["github.event_name == 'push' || github.event.pull_request.draft == false"], `${archivo}: el trabajo se salta en borrador`);
  }
  // Secretos y el aviso de main siguen como estaban: en cada PR (también en borrador) y al subir a main.
  assert.doesNotMatch(sinComentarios(SECRETOS), /draft|types:/);
  assert.doesNotMatch(sinComentarios(AVISO), /draft|types:/);
});

// ---- Correcciones de la Revisión propia del PR 8 de sistema-agentes ----

test('el programa del aviso de main termina en rojo (código 1) y escribe AVISO si hay un problema', () => {
  const programa = join(RAIZ, '.github', 'scripts', 'comprobar-main.mjs');
  const carpeta = mkdtempSync(join(tmpdir(), 'aviso-main-'));
  try {
    const evento = join(carpeta, 'evento.json');
    writeFileSync(evento, JSON.stringify({ inputs: { commit: 'no-es-un-sha' } }));
    const resumen = join(carpeta, 'resumen.md');
    // Botón manual con un SHA no válido: el problema sale antes de llamar a la API (no hace falta red ni token).
    const r = spawnSync(process.execPath, [programa], {
      env: { PATH: process.env.PATH, GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_EVENT_PATH: evento, GITHUB_STEP_SUMMARY: resumen },
      encoding: 'utf8',
    });
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stdout, /- AVISO: El commit escrito a mano no es un SHA completo/);
    assert.match(readFileSync(resumen, 'utf8'), /## Aviso de main/);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('listarCommitsConGit: solo la línea principal (primer padre), del más antiguo al más nuevo', () => {
  const repo = mkdtempSync(join(tmpdir(), 'aviso-main-repo-'));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Prueba', GIT_AUTHOR_EMAIL: 'prueba', GIT_COMMITTER_NAME: 'Prueba', GIT_COMMITTER_EMAIL: 'prueba' },
  }).trim();
  try {
    git('init', '-q', '-b', 'main');
    git('commit', '-q', '--allow-empty', '-m', 'inicio');
    const antes = git('rev-parse', 'HEAD');
    git('switch', '-q', '-c', 'tarea');
    git('commit', '-q', '--allow-empty', '-m', 'dentro del PR');
    const dentro = git('rev-parse', 'HEAD');
    git('switch', '-q', 'main');
    git('merge', '-q', '--no-ff', '-m', 'fusión del PR', 'tarea');
    const fusion = git('rev-parse', 'HEAD');
    const anterior = process.cwd();
    process.chdir(repo);
    let lista;
    try {
      lista = listarCommitsConGit(antes, fusion);
    } finally {
      process.chdir(anterior);
    }
    assert.deepEqual(lista, [fusion], 'el commit de dentro del PR no es de la línea principal');
    assert.ok(!lista.includes(dentro));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('setup-node queda fijado por su SHA, con su versión, en ci.yml (sin el aviso PENDIENTE)', () => {
  for (const archivo of ['ci.yml']) {
    const texto = leer(`.github/workflows/${archivo}`);
    assert.match(
      texto,
      / {6}- name: Preparar Node\.js\n {8}uses: actions\/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38 # v6\.5\.0\n/,
      archivo,
    );
    assert.doesNotMatch(texto, /PENDIENTE|setup-node@v\d/, archivo);
  }
});

// ---- Propias de nexo (paso 8) ----

test('nexo tiene solo los tres workflows del paso 8 (sin Lighthouse) y cada uno con su nombre', () => {
  const archivos = readdirSync(join(RAIZ, '.github', 'workflows')).sort();
  assert.deepEqual(archivos, ['aviso-main.yml', 'ci.yml', 'secretos.yml']);
  assert.match(leer('.github/workflows/ci.yml'), /^name: Pruebas$/m);
  assert.match(SECRETOS, /^name: Secretos$/m);
  assert.match(AVISO, /^name: Aviso de main$/m);
});

test('los nombres de los trabajos son los de COMPROBACIONES_OBLIGATORIAS propuesta en el PR del paso 8', () => {
  const nombre = (archivo) => [...sinComentarios(leer(`.github/workflows/${archivo}`)).matchAll(/^ {4}name: (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(nombre('ci.yml'), ['Pruebas']);
  assert.deepEqual(nombre('secretos.yml'), ['Buscar secretos (Gitleaks)']);
});

test('ci.yml no compila ni mira Chrome (nexo no es una web) y cada "uses:" está fijado por SHA', () => {
  const CI = sinComentarios(leer('.github/workflows/ci.yml'));
  assert.doesNotMatch(CI, /npm run build|google-chrome/);
  for (const archivo of ['ci.yml', 'secretos.yml', 'aviso-main.yml']) {
    for (const [, uso] of sinComentarios(leer(`.github/workflows/${archivo}`)).matchAll(/uses:\s*(.+?)\s*$/gm)) {
      assert.match(uso, /^[\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, `${archivo}: ${uso}`);
    }
  }
});
