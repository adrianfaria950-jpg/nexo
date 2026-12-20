// Nexo: la aplicación del navegador (una sola página). Habla con la API del servidor (/api/...).
// Todo el texto que viene del usuario se pone con textContent (nunca como HTML), para que no se pueda inyectar código.
import { evolucion, donut } from './graficos.js';

// ---------- Formatos (euros y español) ----------

const formatoEuros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const formatoCorto = new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 });
const formatoMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatoMesCorto = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' });
const formatoFecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const fmt = {
  euros: (cent) => formatoEuros.format(cent / 100),
  euroCorto: (cent) => `${formatoCorto.format(cent / 100)} €`,
  nombreMes: (mes, corto = false) => {
    const f = new Date(`${mes}-01T00:00:00Z`);
    const texto = corto ? formatoMesCorto.format(f).replace('.', '') : formatoMes.format(f);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  },
  fecha: (texto) => formatoFecha.format(new Date(`${texto}T00:00:00Z`)),
  /** Céntimos a texto para un campo ("12,50"). */
  campo: (cent) => (cent / 100).toFixed(2).replace('.', ','),
};

const hoy = () => {
  const f = new Date();
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};
const mesActual = () => hoy().slice(0, 7);
const sumarMeses = (mes, n) => {
  const f = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1));
  return `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, '0')}`;
};
const IMPORTE = /^\d{1,9}([.,]\d{1,2})?$/;

// ---------- Ayudas del DOM ----------

/**
 * Crea un elemento. `props` admite class, text, atributos (aria-*, data-*...) y on: {evento: función}.
 * Los hijos pueden ser elementos o textos (los textos se ponen como texto, nunca como HTML).
 */
function el(etiqueta, props = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'style') Object.assign(e.style, v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const h of hijos.flat()) if (h !== null && h !== undefined && h !== false) e.append(h);
  return e;
}

/** Iconos propios (trazos SVG sencillos). */
const TRAZOS = {
  panel: 'M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z',
  lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  presupuesto: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  objetivo: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-4a6 6 0 1 0 0-12 6 6 0 0 0 0 12zm0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  etiqueta: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  mas: 'M12 5v14M5 12h14',
  sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  luna: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  salir: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  editar: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  borrar: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6',
  izquierda: 'M15 18l-6-6 6-6',
  derecha: 'M9 18l6-6-6-6',
  buscar: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  descargar: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  sube: 'M7 17 17 7M7 7h10v10',
  baja: 'M7 7l10 10M17 7v10H7',
  cartera: 'M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 14h.01M2 9l4-6h12l2 4',
  hucha: 'M19 7c-1-2-4-3-7-3C7 4 4 7 4 11c0 2 1 3.5 2 4.5V20h3v-2h5v2h3v-3.5c1-.7 2-1.8 2.4-3.5H22v-4h-2c-.2-.7-.5-1.4-1-2zM16 10h.01',
  ok: 'M20 6 9 17l-5-5',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  filtro: 'M22 3H2l8 9.5V19l4 2v-8.5z',
};
function icono(nombre) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', TRAZOS[nombre]);
  s.append(p);
  return s;
}

/** Aviso corto abajo de la pantalla (también lo leen los lectores de pantalla). */
function avisar(texto, error = false) {
  const caja = document.getElementById('avisos');
  const a = el('div', { class: `aviso${error ? ' error' : ''}`, text: texto });
  while (caja.children.length >= 2) caja.firstElementChild.remove(); // como mucho 2 avisos a la vez
  caja.append(a);
  setTimeout(() => a.remove(), error ? 5000 : 3000);
}

// ---------- API ----------

class ErrorApi extends Error {
  constructor(estado, mensaje) { super(mensaje); this.estado = estado; }
}

/** Llama a la API. Lleva la cabecera X-Nexo (protección contra peticiones de otras webs). */
async function api(metodo, ruta, datos) {
  const generacion = estado.generacion;
  const opciones = { method: metodo, headers: { 'X-Nexo': '1' }, credentials: 'same-origin' };
  if (datos !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(datos);
  }
  let respuesta;
  try {
    respuesta = await fetch(`/api/${ruta}`, opciones);
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    // Un 401 tardío de una sesión anterior no saca a la persona que ha entrado después.
    if (respuesta.status === 401 && estado.usuario && ruta !== 'entrar' && generacion === estado.generacion) {
      reiniciarEstado();
      pintarAcceso('entrar');
    }
    throw new ErrorApi(respuesta.status, cuerpo.error || 'Ha fallado algo. Inténtalo de nuevo.');
  }
  return cuerpo;
}

// ---------- Estado ----------

const FILTROS_VACIOS = { q: '', tipo: '', categoria: '', desde: '', hasta: '', min: '', max: '', orden: 'fecha_desc', pagina: 1 };
const estado = {
  usuario: null,
  categorias: [],
  mesPanel: mesActual(),
  mesPresupuestos: mesActual(),
  periodo: 12,
  filtros: { ...FILTROS_VACIOS },
  /** Funciones para limpiar la vista anterior (oyentes de gráficos). */
  limpiar: [],
  /** Sube cada vez que se sale: una respuesta que llega tarde de la sesión anterior se descarta. */
  generacion: 0,
};

/** Vuelve al estado del principio (al salir): la persona siguiente no ve lo que buscó ni filtró la anterior. */
function reiniciarEstado() {
  Object.assign(estado, { usuario: null, categorias: [], mesPanel: mesActual(), mesPresupuestos: mesActual(), periodo: 12, filtros: { ...FILTROS_VACIOS } });
  estado.generacion += 1;
}
const raiz = document.getElementById('raiz');

const VISTAS = {
  panel: { titulo: 'Panel', icono: 'panel', pintar: vistaPanel },
  transacciones: { titulo: 'Transacciones', icono: 'lista', pintar: vistaTransacciones },
  presupuestos: { titulo: 'Presupuestos', icono: 'presupuesto', pintar: vistaPresupuestos },
  objetivos: { titulo: 'Objetivos', icono: 'objetivo', pintar: vistaObjetivos },
  categorias: { titulo: 'Categorías', icono: 'etiqueta', pintar: vistaCategorias },
};

/** Vista de la dirección (#/panel...). Lo que no sea una vista conocida va al panel. */
function vistaActual() {
  const nombre = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return Object.hasOwn(VISTAS, nombre) ? nombre : 'panel';
}

// ---------- Tema ----------

