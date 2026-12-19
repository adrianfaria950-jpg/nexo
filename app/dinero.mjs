// Funciones puras de Nexo (sin base de datos ni red): importes en euros, fechas, meses y CSV.
// Los importes se guardan siempre en céntimos (números enteros) para no perder céntimos con los decimales.

const IMPORTE = /^(\d{1,9})(?:[.,](\d{1,2}))?$/;
const IMPORTE_MAX_CENT = 99_999_999_999; // 999.999.999,99 €

/**
 * Convierte un importe escrito por el usuario ("12,5", "12.50", "1200" o el número 12.5) a céntimos.
 * Solo acepta importes mayores que 0, con 2 decimales como mucho y sin separador de miles.
 * @param {unknown} valor
 * @returns {number|null} los céntimos, o null si el importe no es válido
 */
export function aCentimos(valor) {
  let texto;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) return null;
    texto = String(valor);
  } else if (typeof valor === 'string') {
    texto = valor.trim().replace(/\s|€/g, '');
  } else {
    return null;
  }
  const m = IMPORTE.exec(texto);
  if (!m) return null;
  const cent = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
  if (cent <= 0 || cent > IMPORTE_MAX_CENT) return null;
  return cent;
}

/**
 * Como aCentimos, pero también acepta el cero ("0", "0,00", "" o null dan 0). Para "lo ya ahorrado" de un objetivo.
 * @param {unknown} valor
 * @returns {number|null}
 */
export function aCentimosOCero(valor) {
  if (valor === null || valor === undefined) return 0;
  if (valor === 0 || (typeof valor === 'string' && /^\s*(0+([.,]0{1,2})?)?\s*€?\s*$/.test(valor))) return 0;
  return aCentimos(valor);
}

/**
 * Texto sin tildes ni mayúsculas, para buscar ("Alimentación" y "ALIMENTACION" dan "alimentacion").
 * @param {unknown} texto
 */
export function textoPlano(texto) {
  return String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

/**
 * Céntimos a texto con coma decimal y sin símbolo, para el CSV ("-1234,50").
 * @param {number} cent
 */
export function centimosATexto(cent) {
  const signo = cent < 0 ? '-' : '';
  const abs = Math.abs(cent);
  return `${signo}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

/**
 * ¿Es una fecha real con forma AAAA-MM-DD (por ejemplo, "2026-02-30" no lo es)?
 * @param {unknown} texto
 */
export function esFecha(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  if (a < 1900 || a > 2200) return false;
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/**
 * ¿Es un mes con forma AAAA-MM?
 * @param {unknown} texto
 */
export function esMes(texto) {
  return typeof texto === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(texto) &&
    Number(texto.slice(0, 4)) >= 1900 && Number(texto.slice(0, 4)) <= 2200;
}

/**
 * Mes de una fecha local, en forma AAAA-MM.
 * @param {Date} [fecha]
 */
export function mesDe(fecha = new Date()) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Suma (o resta) meses a un mes AAAA-MM.
 * @param {string} mes
 * @param {number} n
 */
export function sumarMeses(mes, n) {
  const a = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7)) - 1 + n;
  const fecha = new Date(Date.UTC(a, m, 1));
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Lista de los últimos `n` meses que terminan en `hasta` (incluido), del más antiguo al más nuevo.
 * @param {string} hasta AAAA-MM
 * @param {number} n
 */
export function ultimosMeses(hasta, n) {
  const lista = [];
  for (let i = n - 1; i >= 0; i--) lista.push(sumarMeses(hasta, -i));
  return lista;
}

/**
 * Prepara un texto para una celda de CSV: comillas si hace falta y, si empieza por = + - @ (o tabulador o retorno),
 * un apóstrofo delante para que Excel o LibreOffice no lo ejecuten como fórmula (inyección de fórmulas en CSV).
 * @param {string} texto
 */
export function celdaCsv(texto) {
  let t = String(texto ?? '');
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  if (/[";\n\r]/.test(t)) t = `"${t.replace(/"/g, '""')}"`;
  return t;
}

/**
 * CSV de transacciones, separado por punto y coma (lo que abre bien Excel en español), con BOM para que se lean bien
 * las tildes. Los gastos salen en negativo.
 * @param {Array<{fecha:string,tipo:string,categoria:string|null,descripcion:string,importe_cent:number}>} filas
 */
export function transaccionesACsv(filas) {
  const lineas = ['Fecha;Tipo;Categoría;Descripción;Importe (EUR)'];
  for (const f of filas) {
    const signo = f.tipo === 'gasto' ? -1 : 1;
    lineas.push([
      f.fecha,
      f.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
      celdaCsv(f.categoria ?? 'Sin categoría'),
      celdaCsv(f.descripcion),
      centimosATexto(signo * f.importe_cent),
    ].join(';'));
  }
  return `\uFEFF${lineas.join('\r\n')}\r\n`;
}

/**
 * Porcentaje entero de `parte` sobre `total` (0 si el total es 0, para no dividir entre cero).
 * @param {number} parte
 * @param {number} total
 */
export function porcentaje(parte, total) {
  if (!total || total <= 0) return 0;
  return Math.round((parte / total) * 100);
}
