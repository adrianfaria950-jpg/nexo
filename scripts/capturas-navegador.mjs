// Prueba de Nexo en un navegador de verdad y capturas de pantalla (móvil y ordenador, claro y oscuro).
// No es una dependencia del proyecto: usa el Playwright que ya tenga instalado el ordenador donde se ejecuta
// (en los entornos de Claude Code en la nube viene instalado). Uso:
//   node scripts/capturas-navegador.mjs <carpeta-de-salida>
// Arranca Nexo con una base de datos nueva en una carpeta temporal, crea un usuario de prueba con datos inventados
// (todo con la propia aplicación: formularios y API), recorre las pantallas y guarda las capturas. Falla (código 1) si
// la página escribe algún error en la consola o si algo no sale como se espera.
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { abrirBd } from '../app/bd.mjs';
import { crearServidor } from '../app/servidor.mjs';

let chromium;
try {
  // require (y no import) para que también encuentre un Playwright instalado de forma global (NODE_PATH).
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Falta Playwright en este ordenador: este guion no se puede ejecutar aquí.');
  process.exit(2);
}

const salida = process.argv[2] ?? join(tmpdir(), 'nexo-capturas');
mkdirSync(salida, { recursive: true });
const carpeta = mkdtempSync(join(tmpdir(), 'nexo-navegador-'));
const bd = abrirBd(join(carpeta, 'nexo.db'));
const servidor = crearServidor({ bd, publico: fileURLToPath(new URL('../public', import.meta.url)) });
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;
const errores = [];
let comprobadas = 0;
const comprobar = (condicion, texto) => { comprobadas += 1; if (!condicion) { errores.push(texto); console.error(`FALLO: ${texto}`); } else console.log(`ok: ${texto}`); };