function temaActual() { return document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro'; }
function botonTema(clase = 'btn btn-icono') {
  const b = el('button', { type: 'button', class: `${clase} boton-tema` });
  const pintar = () => {
    const oscuro = temaActual() === 'oscuro';
    b.replaceChildren(icono(oscuro ? 'sol' : 'luna'));
    b.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    b.title = b.getAttribute('aria-label');
  };
  b.addEventListener('click', () => {
    const nuevo = temaActual() === 'oscuro' ? 'claro' : 'oscuro';
    document.documentElement.dataset.tema = nuevo;
    try { localStorage.setItem('nexo-tema', nuevo); } catch { /* sin almacenamiento: solo dura esta visita */ }
    document.querySelectorAll('.boton-tema').forEach((x) => x.dispatchEvent(new Event('pintar')));
    // Los gráficos leen los colores del tema: se vuelve a pintar la vista.
    if (estado.usuario) pintarVista();
  });
  b.addEventListener('pintar', pintar);
  pintar();
  return b;
}

// ---------- Pantalla de entrada y registro ----------

function pintarAcceso(modo) {
  cerrarModal();
  limpiarVista();
  const esRegistro = modo === 'registro';
  const error = el('p', { class: 'error-form', role: 'alert' });
  const campos = [];
  if (esRegistro) campos.push(campo('Nombre', el('input', { class: 'entrada', name: 'nombre', autocomplete: 'given-name', required: true, maxlength: 60 })));
  campos.push(campo('Correo electrónico', el('input', { class: 'entrada', name: 'email', type: 'email', autocomplete: 'email', required: true, maxlength: 254 })));
  campos.push(campo('Contraseña', el('input', {
    class: 'entrada', name: 'clave', type: 'password', required: true, minlength: esRegistro ? 8 : undefined, maxlength: 200,
    autocomplete: esRegistro ? 'new-password' : 'current-password',
  }), esRegistro ? 'Al menos 8 caracteres.' : undefined));
  const enviar = el('button', { class: 'btn btn-primario', type: 'submit', text: esRegistro ? 'Crear cuenta' : 'Entrar' });
  const form = el('form', { novalidate: true }, campos, error, enviar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    error.textContent = '';
    if (!form.checkValidity()) {
      const malo = form.querySelector(':invalid');
      error.textContent = malo?.name === 'email' ? 'Escribe un correo válido.'
        : malo?.name === 'clave' ? (esRegistro ? 'La contraseña tiene que tener al menos 8 caracteres.' : 'Escribe tu contraseña.')
          : 'Rellena todos los campos.';
      malo?.focus();
      return;
    }
    enviar.disabled = true;
    try {
      const r = await api('POST', esRegistro ? 'registro' : 'entrar', datos);
      estado.usuario = r.usuario;
      await arrancarApp();
      avisar(esRegistro ? `¡Bienvenido a Nexo, ${r.usuario.nombre}!` : `Hola de nuevo, ${r.usuario.nombre}.`);
    } catch (err) {
      error.textContent = err.message;
    } finally {
      enviar.disabled = false;
    }
  });

  const puntos = [
    'Panel con saldo, ingresos, gastos y ahorro del mes',
    'Presupuestos por categoría y objetivos de ahorro',
    'Gráficos, buscador, filtros y exportación a CSV',
  ];
  raiz.replaceChildren(el('div', { class: 'acceso' },
    el('section', { class: 'acceso-marca' },
      el('div', {}, el('div', { class: 'logo' }, el('img', { src: '/icono.svg', alt: '' }), 'Nexo')),
      el('div', {},
        el('h1', { text: 'Tus finanzas, claras y bajo control.' }),
        el('p', { text: 'Apunta tus ingresos y gastos, fija presupuestos y sigue tus objetivos de ahorro.' }),
        el('ul', { class: 'acceso-puntos' }, puntos.map((p) => el('li', {}, icono('ok'), p)))),
      el('p', { class: 'marca-pie', text: 'Cada cuenta solo ve sus propios datos.' })),
    el('main', { class: 'acceso-formulario', id: 'principal', tabindex: '-1' },
      el('div', { class: 'tema-flotante' }, botonTema()),
      el('div', { class: 'tarjeta-acceso' },
        el('div', {},
          el('h2', { text: esRegistro ? 'Crea tu cuenta' : 'Entra en Nexo' }),
          el('p', { class: 'sub', text: esRegistro ? 'Es gratis y solo tardas un minuto.' : 'Escribe tu correo y tu contraseña.' })),
        form,
        el('p', { class: 'aviso-demo', role: 'note', text: 'Aplicación de prueba: no uses datos reales ni una contraseña que uses en otros sitios.' }),
        el('p', { class: 'cambiar-modo' },
          esRegistro ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? ',
          el('button', { type: 'button', class: 'enlace', text: esRegistro ? 'Entra' : 'Crea una cuenta',
            on: { click: () => pintarAcceso(esRegistro ? 'entrar' : 'registro') } }))))));
  raiz.removeAttribute('aria-busy');
  form.querySelector('input')?.focus();
}

/** Campo con su etiqueta (y una ayuda opcional). */
function campo(texto, entrada, ayuda) {
  return el('label', { class: 'campo' }, el('span', { text: texto }), entrada, ayuda ? el('small', { class: 'ayuda', text: ayuda }) : null);
}

// ---------- Estructura de la aplicación ----------

