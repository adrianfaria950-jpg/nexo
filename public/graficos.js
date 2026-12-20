// Gráficos de Nexo en SVG, hechos a mano (sin librerías de terceros).
// - evolucion(): barras de ingresos y gastos por mes y una línea con el saldo. Al pasar el ratón, tocar con el dedo
//   o moverse con el teclado (Tab) sale un globo con las cifras del mes. La leyenda enciende y apaga cada serie.
// - donut(): reparto de los gastos por categoría. Al pasar o tocar un trozo se ve su importe y su porcentaje.

const NS = 'http://www.w3.org/2000/svg';

/** Milisegundos que el globo sigue abierto después de soltar el dedo (en el móvil). */
export const CIERRE_TACTIL_MS = 1500;

/** Crea un elemento SVG con atributos. */
function svg(nombre, atributos = {}, hijos = []) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  for (const h of hijos) e.append(h);
  return e;
}

/** Elemento HTML sencillo. */
function h(nombre, clase, texto) {
  const e = document.createElement(nombre);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** Valor "redondo" por encima de `v` para el eje (1, 2, 2,5 o 5 por potencia de 10). */
function techo(v) {
  if (v <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/**
 * Gráfico de evolución mensual.
 * @param {HTMLElement} caja contenedor (se vacía)
 * @param {Array<{mes:string, ingresos_cent:number, gastos_cent:number, saldo_cent:number}>} meses
 * @param {{euros:(c:number)=>string, euroCorto:(c:number)=>string, nombreMes:(m:string, corto?:boolean)=>string}} fmt
 * @returns {() => void} función para quitar los oyentes (al cambiar de vista)
 */
export function evolucion(caja, meses, fmt) {
  const visibles = { ingresos: true, gastos: true, saldo: true };
  const colores = {
    ingresos: getComputedStyle(document.documentElement).getPropertyValue('--ingreso').trim() || '#047857',
    gastos: getComputedStyle(document.documentElement).getPropertyValue('--gasto').trim() || '#be123c',
    saldo: getComputedStyle(document.documentElement).getPropertyValue('--primario').trim() || '#4f46e5',
  };
  const nombres = { ingresos: 'Ingresos', gastos: 'Gastos', saldo: 'Saldo' };

  caja.replaceChildren();
  const leyenda = h('div', 'leyenda');
  for (const serie of /** @type {const} */ (['ingresos', 'gastos', 'saldo'])) {
    const b = h('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'true');
    const punto = h('span', 'punto-color');
    punto.style.background = colores[serie];
    b.append(punto, nombres[serie]);
    b.addEventListener('click', () => {
      // Siempre queda al menos una serie encendida.
      if (visibles[serie] && Object.values(visibles).filter(Boolean).length === 1) return;
      visibles[serie] = !visibles[serie];
      b.setAttribute('aria-pressed', String(visibles[serie]));
      dibujar();
    });
    leyenda.append(b);
  }
  const zona = h('div', 'grafico');
  const globo = h('div', 'globo');
  globo.setAttribute('aria-hidden', 'true');
  const resumenLector = h('p', 'oculto-lector');
  caja.append(leyenda, zona);

  let ancho = 0;
  let pendiente = 0;
  let cerrarLuego = 0;
  let abiertoConDedo = false;
  /** @type {SVGRectElement | null} */
  let activa = null;
  // Cierra el globo (y quita la columna marcada). En el móvil no hay "pointerleave" del ratón: se cierra al hacer
  // scroll, al tocar fuera del gráfico y poco después de soltar el dedo (auditoría del supervisor, fallo 4).
  const ocultar = () => {
    clearTimeout(cerrarLuego);
    globo.classList.remove('visible');
    activa?.setAttribute('x', '-9999');
  };
  // Solo si se abrió con el dedo: con el teclado (Tab), el navegador desplaza la página para enseñar la zona enfocada
  // y el globo tiene que seguir abierto.
  const alDesplazar = () => { if (abiertoConDedo && globo.classList.contains('visible')) ocultar(); };
  const alTocarFuera = (e) => { if (!zona.contains(/** @type {Node} */ (e.target))) alDesplazar(); };
  window.addEventListener('scroll', alDesplazar, { passive: true, capture: true });
  document.addEventListener('pointerdown', alTocarFuera, { passive: true });
  const observador = new ResizeObserver((entradas) => {
    const nuevo = Math.round(entradas[0].contentRect.width);
    if (nuevo === ancho || nuevo === 0) return;
    ancho = nuevo;
    cancelAnimationFrame(pendiente);
    pendiente = requestAnimationFrame(dibujar);
  });
  observador.observe(zona);

  function dibujar() {
    if (!ancho) return;
    const alto = ancho < 500 ? 240 : 300;
    const m = { arriba: 16, derecha: 12, abajo: 30, izquierda: ancho < 500 ? 46 : 58 };
    const an = ancho - m.izquierda - m.derecha;
    const al = alto - m.arriba - m.abajo;
    const valores = [];
    for (const d of meses) {
      if (visibles.ingresos) valores.push(d.ingresos_cent);
      if (visibles.gastos) valores.push(d.gastos_cent);
      if (visibles.saldo) valores.push(d.saldo_cent);
    }
    const maximo = techo(Math.max(0, ...valores));
    const minimo = Math.min(0, ...valores) < 0 ? -techo(-Math.min(0, ...valores)) : 0;
    const y = (v) => m.arriba + al - ((v - minimo) / (maximo - minimo)) * al;
    const paso = an / meses.length;
    const anchoBarra = Math.max(3, Math.min(22, paso / 3.2));

    // role="group" (y no "img"): dentro hay zonas que se pueden pulsar, y un "img" no puede tener controles dentro
    // (axe: nested-interactive, auditoría del supervisor, fallo 8).
    const raiz = svg('svg', { viewBox: `0 0 ${ancho} ${alto}`, role: 'group', 'aria-label': 'Evolución mensual de ingresos, gastos y saldo' });
    const ejes = svg('g', { class: 'eje' });
    for (let i = 0; i <= 4; i++) {
      const v = minimo + ((maximo - minimo) * i) / 4;
      ejes.append(svg('line', { class: 'rejilla-linea', x1: m.izquierda, x2: ancho - m.derecha, y1: y(v), y2: y(v) }));
      const t = svg('text', { x: m.izquierda - 8, y: y(v) + 4, 'text-anchor': 'end' });
      t.textContent = fmt.euroCorto(v);
      ejes.append(t);
    }
    const cadaCuanto = Math.ceil(meses.length / Math.max(1, Math.floor(an / 46)));
    meses.forEach((d, i) => {
      if (i % cadaCuanto !== 0 && i !== meses.length - 1) return;
      const t = svg('text', { x: m.izquierda + paso * i + paso / 2, y: alto - 8, 'text-anchor': 'middle' });
      t.textContent = fmt.nombreMes(d.mes, true);
      ejes.append(t);
    });
    raiz.append(ejes);

    ocultar(); // al redibujar (girar la pantalla, cambiar la leyenda) el globo viejo se cierra
    activa = svg('rect', { class: 'columna-activa', y: m.arriba, height: al, width: paso, x: -9999 });
    raiz.append(activa);

    const barras = svg('g');
    meses.forEach((d, i) => {
      const centro = m.izquierda + paso * i + paso / 2;
      const series = [visibles.ingresos && ['ingresos', d.ingresos_cent], visibles.gastos && ['gastos', d.gastos_cent]].filter(Boolean);
      series.forEach(([serie, v], j) => {
        const x = centro + (j - series.length / 2) * (anchoBarra + 3) + 1.5;
        const alto0 = Math.abs(y(v) - y(0));
        barras.append(svg('rect', { x, y: Math.min(y(v), y(0)), width: anchoBarra, height: Math.max(alto0, v ? 1 : 0), rx: Math.min(6, anchoBarra / 2), fill: colores[serie] }));
      });
    });
    raiz.append(barras);

    if (visibles.saldo) {
      const puntos = meses.map((d, i) => [m.izquierda + paso * i + paso / 2, y(d.saldo_cent)]);
      const camino = puntos.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
      raiz.append(svg('path', { d: camino, fill: 'none', stroke: colores.saldo, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      for (const [px, py] of puntos) raiz.append(svg('circle', { class: 'punto', cx: px, cy: py, r: meses.length > 12 ? 2.5 : 4, stroke: colores.saldo }));
    }

    // Zonas que reciben el ratón, el dedo y el teclado (una por mes).
    const zonas = svg('g');
    meses.forEach((d, i) => {
      const x = m.izquierda + paso * i;
      const r = svg('rect', { class: 'zona', x, y: m.arriba, width: paso, height: al, tabindex: 0, role: 'button',
        'aria-label': `${fmt.nombreMes(d.mes)}: ingresos ${fmt.euros(d.ingresos_cent)}, gastos ${fmt.euros(d.gastos_cent)}, saldo ${fmt.euros(d.saldo_cent)}` });
      const mostrar = () => {
        clearTimeout(cerrarLuego);
        activa?.setAttribute('x', String(x));
        globo.replaceChildren(h('strong', '', fmt.nombreMes(d.mes)));
        for (const [serie, v] of [['ingresos', d.ingresos_cent], ['gastos', d.gastos_cent], ['saldo', d.saldo_cent]]) {
          if (!visibles[serie]) continue;
          const fila = h('div');
          const nombre = h('span');
          const punto = h('span', 'punto-color');
          punto.style.background = colores[serie];
          punto.style.marginRight = '6px';
          nombre.append(punto, nombres[serie]);
          fila.append(nombre, h('b', '', fmt.euros(v)));
          globo.append(fila);
        }
        const izquierda = Math.min(Math.max(x + paso / 2, 90), ancho - 90);
        globo.style.left = `${izquierda}px`;
        globo.style.top = `${m.arriba + 8}px`;
        globo.classList.add('visible');
      };
      r.addEventListener('pointerenter', (e) => { abiertoConDedo = e.pointerType !== 'mouse'; mostrar(); });
      r.addEventListener('pointerdown', (e) => { abiertoConDedo = e.pointerType !== 'mouse'; mostrar(); });
      r.addEventListener('focus', () => { if (!globo.classList.contains('visible')) abiertoConDedo = false; mostrar(); });
      r.addEventListener('blur', ocultar);
      r.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') ocultar(); });
      // Con el dedo (o un lápiz), el globo se queda un momento al soltar y luego se cierra solo.
      const soltar = (e) => {
        if (e.pointerType === 'mouse') return;
        clearTimeout(cerrarLuego);
        cerrarLuego = setTimeout(ocultar, CIERRE_TACTIL_MS);
      };
      r.addEventListener('pointerup', soltar);
      r.addEventListener('pointercancel', soltar);
      zonas.append(r);
    });
    raiz.append(zonas);

    const ultimo = meses[meses.length - 1];
    resumenLector.textContent = ultimo ? `Último mes, ${fmt.nombreMes(ultimo.mes)}: ingresos ${fmt.euros(ultimo.ingresos_cent)}, gastos ${fmt.euros(ultimo.gastos_cent)}, saldo ${fmt.euros(ultimo.saldo_cent)}.` : '';
    zona.replaceChildren(raiz, globo, resumenLector);
  }

  return () => {
    observador.disconnect();
    cancelAnimationFrame(pendiente);
    clearTimeout(cerrarLuego);
    window.removeEventListener('scroll', alDesplazar, { capture: true });
    document.removeEventListener('pointerdown', alTocarFuera);
  };
}

/** Punto de una circunferencia de radio `radio` en el ángulo `a`, con 2 decimales ("x,y"). */
function punto(a, radio) {
  // "-0.00" y "0.00" son el mismo punto: se escribe siempre "0.00" para poder comparar los textos.
  const n = (v) => { const t = v.toFixed(2); return t === '-0.00' ? '0.00' : t; };
  return `${n(Math.cos(a) * radio)},${n(Math.sin(a) * radio)}`;
}

/**
 * Camino SVG de un trozo del anillo que empieza en el ángulo `inicio` y ocupa `fraccion` (0 a 1) de la vuelta, entre
 * los radios `R` (fuera) y `r` (dentro), con el centro en 0,0.
 * Un solo arco SVG no puede dar la vuelta entera: si empieza y acaba en el mismo punto, no se dibuja. Por eso, cuando
 * el trozo es (casi) la vuelta entera, o cuando su principio y su final redondeados caerían en el mismo punto, se dibuja
 * el anillo completo con dos medios arcos por fuera y dos por dentro (el hueco sale con fill-rule="evenodd").
 * Auditoría del supervisor, fallo 3: al 99,999 % el arco desaparecía y salía un círculo lleno.
 * @param {number} inicio ángulo en radianes
 * @param {number} fraccion parte de la vuelta, de 0 a 1
 * @param {number} R radio de fuera
 * @param {number} r radio de dentro
 * @returns {string}
 */
export function caminoTrozo(inicio, fraccion, R, r) {
  const fin = inicio + fraccion * Math.PI * 2;
  if (fraccion >= 0.9999 || (fraccion > 0.5 && punto(inicio, R) === punto(fin, R))) {
    const medio = inicio + Math.PI;
    return `M${punto(inicio, R)} A${R},${R} 0 1 1 ${punto(medio, R)} A${R},${R} 0 1 1 ${punto(inicio, R)} Z `
      + `M${punto(inicio, r)} A${r},${r} 0 1 0 ${punto(medio, r)} A${r},${r} 0 1 0 ${punto(inicio, r)} Z`;
  }
  const grande = fin - inicio > Math.PI ? 1 : 0;
  return `M${punto(inicio, R)} A${R},${R} 0 ${grande} 1 ${punto(fin, R)} L${punto(fin, r)} A${r},${r} 0 ${grande} 0 ${punto(inicio, r)} Z`;
}

/**
 * Gráfico de anillo con el reparto de los gastos por categoría.
 * @param {HTMLElement} caja contenedor (se vacía)
 * @param {Array<{categoria:string, color:string, total_cent:number}>} datos
 * @param {{euros:(c:number)=>string}} fmt
 */
export function donut(caja, datos, fmt) {
  caja.replaceChildren();
  const total = datos.reduce((s, d) => s + d.total_cent, 0);
  const contenedor = h('div', 'donut-caja');
  const anillo = h('div', 'donut');
  const centro = h('div', 'donut-centro');
  const etiqueta = h('span', '', 'Total gastado');
  const cifra = h('strong', '', fmt.euros(total));
  centro.append(etiqueta, cifra);

  const R = 100;
  const r = 64;
  const raiz = svg('svg', { viewBox: '0 0 220 220', role: 'group', 'aria-label': `Gastos por categoría: total ${fmt.euros(total)}` });
  const g = svg('g', { transform: 'translate(110 110)' });
  const lista = h('ul', 'lista-leyenda');
  /** @type {Array<{trozo: SVGPathElement, boton: HTMLButtonElement}>} */
  const piezas = [];

  const enfocar = (i) => {
    piezas.forEach((p, j) => {
      p.trozo.style.opacity = i === null || i === j ? '1' : '.35';
      p.boton.classList.toggle('activo', i === j);
    });
    if (i === null) { etiqueta.textContent = 'Total gastado'; cifra.textContent = fmt.euros(total); return; }
    const d = datos[i];
    etiqueta.textContent = d.categoria;
    cifra.textContent = fmt.euros(d.total_cent);
  };

  let angulo = -Math.PI / 2;
  datos.forEach((d, i) => {
    const fraccion = total ? d.total_cent / total : 0;
    const fin = angulo + fraccion * Math.PI * 2;
    const camino = caminoTrozo(angulo, fraccion, R, r);
    const porcentaje = Math.round(fraccion * 1000) / 10;
    const trozo = svg('path', { d: camino, fill: d.color, 'fill-rule': 'evenodd', tabindex: 0, role: 'button',
      'aria-label': `${d.categoria}: ${fmt.euros(d.total_cent)}, ${porcentaje.toLocaleString('es-ES')} %` });
    trozo.addEventListener('pointerenter', () => enfocar(i));
    trozo.addEventListener('pointerdown', () => enfocar(i));
    trozo.addEventListener('focus', () => enfocar(i));
    trozo.addEventListener('blur', () => enfocar(null));
    trozo.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') enfocar(null); });
    g.append(trozo);
    angulo = fin;

    const li = h('li');
    const boton = h('button');
    boton.type = 'button';
    const punto = h('span', 'punto-color');
    punto.style.background = d.color;
    const valor = h('span', 'cifra', fmt.euros(d.total_cent));
    valor.append(h('small', '', `${porcentaje.toLocaleString('es-ES')} %`));
    boton.append(punto, h('span', 'nombre', d.categoria), valor);
    boton.addEventListener('mouseenter', () => enfocar(i));
    boton.addEventListener('mouseleave', () => enfocar(null));
    boton.addEventListener('focus', () => enfocar(i));
    boton.addEventListener('blur', () => enfocar(null));
    boton.addEventListener('click', () => enfocar(i));
    li.append(boton);
    lista.append(li);
    piezas.push({ trozo, boton });
  });
  raiz.append(g);
  anillo.append(raiz, centro);
  contenedor.append(anillo, lista);
  caja.append(contenedor);
}