const navegador = await chromium.launch();
try {
  // ---------- Ordenador ----------
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'es-ES', colorScheme: 'light' });
  const pagina = await ctx.newPage();
  let esperado401 = false;
  let esperadoSinRed = false;
  pagina.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (esperado401 && m.text().includes('401')) return;
    if (esperadoSinRed && m.text().includes('ERR_FAILED')) return;
    errores.push(`consola: ${m.text()}`);
  });
  pagina.on('pageerror', (e) => errores.push(`error de la página: ${e.message}`));

  await pagina.goto(base);
  await pagina.getByRole('heading', { name: 'Entra en Nexo' }).waitFor();
  await pagina.screenshot({ path: join(salida, 'ordenador-entrar.png') });
  await pagina.getByRole('button', { name: 'Crea una cuenta' }).click();
  await pagina.getByLabel('Nombre').fill('Alex');
  await pagina.getByLabel('Correo electrónico').fill('alex@example.com');
  await pagina.getByLabel('Contraseña').fill('corta');
  await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
  comprobar(await pagina.getByText('al menos 8 caracteres').first().isVisible(), 'el registro avisa si la contraseña es corta');
  await pagina.getByLabel('Contraseña').fill('una-clave-de-prueba');
  await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
  await pagina.getByRole('heading', { name: 'Hola, Alex' }).waitFor();
  comprobar(await pagina.getByRole('heading', { name: 'Hola, Alex' }).isVisible(), 'registro con el formulario y entrada al panel');

  // Datos de prueba inventados, con la API de la propia aplicación (la misma sesión del navegador).
  await pagina.evaluate(async () => {
    const llamar = (metodo, ruta, datos) => fetch(`/api/${ruta}`, { method: metodo, headers: { 'X-Nexo': '1', 'Content-Type': 'application/json' }, body: datos && JSON.stringify(datos) }).then((r) => r.json());
    const { categorias } = await llamar('GET', 'categorias');
    const id = (n) => categorias.find((c) => c.nombre === n).id;
    const hoy = new Date();
    for (let i = 11; i >= 0; i--) {
      const f = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
      const mes = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
      const dia = (d) => `${mes}-${String(Math.min(d, i === 0 ? hoy.getDate() : 28)).padStart(2, '0')}`;
      const extra = (i * 37) % 120;
      const mov = [
        ['ingreso', `${2100 + (i % 3) * 50}`, 'Nómina', 'Nómina mensual', 1],
        ['gasto', '750', 'Vivienda', 'Alquiler', 2],
        ['gasto', `${280 + extra},40`, 'Alimentación', 'Compra del supermercado', 6],
        ['gasto', `${60 + (i % 4) * 15},90`, 'Transporte', 'Abono de transporte', 9],
        ['gasto', `${90 + ((i * 53) % 140)},00`, 'Ocio', 'Cenas y cine', 14],
        ['gasto', '64,30', 'Suministros', 'Luz e internet', 18],
      ];
      if (i % 3 === 0) mov.push(['ingreso', '320', 'Trabajos extra', 'Proyecto puntual', 20]);
      if (i % 5 === 0) mov.push(['gasto', '45,00', 'Salud', 'Farmacia', 22]);
      for (const [tipo, importe, cat, descripcion, d] of mov) await llamar('POST', 'transacciones', { tipo, importe, categoria_id: id(cat), fecha: dia(d), descripcion });
    }
    const mes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    for (const [cat, limite] of [['Alimentación', '350'], ['Ocio', '120'], ['Transporte', '100'], ['Vivienda', '750']]) {
      await llamar('PUT', 'presupuestos', { mes, categoria_id: id(cat), limite });
    }
    await llamar('POST', 'objetivos', { nombre: 'Fondo de emergencia', meta: '6000', ahorrado: '3850', color: '#14b8a6' });
    await llamar('POST', 'objetivos', { nombre: 'Viaje de verano', meta: '1800', ahorrado: '420', fecha_limite: `${hoy.getFullYear() + 1}-07-01`, color: '#f59e0b' });
    await llamar('POST', 'objetivos', { nombre: 'Ordenador nuevo', meta: '1200', ahorrado: '1200', color: '#6366f1' });
  });
  await pagina.reload();
  await pagina.getByRole('heading', { name: 'Evolución financiera' }).waitFor();
  await pagina.locator('.grafico svg').waitFor();
  // Globo del gráfico al pasar el ratón por un mes.
  const zonas = pagina.locator('.grafico .zona');
  await zonas.nth((await zonas.count()) - 2).hover();
  comprobar(await pagina.locator('.globo.visible').isVisible(), 'el gráfico de evolución enseña el globo al pasar el ratón');
  await pagina.screenshot({ path: join(salida, 'ordenador-panel.png'), fullPage: true });
  // La leyenda apaga una serie.
  await pagina.locator('.leyenda button', { hasText: 'Saldo' }).click();
  comprobar(await pagina.locator('.leyenda button', { hasText: 'Saldo' }).getAttribute('aria-pressed') === 'false', 'la leyenda apaga la serie del saldo');
  // (El centro de un trozo grande del anillo cae en el agujero: se pasa el ratón por la leyenda y se enfoca el trozo.)
  await pagina.locator('.lista-leyenda button').first().hover();
  comprobar((await pagina.locator('.donut-centro span').textContent()) !== 'Total gastado', 'el anillo de gastos enseña la categoría al pasar el ratón por la leyenda');
  await pagina.locator('.donut path').nth(1).focus();
  comprobar((await pagina.locator('.donut-centro span').textContent()) === (await pagina.locator('.lista-leyenda .nombre').nth(1).textContent()), 'el anillo enseña la categoría del trozo con el teclado');

  // Crear, editar y borrar una transacción desde la pantalla.
  await pagina.getByRole('link', { name: 'Transacciones' }).first().click();
  await pagina.getByRole('heading', { name: 'Transacciones' }).waitFor();
  await pagina.getByRole('button', { name: 'Nueva transacción' }).first().click();
  await pagina.getByLabel('Importe (€)').fill('23,45');
  await pagina.getByLabel('Descripción (opcional)').fill('Regalo de cumpleaños');
  await pagina.getByRole('button', { name: 'Añadir' }).click();
  await pagina.getByText('Transacción añadida.').waitFor();
  comprobar(await pagina.getByText('Regalo de cumpleaños').first().isVisible(), 'crear una transacción desde el formulario');
  await pagina.getByRole('button', { name: 'Editar «Regalo de cumpleaños»' }).click();
  await pagina.getByLabel('Importe (€)').fill('30');
  await pagina.getByRole('button', { name: 'Guardar cambios' }).click();
  await pagina.getByText('Transacción actualizada.').waitFor();
  comprobar(await pagina.locator('.mov', { hasText: 'Regalo de cumpleaños' }).getByText('30,00').isVisible(), 'editar el importe de una transacción');
  await pagina.getByRole('button', { name: 'Eliminar «Regalo de cumpleaños»' }).click();
  await pagina.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await pagina.getByText('Transacción eliminada.').waitFor();
  comprobar(await pagina.getByText('Regalo de cumpleaños').count() === 0, 'eliminar una transacción con confirmación');

  // Guardar lento: se cierra la ventana con Esc y se abre otra antes de que llegue la respuesta (aviso de Codex).
  // La respuesta del primer guardado no debe cerrar la ventana nueva ni perder lo que se escribe en ella.
  await pagina.route('**/api/transacciones', async (ruta) => {
    if (ruta.request().method() === 'POST') await new Promise((r) => setTimeout(r, 1000));
    await ruta.continue();
  });
  await pagina.getByRole('button', { name: 'Nueva transacción' }).first().click();
  await pagina.getByLabel('Importe (€)').fill('1');
  await pagina.getByLabel('Descripción (opcional)').fill('Guardado lento');
  await pagina.getByRole('button', { name: 'Añadir' }).click();
  await pagina.keyboard.press('Escape');
  await pagina.getByRole('button', { name: 'Nueva transacción' }).first().click();
  await pagina.getByLabel('Descripción (opcional)').fill('Lo que escribo ahora');
  await pagina.getByText('Transacción añadida.').waitFor();
  comprobar(await pagina.getByRole('dialog').isVisible() && (await pagina.getByLabel('Descripción (opcional)').inputValue()) === 'Lo que escribo ahora',
    'la respuesta de un guardado lento no cierra la ventana que se abrió después');
  await pagina.keyboard.press('Escape');
  await pagina.unroute('**/api/transacciones');

  // Buscador y filtros. Las respuestas de búsqueda se retrasan 800 ms (red lenta) para escribir mientras llegan.
  await pagina.route(/\/api\/transacciones\?.*q=/, async (ruta) => { await new Promise((r) => setTimeout(r, 800)); await ruta.continue(); });
  const respuestaB = pagina.waitForResponse((r) => r.url().includes('q=alquiler+x'));
  await pagina.getByLabel('Buscar').pressSequentially('alquiler', { delay: 20 });
  await pagina.waitForTimeout(450); // la búsqueda "alquiler" ya ha salido y su respuesta aún no ha llegado
  await pagina.keyboard.type(' x', { delay: 20 });
  await respuestaB; // la respuesta de "alquiler" llega antes y se descarta por vieja; vale la de "alquiler x"
  await pagina.getByText('Ninguna transacción coincide').waitFor();
  comprobar((await pagina.getByLabel('Buscar').inputValue()) === 'alquiler x', 'lo escrito mientras llegaba la respuesta no se pierde');
  comprobar(await pagina.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Buscar'), 'el buscador no pierde el foco al llegar los resultados');
  const respuestaC = pagina.waitForResponse((r) => /q=alquiler(&|$)/.test(r.url()));
  await pagina.getByLabel('Buscar').fill('alquiler');
  await respuestaC;
  await pagina.locator('.mov').nth(11).waitFor();
  comprobar((await pagina.locator('.mov').count()) === 12, 'el buscador encuentra los 12 alquileres');
  await pagina.unroute(/\/api\/transacciones\?.*q=/);
  await pagina.screenshot({ path: join(salida, 'ordenador-transacciones.png'), fullPage: true });
  const descarga = pagina.waitForEvent('download');
  await pagina.getByRole('link', { name: 'Exportar CSV' }).click();
  const csv = await (await descarga).path();
  const { readFileSync } = await import('node:fs');
  const contenido = readFileSync(csv, 'utf8');
  comprobar(contenido.split('\r\n').filter(Boolean).length === 13 && contenido.includes('Alquiler'), 'el CSV exporta las 12 transacciones filtradas y la cabecera');
  await pagina.getByRole('button', { name: 'Quitar filtros' }).click();
  const conCategoria = pagina.waitForResponse((r) => r.url().includes('categoria='));
  await pagina.getByLabel('Categoría').selectOption({ label: 'Vivienda (gasto)' });
  await conCategoria;
  await pagina.locator('.totales').getByText('12').waitFor();
  const soloIngresos = pagina.waitForResponse((r) => r.url().includes('tipo=ingreso'));
  await pagina.getByLabel('Tipo').selectOption('ingreso');
  const respuesta = await soloIngresos;
  comprobar(!respuesta.url().includes('categoria='), 'al pasar a "Solo ingresos" se quita la categoría de gastos del filtro');
  await pagina.locator('.mov', { hasText: 'Nómina mensual' }).first().waitFor();
  comprobar((await pagina.getByLabel('Categoría').inputValue()) === '' && (await pagina.locator('.mov', { hasText: 'Alquiler' }).count()) === 0, 'la lista enseña los ingresos y el desplegable de categoría vuelve a "Todas"');
  await pagina.getByRole('button', { name: 'Quitar filtros' }).click();

  // "Saltar al contenido" lleva el foco al contenido sin cambiar de sección.
  await pagina.keyboard.press('Home');
  await pagina.evaluate(() => document.querySelector('.saltar').focus());
  await pagina.keyboard.press('Enter');
  comprobar(pagina.url().endsWith('#/transacciones') && await pagina.evaluate(() => document.activeElement?.id === 'principal'), '"Saltar al contenido" lleva el foco al contenido y no cambia de sección');

  await pagina.getByRole('link', { name: 'Presupuestos' }).first().click();
  await pagina.getByRole('heading', { name: 'Presupuestos', exact: true }).waitFor();
  await pagina.screenshot({ path: join(salida, 'ordenador-presupuestos.png'), fullPage: true });
  await pagina.getByRole('link', { name: 'Objetivos' }).first().click();
  await pagina.getByRole('heading', { name: 'Objetivos de ahorro' }).waitFor();
  await pagina.locator('.objetivo', { hasText: 'Viaje de verano' }).getByRole('button', { name: 'Aportar' }).click();
  await pagina.getByLabel('Importe que aportas (€)').fill('80');
  await pagina.getByRole('dialog').getByRole('button', { name: 'Aportar' }).click();
  await pagina.getByText('Aportación apuntada.').waitFor();
  comprobar(await pagina.locator('.objetivo', { hasText: 'Viaje de verano' }).getByText('500,00').first().isVisible(), 'aportar a un objetivo sube lo ahorrado');
  await pagina.screenshot({ path: join(salida, 'ordenador-objetivos.png'), fullPage: true });

  // Presupuesto al 99,5 % (aviso de Codex): el porcentaje redondeado dice 100 %, pero no está agotado (quedan 0,50 €).
  await pagina.evaluate(async () => {
    const llamar = (metodo, ruta, datos) => fetch(`/api/${ruta}`, { method: metodo, headers: { 'X-Nexo': '1', 'Content-Type': 'application/json' }, body: datos && JSON.stringify(datos) }).then((r) => r.json());
    const { categoria } = await llamar('POST', 'categorias', { nombre: 'Prueba de límite', tipo: 'gasto', color: '#888888' });
    const hoy = new Date();
    const mes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    await llamar('PUT', 'presupuestos', { mes, categoria_id: categoria.id, limite: '100' });
    await llamar('POST', 'transacciones', { tipo: 'gasto', importe: '99,50', fecha: `${mes}-01`, categoria_id: categoria.id, descripcion: 'Casi todo' });
  });
  await pagina.getByRole('link', { name: 'Presupuestos' }).first().click();
  const presu = pagina.locator('.presu', { hasText: 'Prueba de límite' });
  await presu.waitFor();
  comprobar(await presu.getByText('Cerca del límite').isVisible() && await presu.getByText('Agotado').count() === 0 && await presu.getByText('(99 %)').isVisible(),
    'un presupuesto gastado al 99,5 % sale "Cerca del límite" y 99 %, no "Agotado" ni 100 %');
  await pagina.evaluate(() => fetch('/api/objetivos', { method: 'POST', headers: { 'X-Nexo': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'Casi lleno', meta: '100', ahorrado: '99,50', color: '#888888' }) }));
  await pagina.getByRole('link', { name: 'Objetivos' }).first().click();
  const casi = pagina.locator('.objetivo', { hasText: 'Casi lleno' });
  await casi.waitFor();
  comprobar(await casi.locator('.anillo span').textContent() === '99 %' && await casi.getByText('¡Objetivo conseguido!').count() === 0,
    'un objetivo al 99,5 % sale 99 % y no "conseguido"');

  // Error tardío de una vista que ya no se ve (aviso de Codex): Transacciones tarda y falla después de volver al Panel.
  await pagina.getByRole('link', { name: 'Panel' }).first().click();
  await pagina.locator('.grafico svg').waitFor();
  await pagina.route(/\/api\/transacciones\?/, async (ruta) => { await new Promise((r) => setTimeout(r, 1200)); await ruta.abort(); });
  esperadoSinRed = true;
  await pagina.getByRole('link', { name: 'Transacciones' }).first().click();
  await pagina.waitForTimeout(200);
  await pagina.goBack();
  await pagina.waitForTimeout(2000);
  comprobar(await pagina.locator('.grafico svg').first().isVisible() && await pagina.getByText('No hay conexión con el servidor').count() === 0,
    'el error de una vista que ya no se ve no tapa el Panel');
  await pagina.unroute(/\/api\/transacciones\?/);

  // Búsqueda lenta que falla cuando ya se ha vuelto al Panel: no sale un aviso de error de una pantalla que ya no se ve.
  await pagina.getByRole('link', { name: 'Transacciones' }).first().click();
  await pagina.getByLabel('Buscar').waitFor();
  await pagina.route(/\/api\/transacciones\?.*q=/, async (ruta) => { await new Promise((r) => setTimeout(r, 1500)); await ruta.abort(); });
  await pagina.getByLabel('Buscar').fill('luz');
  await pagina.waitForTimeout(500); // ya ha salido la búsqueda (espera de 300 ms al escribir)
  await pagina.getByRole('link', { name: 'Panel' }).first().click();
  await pagina.waitForTimeout(2000);
  comprobar(await pagina.locator('#avisos').getByText('No hay conexión con el servidor').count() === 0,
    'el error de una búsqueda de Transacciones que llega con el Panel abierto no sale como aviso');
  await pagina.unroute(/\/api\/transacciones\?.*q=/);
  esperadoSinRed = false;
  await pagina.getByRole('link', { name: 'Categorías' }).first().click();
  await pagina.getByRole('heading', { name: 'Categorías', exact: true }).waitFor();
  await pagina.screenshot({ path: join(salida, 'ordenador-categorias.png'), fullPage: true });

  // Modo oscuro (se guarda al recargar).
  await pagina.getByRole('link', { name: 'Panel' }).first().click();
  await pagina.locator('.lateral').getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await pagina.reload();
  await pagina.locator('.grafico svg').waitFor();
  comprobar(await pagina.evaluate(() => document.documentElement.dataset.tema) === 'oscuro', 'el modo oscuro se guarda al recargar');
  await pagina.screenshot({ path: join(salida, 'ordenador-panel-oscuro.png'), fullPage: true });

  // Cerrar sesión sin conexión: no se anuncia como cerrada (la sesión sigue viva en el servidor) (aviso de Codex).
  let sinRedSalir = true;
  await pagina.route('**/api/salir', (ruta) => (sinRedSalir ? ruta.abort() : ruta.continue()));
  esperadoSinRed = true; // la petición cortada a propósito escribe un aviso de red en la consola
  await pagina.locator('.lateral').getByRole('button', { name: 'Salir' }).click();
  await pagina.getByText('No se ha podido cerrar la sesión').waitFor();
  comprobar(await pagina.getByRole('heading', { name: 'Entra en Nexo' }).count() === 0, 'si falla la red al salir, no dice que se ha cerrado la sesión y sigue dentro');
  sinRedSalir = false;
  esperadoSinRed = false;

  // Cerrar sesión.
  await pagina.locator('.lateral').getByRole('button', { name: 'Salir' }).click();
  await pagina.getByRole('heading', { name: 'Entra en Nexo' }).waitFor();
  comprobar(await pagina.getByRole('heading', { name: 'Entra en Nexo' }).isVisible(), 'cerrar sesión vuelve a la pantalla de entrada');
  esperado401 = true; // el 401 de la línea siguiente lo provoca la prueba a propósito
  const estadoApi = await pagina.evaluate(() => fetch('/api/resumen').then((r) => r.status));
  comprobar(estadoApi === 401, 'después de salir, la API pide sesión (401)');

  // Respuesta tardía de la sesión anterior (aviso de Codex): Alex crea una categoría, la recarga de categorías tarda,
  // Alex sale y entra otra persona. Las categorías de Alex no deben aparecer en la pantalla de la otra persona.
  await pagina.getByLabel('Correo electrónico').fill('alex@example.com');
  await pagina.getByLabel('Contraseña').fill('una-clave-de-prueba');
  await pagina.getByRole('button', { name: 'Entrar' }).click();
  await pagina.getByRole('heading', { name: 'Hola, Alex' }).waitFor();
  await pagina.goto(`${base}/#/categorias`);
  await pagina.getByRole('heading', { name: 'Categorías', exact: true }).waitFor();
  let retrasarCategorias = true;
  await pagina.route('**/api/categorias', async (ruta) => {
    if (ruta.request().method() !== 'GET' || !retrasarCategorias) { await ruta.continue(); return; }
    // Se pide ya (con la sesión de Alex) y la respuesta se entrega tarde, cuando ya ha entrado otra persona.
    retrasarCategorias = false;
    const respuesta = await ruta.fetch();
    await new Promise((r) => setTimeout(r, 2500));
    await ruta.fulfill({ response: respuesta });
  });
  await pagina.getByRole('button', { name: 'Añadir' }).last().click();
  await pagina.getByLabel('Nombre').fill('Privada de Alex');
  const pidiendoCategorias = pagina.waitForRequest((r) => r.url().endsWith('/api/categorias') && r.method() === 'GET');
  await pagina.getByRole('button', { name: 'Crear categoría' }).click();
  await pidiendoCategorias; // la recarga de Alex ya ha salido (con su sesión) antes de pulsar Salir
  await pagina.keyboard.press('Escape');
  await pagina.locator('.lateral').getByRole('button', { name: 'Salir' }).click();
  await pagina.getByRole('heading', { name: 'Entra en Nexo' }).waitFor();
  await pagina.getByRole('button', { name: 'Crea una cuenta' }).click();
  await pagina.getByLabel('Nombre').fill('Bea');
  await pagina.getByLabel('Correo electrónico').fill('bea@example.com');
  await pagina.getByLabel('Contraseña').fill('otra-clave-de-prueba');
  await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
  await pagina.locator('.lateral').getByText('bea@example.com').waitFor(); // la dirección sigue en #/categorias
  await pagina.waitForTimeout(3000); // ya ha llegado la respuesta tardía de Alex
  await pagina.getByRole('link', { name: 'Transacciones' }).first().click();
  await pagina.getByRole('heading', { name: 'Transacciones', exact: true }).waitFor();
  await pagina.getByRole('button', { name: 'Nueva transacción' }).first().click();
  const opciones = await pagina.getByRole('dialog').getByLabel('Categoría').locator('option').allTextContents();
  comprobar(opciones.includes('Alimentación') && !opciones.includes('Privada de Alex'), 'una respuesta tardía de la sesión anterior no enseña sus categorías a la siguiente persona');
  await pagina.keyboard.press('Escape');
  await pagina.unroute('**/api/categorias');
  await ctx.close();

  // ---------- Otros tamaños de ordenador (lista del supervisor: 1366 × 768 y 1920 × 1080) ----------
  for (const [ancho, alto] of [[1366, 768], [1920, 1080]]) {
    const otro = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, locale: 'es-ES' });
    const p = await otro.newPage();
    p.on('pageerror', (e) => errores.push(`error de la página (${ancho}): ${e.message}`));
    await p.goto(base);
    await p.getByLabel('Correo electrónico').fill('alex@example.com');
    await p.getByLabel('Contraseña').fill('una-clave-de-prueba');
    await p.getByRole('button', { name: 'Entrar' }).click();
    await p.locator('.grafico svg').waitFor();
    const anchoPagina = await p.evaluate(() => document.documentElement.scrollWidth);
    comprobar(anchoPagina <= ancho, `a ${ancho} × ${alto} la página no se sale de lado (ancho ${anchoPagina})`);
    await p.screenshot({ path: join(salida, `ordenador-${ancho}x${alto}-panel.png`) });
    await otro.close();
  }

  // ---------- Móvil (390 × 844, con dedo) ----------
  for (const tema of ['light', 'dark']) {
    const movil = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', colorScheme: tema });
    const p = await movil.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errores.push(`consola (móvil): ${m.text()}`); });
    p.on('pageerror', (e) => errores.push(`error de la página (móvil): ${e.message}`));
    await p.goto(base);
    await p.getByLabel('Correo electrónico').fill('alex@example.com');
    await p.getByLabel('Contraseña').fill('una-clave-de-prueba');
    if (tema === 'light') await p.screenshot({ path: join(salida, 'movil-entrar.png') });
    await p.getByRole('button', { name: 'Entrar' }).click();
    await p.locator('.grafico svg').waitFor();
    const sufijo = tema === 'light' ? '' : '-oscuro';
    const anchoPagina = await p.evaluate(() => document.documentElement.scrollWidth);
    comprobar(anchoPagina <= 390, `en el móvil (${tema}) la página no se sale de lado (ancho ${anchoPagina})`);
    await p.locator('.grafico .zona').last().tap();
    comprobar(await p.locator('.globo.visible').isVisible(), `en el móvil (${tema}) tocar el gráfico enseña el globo`);
    await p.screenshot({ path: join(salida, `movil-panel${sufijo}.png`), fullPage: true });
    if (tema === 'light') {
      await p.locator('.inferior').getByRole('link', { name: 'Transacciones' }).tap();
      await p.getByRole('heading', { name: 'Transacciones' }).waitFor();
      const sinSalirse = async (seccion) => {
        const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
        comprobar(ancho <= 390, `en el móvil, ${seccion} no se sale de lado (ancho ${ancho})`);
      };
      await sinSalirse('Transacciones');
      await p.screenshot({ path: join(salida, 'movil-transacciones.png'), fullPage: true });
      await p.getByRole('button', { name: 'Nueva transacción' }).tap();
      await p.getByRole('dialog').waitFor();
      await p.screenshot({ path: join(salida, 'movil-nueva-transaccion.png') });
      await p.keyboard.press('Escape');
      await p.locator('.inferior').getByRole('link', { name: 'Presupuestos' }).tap();
      await p.getByRole('heading', { name: 'Presupuestos', exact: true }).waitFor();
      await sinSalirse('Presupuestos');
      await p.screenshot({ path: join(salida, 'movil-presupuestos.png'), fullPage: true });
      await p.locator('.inferior').getByRole('link', { name: 'Objetivos' }).tap();
      await p.getByRole('heading', { name: 'Objetivos de ahorro' }).waitFor();
      await sinSalirse('Objetivos');
      await p.screenshot({ path: join(salida, 'movil-objetivos.png'), fullPage: true });
      await p.locator('.inferior').getByRole('link', { name: 'Categorías' }).tap();
      await p.getByRole('heading', { name: 'Categorías', exact: true }).waitFor();
      await sinSalirse('Categorías');
      await p.goBack();
      await p.getByRole('heading', { name: 'Objetivos de ahorro' }).waitFor();
      comprobar(p.url().endsWith('#/objetivos'), 'el botón Atrás del móvil vuelve a la sección anterior');
    }
    await movil.close();
  }
  // ---------- Móvil a 360 px: correcciones de la auditoría del supervisor (tarea 5) ----------
  // Fallos 1 ("null" bajo la lista), 2 (el botón "+" tapa lo último), 3 (anillo al 100 %), 4 (globo que no se cierra
  // en el móvil), 5 (contraste en modo claro) y 8 (controles dentro de un role="img"). Capturas "movil360-*.png".
  {
    const ctx360 = await navegador.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', colorScheme: 'light' });
    const p = await ctx360.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errores.push(`consola (360): ${m.text()}`); });
    p.on('pageerror', (e) => errores.push(`error de la página (360): ${e.message}`));
    await p.goto(base);
    await p.getByLabel('Correo electrónico').fill('alex@example.com');
    await p.getByLabel('Contraseña').fill('una-clave-de-prueba');
    await p.getByRole('button', { name: 'Entrar' }).click();
    await p.locator('.grafico svg').waitFor();

    // Fallo 2: al final de cada vista, el botón "+" no tapa ningún control ni texto de la vista.
    const tapados = () => p.evaluate(() => {
      const boton = document.querySelector('.flotante').getBoundingClientRect();
      const choca = (r) => r.width > 0 && r.height > 0 && r.left < boton.right && r.right > boton.left && r.top < boton.bottom && r.bottom > boton.top;
      const lista = [];
      for (const e of document.querySelectorAll('#principal button, #principal a, #principal input, #principal select, #principal [tabindex], #principal .mov, #principal .cat, #principal .presu, #principal p, #principal li')) {
        if (choca(e.getBoundingClientRect())) lista.push(e.getAttribute('aria-label') || e.textContent.trim().slice(0, 40) || e.tagName);
      }
      return lista;
    });
    const alFinal = async () => {
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(150);
    };
    for (const [enlace, titulo] of [['Panel', 'Hola, Alex'], ['Transacciones', 'Transacciones'], ['Presupuestos', 'Presupuestos'], ['Objetivos', 'Objetivos de ahorro'], ['Categorías', 'Categorías']]) {
      await p.locator('.inferior').getByRole('link', { name: enlace }).tap();
      await p.getByRole('heading', { name: titulo, exact: true }).waitFor();
      await p.waitForTimeout(200);
      await alFinal();
      const lista = await tapados();
      comprobar(lista.length === 0, `a 360 px, al final de ${enlace} el botón "+" no tapa nada (${lista.join(' | ') || 'nada'})`);
      if (enlace === 'Transacciones' || enlace === 'Categorías') await p.screenshot({ path: join(salida, `movil360-${enlace === 'Categorías' ? 'categorias' : 'transacciones'}-final.png`) });
      // Fallo 1: ninguna vista enseña la palabra "null".
      const texto = await p.locator('#principal').innerText();
      comprobar(!/\bnull\b/.test(texto), `a 360 px, ${enlace} no enseña la palabra "null"`);
    }

    // Fallo 4: el globo del gráfico se cierra al hacer scroll, al tocar fuera y poco después de soltar el dedo.
    await p.locator('.inferior').getByRole('link', { name: 'Panel' }).tap();
    await p.getByRole('heading', { name: 'Hola, Alex' }).waitFor();
    const zona = p.locator('.grafico .zona').nth(6);
    await zona.scrollIntoViewIfNeeded();
    const globo = p.locator('.globo');
    await zona.tap();
    comprobar(await globo.evaluate((e) => e.classList.contains('visible')), 'a 360 px, tocar una barra enseña el globo');
    await p.evaluate(() => window.scrollBy(0, 120));
    await p.waitForTimeout(100);
    comprobar(!(await globo.evaluate((e) => e.classList.contains('visible'))), 'a 360 px, el globo se cierra al hacer scroll');
    await p.screenshot({ path: join(salida, 'movil360-globo-tras-scroll.png') });
    await zona.scrollIntoViewIfNeeded();
    // Tocar un punto de fuera que ya se ve y no se puede pulsar (el título "Evolución financiera"), sin que la página se
    // mueva, para no confundirlo con el cierre por scroll. (En Chromium, tocar la zona también le da el foco y al tocar
    // fuera lo pierde: el "blur" también cierra. Lo que se comprueba es lo que ve la persona.)
    const fuera = await p.evaluate(() => {
      const titulo = [...document.querySelectorAll('.tarjeta h2')].find((h) => h.textContent === 'Evolución financiera');
      titulo.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -70); // por debajo de la barra fija de arriba
      const r = titulo.getBoundingClientRect();
      return { x: r.left + 10, y: r.top + r.height / 2 };
    });
    await p.waitForTimeout(150);
    await zona.tap();
    comprobar(await globo.evaluate((e) => e.classList.contains('visible')), 'a 360 px, el globo vuelve a abrirse al tocar la barra');
    fuera.scroll = await p.evaluate(() => window.scrollY);
    await p.touchscreen.tap(fuera.x, fuera.y);
    await p.waitForTimeout(100);
    const scrollDespues = await p.evaluate(() => window.scrollY);
    comprobar(scrollDespues === fuera.scroll && !(await globo.evaluate((e) => e.classList.contains('visible'))),
      `a 360 px, el globo se cierra al tocar fuera del gráfico, sin desplazar la página (${fuera.scroll} → ${scrollDespues})`);
    await zona.tap();
    comprobar(await globo.evaluate((e) => e.classList.contains('visible')), 'a 360 px, el globo sigue abierto justo después de soltar el dedo');
    await p.waitForTimeout(2200);
    comprobar(!(await globo.evaluate((e) => e.classList.contains('visible'))), 'a 360 px, el globo se cierra solo poco después de soltar el dedo');

    // Con el teclado (foco), el desplazamiento que hace el navegador para enseñar la zona no cierra el globo.
    await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    await p.waitForTimeout(100);
    await zona.evaluate((e) => e.focus());
    await p.waitForTimeout(150);
    comprobar(await p.evaluate(() => window.scrollY) > 0 && await globo.evaluate((e) => e.classList.contains('visible')),
      'con el foco del teclado el globo sigue abierto aunque la página se desplace para enseñar la zona');
    await zona.evaluate((e) => e.blur());

    // Fallo 8: ningún role="img" tiene controles dentro (axe: nested-interactive).
    const anidados = await p.evaluate(() => [...document.querySelectorAll('[role="img"]')].filter((e) => e.querySelector('button, a, input, [tabindex], [role="button"]')).length);
    comprobar(anidados === 0, `ningún role="img" tiene controles dentro (${anidados})`);

    // Fallo 5: contraste WCAG AA de todo el texto visible en modo claro (cálculo propio con la fórmula de WCAG 2.x;
    // los textos sobre un degradado o una imagen no se pueden calcular así y se cuentan aparte).
    const contraste = () => p.evaluate(() => {
      const rgba = (t) => { const m = t.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return [m[0], m[1], m[2], m[3] ?? 1]; };
      const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
      const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const fondoDe = (e) => {
        const capas = [];
        for (let n = e; n; n = n.parentElement) {
          const st = getComputedStyle(n);
          if (st.backgroundImage !== 'none') return null;
          const c = rgba(st.backgroundColor);
          if (c[3] > 0) capas.push(c);
          if (c[3] === 1) break;
        }
        let fondo = [255, 255, 255, 1];
        for (const c of capas.reverse()) fondo = sobre(c, fondo);
        return fondo;
      };
      const malos = [];
      let sinCalcular = 0;
      const recorrido = document.createTreeWalker(document.querySelector('.app'), NodeFilter.SHOW_TEXT);
      const vistos = new Set();
      while (recorrido.nextNode()) {
        const nodo = recorrido.currentNode;
        const e = nodo.parentElement;
        if (!nodo.textContent.trim() || vistos.has(e) || e.closest('svg')) continue;
        vistos.add(e);
        const r = e.getBoundingClientRect();
        const st = getComputedStyle(e);
        if (r.width === 0 || st.visibility === 'hidden' || e.closest('.oculto-lector, [hidden], .globo')) continue;
        let opacidad = 1;
        for (let n = e; n; n = n.parentElement) opacidad *= Number(getComputedStyle(n).opacity);
        if (opacidad < 1) continue; // texto apagado a propósito (por ejemplo, un botón desactivado)
        const fondo = fondoDe(e);
        if (!fondo) { sinCalcular += 1; continue; }
        const color = sobre(rgba(st.color), fondo);
        const [a, b] = [lum(color), lum(fondo)].sort((x, y) => y - x);
        const ratio = (a + 0.05) / (b + 0.05);
        const tamano = parseFloat(st.fontSize);
        const grande = tamano >= 24 || (tamano >= 18.66 && Number(st.fontWeight) >= 700);
        if (ratio < (grande ? 3 : 4.5)) malos.push(`${nodo.textContent.trim().slice(0, 30)} (${ratio.toFixed(2)}:1)`);
      }
      return { malos, sinCalcular };
    });
    for (const [enlace, titulo] of [['Panel', 'Hola, Alex'], ['Transacciones', 'Transacciones'], ['Presupuestos', 'Presupuestos'], ['Objetivos', 'Objetivos de ahorro']]) {
      await p.locator('.inferior').getByRole('link', { name: enlace }).tap();
      await p.getByRole('heading', { name: titulo, exact: true }).waitFor();
      await p.waitForTimeout(200);
      const { malos, sinCalcular } = await contraste();
      comprobar(malos.length === 0, `contraste AA en modo claro en ${enlace} (${malos.join(' | ') || 'todo bien'}; ${sinCalcular} textos sobre degradado sin calcular)`);
    }
    // axe-core, solo si se le pasa su archivo (NEXO_AXE=/ruta/axe.min.js): no es una dependencia del proyecto.
    if (process.env.NEXO_AXE) {
      for (const [enlace, titulo] of [['Panel', 'Hola, Alex'], ['Transacciones', 'Transacciones'], ['Presupuestos', 'Presupuestos'], ['Objetivos', 'Objetivos de ahorro']]) {
        await p.locator('.inferior').getByRole('link', { name: enlace }).tap();
        await p.getByRole('heading', { name: titulo, exact: true }).waitFor();
        await p.waitForTimeout(200);
        await p.addScriptTag({ path: process.env.NEXO_AXE });
        const fallos = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['color-contrast', 'nested-interactive'] })).violations
          .map((v) => `${v.id}: ${v.nodes.length}`));
        comprobar(fallos.length === 0, `axe-core (color-contrast y nested-interactive) sin errores en ${enlace} (${fallos.join(', ') || 'ninguno'})`);
      }
    }

    // Fallo 3: con una sola categoría de gasto el anillo es un anillo (con hueco), no un círculo lleno.
    await p.evaluate(async () => {
      const llamar = (metodo, ruta, datos) => fetch(`/api/${ruta}`, { method: metodo, headers: { 'X-Nexo': '1', 'Content-Type': 'application/json' }, body: datos && JSON.stringify(datos) });
      await llamar('POST', 'salir');
      await llamar('POST', 'registro', { nombre: 'Bea', email: 'bea@example.com', clave: 'otra-clave-de-prueba' });
      const { categorias } = await (await llamar('GET', 'categorias')).json();
      const hoy = new Date();
      const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
      await llamar('POST', 'transacciones', { tipo: 'gasto', importe: '42,50', fecha, categoria_id: categorias.find((c) => c.nombre === 'Vivienda').id, descripcion: 'Único gasto' });
    });
    await p.goto(`${base}/#/panel`);
    await p.reload();
    await p.locator('.donut svg').waitFor();
    await p.locator('.donut').scrollIntoViewIfNeeded();
    const anillo = await p.evaluate(() => {
      const caja = document.querySelector('.donut svg').getBoundingClientRect();
      const x = caja.left + caja.width / 2;
      const y = caja.top + caja.height / 2;
      const enCentro = document.elementsFromPoint(x, y).some((e) => e.tagName === 'path');
      const enBorde = document.elementsFromPoint(x, caja.top + caja.height * 0.08).some((e) => e.tagName === 'path');
      return { enCentro, enBorde, trozos: document.querySelectorAll('.donut path').length };
    });
    comprobar(anillo.trozos === 1 && anillo.enBorde && !anillo.enCentro, `con una sola categoría el anillo tiene hueco en el centro (${JSON.stringify(anillo)})`);
    await p.locator('.donut').screenshot({ path: join(salida, 'movil360-anillo-100.png') });
    // Fallo 1: con una sola página de transacciones (Bea tiene una) no sale "null" debajo de la lista.
    await p.locator('.inferior').getByRole('link', { name: 'Transacciones' }).tap();
    await p.locator('.mov', { hasText: 'Único gasto' }).waitFor();
    const textoLista = await p.locator('#principal').innerText();
    comprobar(!/\bnull\b/.test(textoLista) && await p.locator('.paginacion').count() === 0,
      'con una sola página de transacciones no sale "null" debajo de la lista');
    await p.screenshot({ path: join(salida, 'movil360-transacciones-una-pagina.png'), fullPage: true });
    await ctx360.close();
  }
} finally {
  await navegador.close();
  servidor.close();
  bd.close();
}

for (const e of errores) console.error(e);
console.log(`\n${comprobadas} comprobaciones, ${comprobadas - errores.filter((e) => !e.startsWith('consola') && !e.startsWith('error de')).length} bien.`);
console.log(errores.length ? `${errores.length} problema(s).` : `Todo bien. Capturas en ${salida}`);
process.exit(errores.length ? 1 : 0);