async function arrancarApp() {
  const generacion = estado.generacion;
  await cargarCategorias();
  if (generacion !== estado.generacion || !estado.usuario) return; // se salió mientras cargaba
  const enlaces = (clase) => Object.entries(VISTAS).map(([id, v]) => el('a', { href: `#/${id}`, 'data-vista': id, class: clase }, icono(v.icono), el('span', { text: v.titulo })));
  const salir = async () => {
    try {
      await api('POST', 'salir');
    } catch (err) {
      // 401: la sesión ya no existía (api() ya ha vuelto a la entrada). Otro fallo: la sesión sigue abierta en el servidor,
      // así que no se dice que se ha cerrado; la persona puede volver a intentarlo.
      if (err.estado !== 401) { avisar(`No se ha podido cerrar la sesión. ${err.message}`, true); return; }
    }
    reiniciarEstado();
    pintarAcceso('entrar');
    avisar('Has cerrado la sesión.');
  };
  const inicial = (estado.usuario.nombre.trim()[0] || '?').toUpperCase();
  raiz.replaceChildren(el('div', { class: 'app' },
    el('aside', { class: 'lateral', 'aria-label': 'Menú principal' },
      el('div', { class: 'logo' }, el('img', { src: '/icono.svg', alt: '' }), 'Nexo'),
      el('nav', { class: 'menu', 'aria-label': 'Secciones' }, enlaces()),
      el('div', { class: 'lateral-pie' },
        el('div', { class: 'usuario' }, el('span', { class: 'avatar', 'aria-hidden': 'true', text: inicial }),
          el('div', {}, el('strong', { text: estado.usuario.nombre }), el('span', { text: estado.usuario.email }))),
        el('div', { class: 'lateral-botones' },
          botonTema('btn btn-fantasma'),
          el('button', { type: 'button', class: 'btn btn-fantasma', on: { click: salir } }, icono('salir'), 'Salir')))),
    el('header', { class: 'superior' },
      el('div', { class: 'logo' }, el('img', { src: '/icono.svg', alt: '' }), 'Nexo'),
      el('div', { class: 'acciones' }, botonTema(),
        el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Cerrar sesión', title: 'Cerrar sesión', on: { click: salir } }, icono('salir')))),
    el('main', { class: 'principal', id: 'principal', tabindex: '-1' }),
    el('nav', { class: 'inferior', 'aria-label': 'Secciones' }, enlaces()),
    el('button', { type: 'button', class: 'flotante', 'aria-label': 'Nueva transacción', on: { click: () => formTransaccion() } }, icono('mas'))));
  raiz.removeAttribute('aria-busy');
  pintarVista();
}

async function cargarCategorias() {
  const generacion = estado.generacion;
  const { categorias } = await api('GET', 'categorias');
  // Si mientras tanto se salió (y quizá entró otra persona), estas categorías ya no son de la sesión actual.
  if (generacion !== estado.generacion) return;
  estado.categorias = categorias;
  // Un filtro con una categoría que ya no existe dejaría la lista vacía sin motivo visible.
  const f = estado.filtros;
  if (f.categoria && f.categoria !== 'ninguna' && !estado.categorias.some((c) => String(c.id) === f.categoria)) f.categoria = '';
}

function limpiarVista() {
  for (const fn of estado.limpiar) fn();
  estado.limpiar = [];
}

/** Pinta la vista de la dirección actual. */
async function pintarVista() {
  const principal = document.getElementById('principal');
  if (!principal || !estado.usuario) return;
  limpiarVista();
  const id = vistaActual();
  document.querySelectorAll('[data-vista]').forEach((a) => {
    if (a.dataset.vista === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = `${VISTAS[id].titulo} · Nexo`;
  const turno = (pintarVista.turno = (pintarVista.turno || 0) + 1);
  try {
    const contenido = await VISTAS[id].pintar();
    // Si mientras cargaba se cambió de vista, no se pinta esta (se quedaría la vieja encima de la nueva).
    if (turno !== pintarVista.turno || !contenido) return;
    principal.replaceChildren(contenido);
    contenido.dispatchEvent(new Event('montada'));
  } catch (err) {
    // Un error de una vista que ya no se está viendo tampoco se pinta (taparía la vista actual).
    if (err.estado === 401 || turno !== pintarVista.turno) return;
    principal.replaceChildren(el('div', { class: 'tarjeta vacio' }, el('p', { text: err.message }),
      el('button', { type: 'button', class: 'btn', text: 'Reintentar', on: { click: pintarVista } })));
  }
}

/** Repinta la vista actual sin perder la posición de la página. */
async function refrescar() {
  const y = window.scrollY;
  await pintarVista();
  window.scrollTo(0, y);
}

function cabecera(titulo, subtitulo, ...acciones) {
  return el('div', { class: 'cabecera' },
    el('div', {}, el('h1', { text: titulo }), subtitulo ? el('p', { text: subtitulo }) : null),
    el('div', { class: 'acciones' }, acciones));
}

function selectorMes(mes, alCambiar) {
  return el('div', { class: 'selector-mes', role: 'group', 'aria-label': 'Mes' },
    el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Mes anterior', on: { click: () => alCambiar(sumarMeses(mes, -1)) } }, icono('izquierda')),
    el('strong', { 'aria-live': 'polite', text: fmt.nombreMes(mes) }),
    el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': 'Mes siguiente', on: { click: () => alCambiar(sumarMeses(mes, 1)) } }, icono('derecha')));
}

function botonNueva() {
  return el('button', { type: 'button', class: 'btn btn-primario boton-nueva-escritorio', on: { click: () => formTransaccion() } }, icono('mas'), 'Nueva transacción');
}

function vacio(texto, iconoNombre = 'lista') {
  return el('div', { class: 'vacio' }, icono(iconoNombre), el('p', { text: texto }));
}

// ---------- Panel ----------

async function vistaPanel() {
  const mes = estado.mesPanel;
  const [r, evo] = await Promise.all([
    api('GET', `resumen?mes=${mes}`),
    api('GET', `evolucion?mes=${mes}&meses=${estado.periodo}`),
  ]);
  const variacion = (actual, anterior, bueno) => {
    if (!anterior) return el('span', { class: 'nota', text: 'Sin datos del mes anterior' });
    const cambio = Math.round(((actual - anterior) / Math.abs(anterior)) * 100) || 0; // || 0: nunca "-0 %"
    const mejor = bueno === 'sube' ? cambio >= 0 : cambio <= 0;
    return el('span', { class: 'nota' }, el('span', { class: mejor ? 'sube' : 'baja', text: `${cambio > 0 ? '+' : ''}${cambio.toLocaleString('es-ES')} %` }), ' frente al mes anterior');
  };
  const kpi = (titulo, valor, nota, iconoNombre, claseIcono, destacado = false) => el('div', { class: `tarjeta kpi${destacado ? ' destacado' : ''}` },
    el('div', { class: 'kpi-cab' }, el('span', { text: titulo }), el('span', { class: `kpi-icono ${claseIcono}` }, icono(iconoNombre))),
    el('div', { class: 'valor', text: valor }), nota);

  const tasa = r.tasa_ahorro === null ? 'Sin ingresos este mes' : `${r.tasa_ahorro.toLocaleString('es-ES')} % de tus ingresos`;
  const kpis = el('section', { class: 'rejilla kpis', 'aria-label': 'Resumen del mes' },
    kpi('Saldo', fmt.euros(r.saldo_cent), el('span', { class: 'nota', text: `Al final de ${fmt.nombreMes(mes).toLowerCase()}` }), 'cartera', '', true),
    kpi('Ingresos', fmt.euros(r.ingresos_cent), variacion(r.ingresos_cent, r.anterior.ingresos_cent, 'sube'), 'sube', 'icono-ingreso'),
    kpi('Gastos', fmt.euros(r.gastos_cent), variacion(r.gastos_cent, r.anterior.gastos_cent, 'baja'), 'baja', 'icono-gasto'),
    kpi('Ahorro del mes', fmt.euros(r.ahorro_cent), el('span', { class: 'nota', text: tasa }), 'hucha', 'icono-ahorro'));

  const cajaEvolucion = el('div');
  const periodo = el('select', { class: 'entrada', 'aria-label': 'Periodo del gráfico', style: { width: 'auto', minHeight: '36px', padding: '4px 10px' },
    on: { change: (e) => { estado.periodo = Number(e.target.value); refrescar(); } } },
  [3, 6, 12, 24].map((n) => el('option', { value: String(n), text: `Últimos ${n} meses`, selected: n === estado.periodo })));
  const tarjetaEvolucion = el('section', { class: 'tarjeta' },
    el('div', { class: 'tarjeta-cab' }, el('h2', { text: 'Evolución financiera' }), periodo), cajaEvolucion);

  const cajaDonut = el('div');
  const tarjetaDonut = el('section', { class: 'tarjeta' },
    el('div', { class: 'tarjeta-cab' }, el('h2', { text: 'Gastos por categoría' })),
    r.gastos_por_categoria.length ? cajaDonut : vacio('No hay gastos en este mes.', 'presupuesto'));

  const presu = el('section', { class: 'tarjeta' },
    el('div', { class: 'tarjeta-cab' }, el('h2', { text: 'Presupuestos del mes' }), el('a', { class: 'btn btn-pequeno', href: '#/presupuestos', text: 'Ver todos' })),
    r.presupuestos.length ? r.presupuestos.slice(0, 4).map(filaPresupuesto) : vacio('Aún no tienes presupuestos para este mes.', 'presupuesto'));

  const ultimas = el('section', { class: 'tarjeta' },
    el('div', { class: 'tarjeta-cab' }, el('h2', { text: 'Últimas transacciones' }), el('a', { class: 'btn btn-pequeno', href: '#/transacciones', text: 'Ver todas' })),
    r.ultimas.length ? el('ul', { class: 'lista' }, r.ultimas.map((t) => filaTransaccion(t, false))) : vacio('Aún no has apuntado ninguna transacción. Pulsa «Nueva transacción» para empezar.'));

  const vista = el('div', {},
    cabecera(`Hola, ${estado.usuario.nombre}`, 'Este es el resumen de tus finanzas.',
      selectorMes(mes, (m) => { estado.mesPanel = m; refrescar(); }), botonNueva()),
    kpis,
    el('div', { class: 'rejilla dos seccion' }, tarjetaEvolucion, tarjetaDonut),
    el('div', { class: 'rejilla dos-iguales seccion' }, presu, ultimas));
  vista.addEventListener('montada', () => {
    estado.limpiar.push(evolucion(cajaEvolucion, evo.meses, fmt));
    if (r.gastos_por_categoria.length) donut(cajaDonut, r.gastos_por_categoria, fmt);
  });
  return vista;
}

// ---------- Transacciones ----------

function filaTransaccion(t, conBotones = true) {
  const esGasto = t.tipo === 'gasto';
  const nombreCat = t.categoria ?? 'Sin categoría';
  const titulo = t.descripcion || nombreCat;
  return el('li', { class: 'mov' },
    el('span', { class: 'mov-icono', style: { background: t.color ?? '#94a3b8' }, 'aria-hidden': 'true', text: (nombreCat.trim()[0] || '?').toUpperCase() }),
    el('div', { class: 'mov-texto' }, el('strong', { text: titulo }), el('span', { text: `${nombreCat} · ${fmt.fecha(t.fecha)}` })),
    el('span', { class: `mov-importe ${esGasto ? 'negativo' : 'positivo'}`, text: `${esGasto ? '−' : '+'}${fmt.euros(t.importe_cent)}` }),
    conBotones ? el('div', { class: 'mov-botones' },
      el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': `Editar «${titulo}»`, title: 'Editar', on: { click: () => formTransaccion(t) } }, icono('editar')),
      el('button', { type: 'button', class: 'btn btn-icono peligro', 'aria-label': `Eliminar «${titulo}»`, title: 'Eliminar',
        on: { click: () => confirmar(`¿Eliminar «${titulo}»?`, `Se borrará esta transacción de ${fmt.euros(t.importe_cent)}. No se puede deshacer.`, 'Eliminar', async () => {
          await api('DELETE', `transacciones/${t.id}`);
          avisar('Transacción eliminada.');
          refrescar();
        }) } }, icono('borrar'))) : el('span'));
}

function parametrosFiltros() {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(estado.filtros)) if (v !== '' && v !== null) p.set(k, String(v));
  return p;
}

async function vistaTransacciones() {
  const f = estado.filtros;
  const cambiar = (k, v) => {
    f[k] = v;
    f.pagina = 1;
    // Una categoría de gastos con "Solo ingresos" (o al revés) dejaría la lista vacía sin motivo visible.
    if (k === 'tipo' && v && f.categoria && f.categoria !== 'ninguna' &&
        estado.categorias.find((c) => String(c.id) === f.categoria)?.tipo !== v) f.categoria = '';
  };
  let espera = 0;
  // Si la vista se repinta entera antes de que salte la espera del buscador, la búsqueda pendiente no se aplica.
  estado.limpiar.push(() => clearTimeout(espera));
  const zonaLista = el('section', { class: 'tarjeta seccion' });
  // "Quitar filtros" solo se ve si hay algún filtro (lo actualiza pintarLista, también al escribir en el buscador).
  const quitarFiltros = el('div', { style: { marginTop: '12px' } }, el('button', { type: 'button', class: 'btn btn-pequeno btn-fantasma', on: { click: () => {
    Object.assign(f, { ...FILTROS_VACIOS, orden: f.orden }); refrescar(); } } }, icono('filtro'), 'Quitar filtros'));
  const exportar = el('a', { class: 'btn', download: '', on: { click: () => avisar('Descargando el CSV con las transacciones filtradas.') } }, icono('descargar'), 'Exportar CSV');

  /** Pide la lista y repinta SOLO la lista (los filtros y el buscador no se tocan, así no se pierde lo que se escribe). */
  async function pintarLista(inicial = false) {
    const turno = (pintarLista.turno = (pintarLista.turno || 0) + 1);
    let datos;
    let paginas;
    try {
      datos = await api('GET', `transacciones?${parametrosFiltros()}`);
      paginas = Math.max(1, Math.ceil(datos.total / datos.por_pagina));
      if (datos.pagina > paginas) { // p. ej., tras borrar la última de la última página
        f.pagina = paginas;
        datos = await api('GET', `transacciones?${parametrosFiltros()}`);
      }
    } catch (err) {
      // El error de una búsqueda vieja, o de cuando ya se ha salido de Transacciones, no se avisa.
      if (!inicial && (turno !== pintarLista.turno || !document.contains(exportar))) return; // la 1.ª carga la gestiona pintarVista
      throw err;
    }
    if (turno !== pintarLista.turno) return; // llegó una respuesta más nueva
    const paramsCsv = parametrosFiltros();
    paramsCsv.delete('pagina');
    paramsCsv.delete('orden');
    exportar.href = `/api/exportar.csv?${paramsCsv}`;
    const hayFiltros = ['q', 'tipo', 'categoria', 'desde', 'hasta', 'min', 'max'].some((k) => f[k] !== '');
    quitarFiltros.hidden = !hayFiltros;
    const irA = (n) => { f.pagina = n; pintarLista().then(() => window.scrollTo(0, 0)).catch((err) => avisar(err.message, true)); };
    // replaceChildren convierte un null en el texto "null": la paginación solo se añade si hay más de una página.
    zonaLista.replaceChildren(...[
      el('div', { class: 'totales', role: 'status' },
        el('span', {}, el('strong', { text: datos.total.toLocaleString('es-ES') }), datos.total === 1 ? ' transacción' : ' transacciones'),
        el('span', {}, 'Ingresos: ', el('strong', { class: 'positivo', text: fmt.euros(datos.ingresos_cent) })),
        el('span', {}, 'Gastos: ', el('strong', { class: 'negativo', text: fmt.euros(datos.gastos_cent) })),
        el('span', {}, 'Balance: ', el('strong', { text: fmt.euros(datos.ingresos_cent - datos.gastos_cent) }))),
      datos.transacciones.length ? el('ul', { class: 'lista' }, datos.transacciones.map((t) => filaTransaccion(t)))
        : vacio(hayFiltros ? 'Ninguna transacción coincide con los filtros.' : 'Aún no has apuntado ninguna transacción.'),
      paginas > 1 ? el('div', { class: 'paginacion' },
        el('button', { type: 'button', class: 'btn btn-pequeno', disabled: datos.pagina <= 1, on: { click: () => irA(datos.pagina - 1) } }, icono('izquierda'), 'Anterior'),
        el('span', { text: `Página ${datos.pagina} de ${paginas}` }),
        el('button', { type: 'button', class: 'btn btn-pequeno', disabled: datos.pagina >= paginas, on: { click: () => irA(datos.pagina + 1) } }, 'Siguiente', icono('derecha'))) : null,
    ].filter(Boolean));
  }

  const buscador = el('input', { class: 'entrada', type: 'search', placeholder: 'Buscar por descripción o categoría', value: f.q, 'aria-label': 'Buscar', maxlength: 100,
    on: { input: (e) => {
      clearTimeout(espera);
      espera = setTimeout(() => { cambiar('q', e.target.value.trim()); pintarLista().catch((err) => avisar(err.message, true)); }, 300);
    } } });
  const opcionesCat = [el('option', { value: '', text: 'Todas' }), el('option', { value: 'ninguna', text: 'Sin categoría', selected: f.categoria === 'ninguna' }),
    ...estado.categorias.filter((c) => !f.tipo || c.tipo === f.tipo).map((c) => el('option', { value: String(c.id), text: `${c.nombre} (${c.tipo})`, selected: String(c.id) === f.categoria }))];
  const sel = (etiqueta, clave, opciones) => el('select', { class: 'entrada', 'aria-label': etiqueta, on: { change: (e) => { cambiar(clave, e.target.value); refrescar(); } } }, opciones);
  const entradaFecha = (etiqueta, clave) => campo(etiqueta, el('input', { class: 'entrada', type: 'date', value: f[clave], on: { change: (e) => { cambiar(clave, e.target.value); refrescar(); } } }));
  const entradaImporte = (etiqueta, clave) => campo(etiqueta, el('input', { class: 'entrada', inputmode: 'decimal', placeholder: '0,00', value: f[clave],
    on: { change: (e) => {
      const v = e.target.value.trim();
      if (v && (!IMPORTE.test(v) || /^0+([.,]0+)?$/.test(v))) { avisar('Escribe un importe mayor que 0, por ejemplo 25 o 12,50.', true); e.target.value = f[clave]; return; }
      cambiar(clave, v); refrescar();
    } } }));

  const filtros = el('section', { class: 'tarjeta', 'aria-label': 'Filtros' },
    el('div', { class: 'filtros' },
      el('div', { class: 'buscador' }, icono('buscar'), buscador),
      sel('Tipo', 'tipo', [el('option', { value: '', text: 'Todos los tipos' }), el('option', { value: 'ingreso', text: 'Solo ingresos', selected: f.tipo === 'ingreso' }), el('option', { value: 'gasto', text: 'Solo gastos', selected: f.tipo === 'gasto' })]),
      sel('Categoría', 'categoria', opcionesCat),
      sel('Orden', 'orden', [['fecha_desc', 'Más recientes'], ['fecha_asc', 'Más antiguas'], ['importe_desc', 'Importe mayor'], ['importe_asc', 'Importe menor']]
        .map(([v, t]) => el('option', { value: v, text: t, selected: f.orden === v })))),
    el('div', { class: 'filtros-mas' }, entradaFecha('Desde', 'desde'), entradaFecha('Hasta', 'hasta'), entradaImporte('Importe mínimo (€)', 'min'), entradaImporte('Importe máximo (€)', 'max')),
    quitarFiltros);

  await pintarLista(true);
  return el('div', {}, cabecera('Transacciones', 'Historial completo, con buscador y filtros.', exportar, botonNueva()), filtros, zonaLista);
}

/** Ventana para crear (sin `t`) o editar (con `t`) una transacción. */
function formTransaccion(t = null) {
  let tipo = t?.tipo ?? 'gasto';
  const error = el('p', { class: 'error-form', role: 'alert' });
  const importe = el('input', { class: 'entrada', name: 'importe', inputmode: 'decimal', placeholder: '0,00', required: true, autocomplete: 'off', value: t ? fmt.campo(t.importe_cent) : '' });
  const fecha = el('input', { class: 'entrada', name: 'fecha', type: 'date', required: true, value: t?.fecha ?? hoy() });
  const categoria = el('select', { class: 'entrada', name: 'categoria_id' });
  const descripcion = el('input', { class: 'entrada', name: 'descripcion', maxlength: 140, placeholder: 'Por ejemplo, compra semanal', value: t?.descripcion ?? '' });
  const pintarCategorias = () => {
    const elegida = categoria.value || String(t?.categoria_id ?? '');
    categoria.replaceChildren(el('option', { value: '', text: 'Sin categoría' }),
      ...estado.categorias.filter((c) => c.tipo === tipo).map((c) => el('option', { value: String(c.id), text: c.nombre, selected: String(c.id) === elegida })));
  };
  const bIngreso = el('button', { type: 'button', class: 'es-ingreso', text: 'Ingreso' });
  const bGasto = el('button', { type: 'button', class: 'es-gasto', text: 'Gasto' });
  const pintarTipo = () => {
    bIngreso.setAttribute('aria-pressed', String(tipo === 'ingreso'));
    bGasto.setAttribute('aria-pressed', String(tipo === 'gasto'));
    pintarCategorias();
  };
  bIngreso.addEventListener('click', () => { if (tipo !== 'ingreso') { tipo = 'ingreso'; categoria.value = ''; pintarTipo(); } });
  bGasto.addEventListener('click', () => { if (tipo !== 'gasto') { tipo = 'gasto'; categoria.value = ''; pintarTipo(); } });
  pintarTipo();

  const guardar = el('button', { type: 'submit', class: 'btn btn-primario', text: t ? 'Guardar cambios' : 'Añadir' });
  const form = el('form', { novalidate: true },
    el('div', { class: 'segmentado', role: 'group', 'aria-label': 'Tipo' }, bIngreso, bGasto),
    el('div', { class: 'fila-campos' }, campo('Importe (€)', importe), campo('Fecha', fecha)),
    campo('Categoría', categoria),
    campo('Descripción (opcional)', descripcion),
    error,
    el('div', { class: 'modal-botones' }, el('button', { type: 'button', class: 'btn btn-fantasma', text: 'Cancelar', on: { click: cerrarModal } }), guardar));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    importe.removeAttribute('aria-invalid');
    if (!IMPORTE.test(importe.value.trim()) || /^0+([.,]0+)?$/.test(importe.value.trim())) {
      error.textContent = 'Escribe un importe mayor que 0, por ejemplo 12,50.';
      importe.setAttribute('aria-invalid', 'true');
      importe.focus();
      return;
    }
    if (!fecha.value) { error.textContent = 'Elige una fecha.'; fecha.focus(); return; }
    guardar.disabled = true;
    const ventana = modalAbierto; // la ventana de este formulario
    const generacion = estado.generacion;
    try {
      const datos = { tipo, importe: importe.value.trim(), fecha: fecha.value, categoria_id: categoria.value ? Number(categoria.value) : null, descripcion: descripcion.value };
      if (t) await api('PUT', `transacciones/${t.id}`, datos); else await api('POST', 'transacciones', datos);
      if (generacion !== estado.generacion) return; // se salió mientras se guardaba
      cerrarModalSi(ventana);
      avisar(t ? 'Transacción actualizada.' : 'Transacción añadida.');
      refrescar();
    } catch (err) {
      error.textContent = err.message;
    } finally {
      guardar.disabled = false;
    }
  });
  abrirModal(t ? 'Editar transacción' : 'Nueva transacción', form, importe);
}

// ---------- Presupuestos ----------

function filaPresupuesto(p) {
  // El estado sale de los importes exactos (en céntimos): el porcentaje está redondeado y solo es para enseñarlo
  // (con 99,50 € de 100 € diría 100 % y "Agotado" aunque quedan 0,50 €).
  const agotado = p.gastado_cent >= p.limite_cent;
  const cerca = p.gastado_cent * 100 >= p.limite_cent * 80;
  const estadoBarra = agotado ? 'nivel-pasado' : cerca ? 'nivel-alerta' : 'nivel-ok';
  const textoEstado = agotado ? (p.gastado_cent > p.limite_cent ? 'Superado' : 'Agotado') : cerca ? 'Cerca del límite' : 'En orden';
  // Lo que se enseña no puede decir 100 % mientras queda dinero.
  const pct = agotado ? p.porcentaje : Math.min(99, p.porcentaje);
  return el('div', { class: 'presu' },
    el('div', { class: 'presu-cab' },
      el('span', { class: 'nombre' }, el('span', { class: 'punto-color', style: { background: p.color } }), el('span', { text: p.categoria })),
      el('span', { class: `etiqueta ${estadoBarra}`, text: textoEstado })),
    el('div', { class: `barra ${estadoBarra}`, role: 'progressbar', 'aria-label': `Presupuesto de ${p.categoria}`,
      'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.min(100, pct)), 'aria-valuetext': `${pct} % gastado` },
    el('i', { style: { width: `${Math.min(100, pct)}%` } })),
    el('div', { class: 'presu-pie' },
      el('span', { text: `${fmt.euros(p.gastado_cent)} de ${fmt.euros(p.limite_cent)} (${pct.toLocaleString('es-ES')} %)` }),
      el('span', { class: p.restante_cent < 0 ? 'negativo' : '', text: p.restante_cent < 0 ? `Te has pasado ${fmt.euros(-p.restante_cent)}` : `Quedan ${fmt.euros(p.restante_cent)}` })));
}

async function vistaPresupuestos() {
  const mes = estado.mesPresupuestos;
  const { presupuestos } = await api('GET', `presupuestos?mes=${mes}`);
  const gastos = estado.categorias.filter((c) => c.tipo === 'gasto');
  const error = el('p', { class: 'error-form', role: 'alert' });
  const categoria = el('select', { class: 'entrada', name: 'categoria_id', required: true },
    gastos.map((c) => el('option', { value: String(c.id), text: c.nombre })));
  const limite = el('input', { class: 'entrada', name: 'limite', inputmode: 'decimal', placeholder: '0,00', required: true, autocomplete: 'off' });
  const guardar = el('button', { type: 'submit', class: 'btn btn-primario' }, icono('ok'), 'Guardar');
  const form = el('form', { class: 'form-linea', novalidate: true },
    campo('Categoría de gasto', categoria), campo('Límite mensual (€)', limite), guardar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!IMPORTE.test(limite.value.trim()) || /^0+([.,]0+)?$/.test(limite.value.trim())) {
      error.textContent = 'Escribe un límite mayor que 0, por ejemplo 300.';
      limite.focus();
      return;
    }
    guardar.disabled = true;
    try {
      await api('PUT', 'presupuestos', { mes, categoria_id: Number(categoria.value), limite: limite.value.trim() });
      avisar('Presupuesto guardado.');
      refrescar();
    } catch (err) { error.textContent = err.message; } finally { guardar.disabled = false; }
  });

  const total = presupuestos.reduce((s, p) => s + p.limite_cent, 0);
  const gastado = presupuestos.reduce((s, p) => s + p.gastado_cent, 0);
  const copiar = el('button', { type: 'button', class: 'btn', on: { click: async () => {
    try {
      const r = await api('POST', 'presupuestos/copiar', { mes });
      avisar(r.copiados ? `${r.copiados === 1 ? 'Copiado 1 presupuesto' : `Copiados ${r.copiados} presupuestos`} de ${fmt.nombreMes(sumarMeses(mes, -1)).toLowerCase()}.` : 'No había presupuestos nuevos que copiar del mes anterior.');
      refrescar();
    } catch (err) { avisar(err.message, true); }
  } } }, icono('copiar'), 'Copiar del mes anterior');

  const lista = presupuestos.map((p) => {
    const fila = filaPresupuesto(p);
    fila.querySelector('.presu-cab').append(el('span', { class: 'mov-botones' },
      el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': `Cambiar el límite de ${p.categoria}`, title: 'Cambiar el límite', on: { click: () => {
        categoria.value = String(p.categoria_id); limite.value = fmt.campo(p.limite_cent); limite.focus(); limite.select();
      } } }, icono('editar')),
      el('button', { type: 'button', class: 'btn btn-icono peligro', 'aria-label': `Eliminar el presupuesto de ${p.categoria}`, title: 'Eliminar', on: { click: () =>
        confirmar(`¿Eliminar el presupuesto de ${p.categoria}?`, 'Tus transacciones no se borran; solo el límite de este mes.', 'Eliminar', async () => {
          await api('DELETE', `presupuestos/${p.id}`); avisar('Presupuesto eliminado.'); refrescar();
        }) } }, icono('borrar'))));
    return fila;
  });

  return el('div', {},
    cabecera('Presupuestos', 'Pon un límite a cada categoría de gasto y mira cuánto te queda.',
      selectorMes(mes, (m) => { estado.mesPresupuestos = m; refrescar(); }), copiar),
    el('section', { class: 'tarjeta' }, el('div', { class: 'tarjeta-cab' }, el('h2', { text: 'Añadir o cambiar un presupuesto' })),
      gastos.length ? [form, error] : vacio('Primero crea alguna categoría de gasto.', 'etiqueta')),
    el('section', { class: 'tarjeta seccion' },
      el('div', { class: 'tarjeta-cab' }, el('h2', { text: `Presupuestos de ${fmt.nombreMes(mes).toLowerCase()}` }),
        presupuestos.length ? el('span', { class: 'nota', text: `${fmt.euros(gastado)} gastado de ${fmt.euros(total)}` }) : null),
      presupuestos.length ? lista : vacio('No hay presupuestos para este mes. Añade uno arriba o cópialos del mes anterior.', 'presupuesto')));
}

// ---------- Objetivos ----------

async function vistaObjetivos() {
  const { objetivos } = await api('GET', 'objetivos');
  const tarjetas = objetivos.map((o) => {
    const radio = 30;
    const vuelta = 2 * Math.PI * radio;
    const NS = 'http://www.w3.org/2000/svg';
    const anillo = document.createElementNS(NS, 'svg');
    anillo.setAttribute('viewBox', '0 0 74 74');
    anillo.setAttribute('aria-hidden', 'true');
    const fondo = document.createElementNS(NS, 'circle');
    const arco = document.createElementNS(NS, 'circle');
    for (const [c, color] of [[fondo, 'var(--borde)'], [arco, o.color]]) {
      c.setAttribute('cx', '37'); c.setAttribute('cy', '37'); c.setAttribute('r', String(radio));
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', color); c.setAttribute('stroke-width', '8'); c.setAttribute('stroke-linecap', 'round');
    }
    const completado = o.ahorrado_cent >= o.meta_cent;
    const pct = completado ? o.porcentaje : Math.min(99, o.porcentaje); // no dice 100 % mientras falta algo
    arco.setAttribute('stroke-dasharray', `${(vuelta * pct) / 100} ${vuelta}`);
    anillo.append(fondo, arco);
    let plazo = null;
    if (o.fecha_limite && !completado) {
      const dias = Math.ceil((Date.parse(`${o.fecha_limite}T00:00:00Z`) - Date.parse(`${hoy()}T00:00:00Z`)) / 86_400_000);
      const meses = Math.max(1, Math.ceil(dias / 30.44));
      plazo = dias < 0 ? `El plazo terminó el ${fmt.fecha(o.fecha_limite)}` : `Hasta el ${fmt.fecha(o.fecha_limite)}: unos ${fmt.euros(Math.ceil(o.falta_cent / meses))} al mes`;
    }
    return el('article', { class: 'tarjeta objetivo' },
      el('div', { class: 'objetivo-cab' },
        el('div', { class: 'anillo', role: 'progressbar', 'aria-label': `Progreso de ${o.nombre}`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
          anillo, el('span', { text: `${pct} %` })),
        el('div', { style: { minWidth: '0' } }, el('h3', { text: o.nombre }), el('div', { class: 'meta', text: `Meta: ${fmt.euros(o.meta_cent)}` }),
          completado ? el('div', { class: 'completado', text: '¡Objetivo conseguido!' }) : plazo ? el('div', { class: 'meta', text: plazo }) : null)),
      el('div', { class: 'objetivo-cifras' },
        el('div', {}, el('span', { text: 'Ahorrado' }), el('strong', { text: fmt.euros(o.ahorrado_cent) })),
        el('div', {}, el('span', { text: 'Falta' }), el('strong', { text: fmt.euros(o.falta_cent) }))),
      el('div', { class: 'objetivo-botones' },
        el('button', { type: 'button', class: 'btn btn-primario btn-pequeno', on: { click: () => formAportar(o, false) } }, icono('mas'), 'Aportar'),
        el('button', { type: 'button', class: 'btn btn-pequeno', disabled: o.ahorrado_cent === 0, on: { click: () => formAportar(o, true) } }, 'Retirar'),
        el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': `Editar el objetivo ${o.nombre}`, title: 'Editar', on: { click: () => formObjetivo(o) } }, icono('editar')),
        el('button', { type: 'button', class: 'btn btn-icono peligro', 'aria-label': `Eliminar el objetivo ${o.nombre}`, title: 'Eliminar', on: { click: () =>
          confirmar(`¿Eliminar el objetivo «${o.nombre}»?`, 'Se borrará el objetivo y lo que llevas apuntado en él. No se puede deshacer.', 'Eliminar', async () => {
            await api('DELETE', `objetivos/${o.id}`); avisar('Objetivo eliminado.'); refrescar();
          }) } }, icono('borrar'))));
  });
  return el('div', {},
    cabecera('Objetivos de ahorro', 'Ponte metas y apunta lo que vas ahorrando para cada una.',
      el('button', { type: 'button', class: 'btn btn-primario', on: { click: () => formObjetivo() } }, icono('mas'), 'Nuevo objetivo')),
    objetivos.length ? el('div', { class: 'rejilla objetivos' }, tarjetas)
      : el('section', { class: 'tarjeta' }, vacio('Aún no tienes objetivos. Crea uno, por ejemplo «Fondo de emergencia».', 'objetivo')));
}

function formObjetivo(o = null) {
  const error = el('p', { class: 'error-form', role: 'alert' });
  const nombre = el('input', { class: 'entrada', name: 'nombre', required: true, maxlength: 60, value: o?.nombre ?? '', placeholder: 'Por ejemplo, viaje de verano' });
  const meta = el('input', { class: 'entrada', name: 'meta', inputmode: 'decimal', required: true, placeholder: '0,00', value: o ? fmt.campo(o.meta_cent) : '' });
  const ahorrado = el('input', { class: 'entrada', name: 'ahorrado', inputmode: 'decimal', placeholder: '0,00', value: o ? fmt.campo(o.ahorrado_cent) : '' });
  const fecha = el('input', { class: 'entrada', name: 'fecha_limite', type: 'date', value: o?.fecha_limite ?? '' });
  const color = el('input', { class: 'entrada', name: 'color', type: 'color', value: o?.color ?? '#6366f1' });
  const guardar = el('button', { type: 'submit', class: 'btn btn-primario', text: o ? 'Guardar cambios' : 'Crear objetivo' });
  const form = el('form', { novalidate: true },
    campo('Nombre', nombre),
    el('div', { class: 'fila-campos' }, campo('Meta (€)', meta), campo('Ya ahorrado (€)', ahorrado)),
    el('div', { class: 'fila-campos' }, campo('Fecha límite (opcional)', fecha), campo('Color', color)),
    error,
    el('div', { class: 'modal-botones' }, el('button', { type: 'button', class: 'btn btn-fantasma', text: 'Cancelar', on: { click: cerrarModal } }), guardar));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!nombre.value.trim()) { error.textContent = 'Escribe un nombre.'; nombre.focus(); return; }
    if (!IMPORTE.test(meta.value.trim()) || /^0+([.,]0+)?$/.test(meta.value.trim())) { error.textContent = 'Escribe una meta mayor que 0.'; meta.focus(); return; }
    if (ahorrado.value.trim() && !IMPORTE.test(ahorrado.value.trim())) { error.textContent = 'Lo ahorrado tiene que ser un importe (o 0).'; ahorrado.focus(); return; }
    guardar.disabled = true;
    const ventana = modalAbierto; // la ventana de este formulario
    const generacion = estado.generacion;
    try {
      const datos = { nombre: nombre.value, meta: meta.value.trim(), ahorrado: ahorrado.value.trim() || '0', fecha_limite: fecha.value || null, color: color.value };
      if (o) await api('PUT', `objetivos/${o.id}`, datos); else await api('POST', 'objetivos', datos);
      if (generacion !== estado.generacion) return; // se salió mientras se guardaba
      cerrarModalSi(ventana);
      avisar(o ? 'Objetivo actualizado.' : 'Objetivo creado.');
      refrescar();
    } catch (err) { error.textContent = err.message; } finally { guardar.disabled = false; }
  });
  abrirModal(o ? 'Editar objetivo' : 'Nuevo objetivo', form, nombre);
}

function formAportar(o, retirar) {
  const error = el('p', { class: 'error-form', role: 'alert' });
  const importe = el('input', { class: 'entrada', name: 'importe', inputmode: 'decimal', required: true, placeholder: '0,00', autocomplete: 'off' });
  const guardar = el('button', { type: 'submit', class: 'btn btn-primario', text: retirar ? 'Retirar' : 'Aportar' });
  const form = el('form', { novalidate: true },
    el('p', { class: 'ayuda', text: `Llevas ${fmt.euros(o.ahorrado_cent)} de ${fmt.euros(o.meta_cent)}.` }),
    campo(retirar ? 'Importe que retiras (€)' : 'Importe que aportas (€)', importe), error,
    el('div', { class: 'modal-botones' }, el('button', { type: 'button', class: 'btn btn-fantasma', text: 'Cancelar', on: { click: cerrarModal } }), guardar));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!IMPORTE.test(importe.value.trim()) || /^0+([.,]0+)?$/.test(importe.value.trim())) { error.textContent = 'Escribe un importe mayor que 0.'; importe.focus(); return; }
    guardar.disabled = true;
    const ventana = modalAbierto; // la ventana de este formulario
    const generacion = estado.generacion;
    try {
      const r = await api('POST', `objetivos/${o.id}/aportar`, { importe: importe.value.trim(), retirar });
      if (generacion !== estado.generacion) return; // se salió mientras se guardaba
      cerrarModalSi(ventana);
      const llega = !retirar && o.ahorrado_cent < o.meta_cent && r.objetivo.ahorrado_cent >= r.objetivo.meta_cent;
      avisar(llega ? `¡Has llegado a tu meta «${o.nombre}»!` : retirar ? 'Retirada apuntada.' : 'Aportación apuntada.');
      refrescar();
    } catch (err) { error.textContent = err.message; } finally { guardar.disabled = false; }
  });
  abrirModal(`${retirar ? 'Retirar de' : 'Aportar a'} «${o.nombre}»`, form, importe);
}

// ---------- Categorías ----------

async function vistaCategorias() {
  await cargarCategorias();
  const columna = (tipo, titulo) => {
    const lista = estado.categorias.filter((c) => c.tipo === tipo);
    return el('section', { class: 'tarjeta' },
      el('div', { class: 'tarjeta-cab' }, el('h2', { text: titulo }),
        el('button', { type: 'button', class: 'btn btn-pequeno', on: { click: () => formCategoria(null, tipo) } }, icono('mas'), 'Añadir')),
      lista.length ? el('div', { class: 'categorias-lista' }, lista.map((c) => el('div', { class: 'cat' },
        el('span', { class: 'cat-color', style: { background: c.color } }), el('span', { class: 'nombre', text: c.nombre }),
        el('button', { type: 'button', class: 'btn btn-icono', 'aria-label': `Editar la categoría ${c.nombre}`, title: 'Editar', on: { click: () => formCategoria(c, tipo) } }, icono('editar')),
        el('button', { type: 'button', class: 'btn btn-icono peligro', 'aria-label': `Eliminar la categoría ${c.nombre}`, title: 'Eliminar', on: { click: () =>
          confirmar(`¿Eliminar la categoría «${c.nombre}»?`, 'Sus transacciones no se borran: pasan a «Sin categoría». Sus presupuestos sí se borran.', 'Eliminar', async () => {
            const r = await api('DELETE', `categorias/${c.id}`);
            const n = r.transacciones_sin_categoria;
            avisar(n ? `Categoría eliminada. ${n === 1 ? '1 transacción queda' : `${n} transacciones quedan`} sin categoría.` : 'Categoría eliminada.');
            refrescar();
          }) } }, icono('borrar'))))) : vacio('No hay categorías.', 'etiqueta'));
  };
  return el('div', {},
    cabecera('Categorías', 'Organiza tus ingresos y gastos a tu manera.'),
    el('div', { class: 'rejilla dos-iguales' }, columna('ingreso', 'Categorías de ingresos'), columna('gasto', 'Categorías de gastos')));
}

function formCategoria(c, tipo) {
  const error = el('p', { class: 'error-form', role: 'alert' });
  const nombre = el('input', { class: 'entrada', name: 'nombre', required: true, maxlength: 40, value: c?.nombre ?? '' });
  const color = el('input', { class: 'entrada', name: 'color', type: 'color', value: c?.color ?? (tipo === 'ingreso' ? '#16a34a' : '#f97316') });
  const guardar = el('button', { type: 'submit', class: 'btn btn-primario', text: c ? 'Guardar cambios' : 'Crear categoría' });
  const form = el('form', { novalidate: true }, campo('Nombre', nombre), campo('Color', color), error,
    el('div', { class: 'modal-botones' }, el('button', { type: 'button', class: 'btn btn-fantasma', text: 'Cancelar', on: { click: cerrarModal } }), guardar));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    if (!nombre.value.trim()) { error.textContent = 'Escribe un nombre.'; nombre.focus(); return; }
    guardar.disabled = true;
    const ventana = modalAbierto; // la ventana de este formulario
    const generacion = estado.generacion;
    try {
      const datos = { nombre: nombre.value, color: color.value, tipo };
      if (c) await api('PUT', `categorias/${c.id}`, datos); else await api('POST', 'categorias', datos);
      await cargarCategorias();
      if (generacion !== estado.generacion) return; // se salió mientras se guardaba
      cerrarModalSi(ventana);
      avisar(c ? 'Categoría actualizada.' : 'Categoría creada.');
      refrescar();
    } catch (err) { error.textContent = err.message; } finally { guardar.disabled = false; }
  });
  abrirModal(c ? 'Editar categoría' : `Nueva categoría de ${tipo === 'ingreso' ? 'ingresos' : 'gastos'}`, form, nombre);
}

// ---------- Ventanas (modales) ----------

let modalAbierto = null;

/** Abre una ventana. Se cierra con Cancelar, con Esc, tocando fuera o al cambiar de sección. */
function abrirModal(titulo, contenido, foco) {
  cerrarModal();
  const idTitulo = `titulo-modal-${Date.now()}`;
  const anterior = document.activeElement;
  const modal = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': idTitulo },
    el('h2', { id: idTitulo, text: titulo }), contenido);
  const fondo = el('div', { class: 'fondo-modal' }, modal);
  fondo.addEventListener('pointerdown', (e) => { if (e.target === fondo) cerrarModal(); });
  const teclas = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cerrarModal(); return; }
    if (e.key === 'Tab') {
      // El foco se queda dentro de la ventana.
      const enfocables = [...modal.querySelectorAll('button, input, select, textarea, a[href]')].filter((x) => !x.disabled);
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); } else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  };
  document.addEventListener('keydown', teclas);
  document.body.append(fondo);
  document.body.style.overflow = 'hidden';
  modalAbierto = { fondo, teclas, anterior };
  (foco ?? modal.querySelector('button, input'))?.focus();
}

/** Cierra la ventana `cual` solo si sigue siendo la abierta (no otra que se abrió mientras se guardaba). */
function cerrarModalSi(cual) {
  if (cual && modalAbierto === cual) cerrarModal();
}

function cerrarModal() {
  if (!modalAbierto) return;
  const { fondo, teclas, anterior } = modalAbierto;
  modalAbierto = null;
  document.removeEventListener('keydown', teclas);
  fondo.remove();
  document.body.style.overflow = '';
  if (anterior && document.contains(anterior)) anterior.focus();
}

/** Pide confirmación (en una ventana propia, no la del navegador) antes de borrar. */
function confirmar(titulo, texto, boton, accion) {
  const error = el('p', { class: 'error-form', role: 'alert' });
  const aceptar = el('button', { type: 'button', class: 'btn btn-peligro', text: boton });
  aceptar.addEventListener('click', async () => {
    aceptar.disabled = true;
    const ventana = modalAbierto;
    try { await accion(); cerrarModalSi(ventana); } catch (err) { error.textContent = err.message; aceptar.disabled = false; }
  });
  const cancelar = el('button', { type: 'button', class: 'btn btn-fantasma', text: 'Cancelar', on: { click: cerrarModal } });
  abrirModal(titulo, el('div', {}, el('p', { class: 'ayuda', style: { fontSize: '15px' }, text: texto }), error, el('div', { class: 'modal-botones' }, cancelar, aceptar)), cancelar);
}

// ---------- Arranque ----------

// "Saltar al contenido" lleva el foco al contenido sin cambiar la dirección (si no, se tomaría por otra sección).
document.querySelector('.saltar')?.addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('principal')?.focus();
});

window.addEventListener('hashchange', () => {
  cerrarModal();
  if (estado.usuario) { pintarVista(); window.scrollTo(0, 0); }
});

(async function iniciar() {
  try {
    const r = await api('GET', 'sesion');
    if (!r.usuario) { pintarAcceso('entrar'); return; }
    estado.usuario = r.usuario;
    await arrancarApp();
  } catch (err) {
    if (err.estado === 401) pintarAcceso('entrar');
    else {
      raiz.replaceChildren(el('div', { class: 'cargando' }, el('div', {}, el('p', { text: err.message }),
        el('button', { type: 'button', class: 'btn', text: 'Reintentar', on: { click: () => location.reload() } }))));
      raiz.removeAttribute('aria-busy');
    }
  }
})();
