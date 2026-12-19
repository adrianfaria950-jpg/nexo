// Pruebas de las funciones puras de Nexo (app/dinero.mjs): importes, fechas, meses y CSV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aCentimos, aCentimosOCero, textoPlano, centimosATexto, esFecha, esMes, sumarMeses, ultimosMeses, celdaCsv, transaccionesACsv, porcentaje,
} from '../app/dinero.mjs';

test('aCentimos acepta importes con coma o punto y los pasa a céntimos exactos', () => {
  assert.equal(aCentimos('12,5'), 1250);
  assert.equal(aCentimos('12.50'), 1250);
  assert.equal(aCentimos('0,01'), 1);
  assert.equal(aCentimos(' 1500 € '), 150000);
  assert.equal(aCentimos(19.99), 1999);
  assert.equal(aCentimos('0,10'), 10);
});

test('aCentimos rechaza importes no válidos, cero, negativos, con 3 decimales o demasiado grandes', () => {
  for (const malo of ['', '0', '0,00', '-5', '1,234', '1.000,00', 'abc', '1e3', '9999999999', null, undefined, {}, NaN, Infinity, 0.1 + 0.2]) {
    assert.equal(aCentimos(malo), null, `debía rechazar ${String(malo)}`);
  }
});

test('centimosATexto escribe con coma decimal y signo', () => {
  assert.equal(centimosATexto(123450), '1234,50');
  assert.equal(centimosATexto(-5), '-0,05');
  assert.equal(centimosATexto(0), '0,00');
});

test('esFecha solo acepta fechas reales AAAA-MM-DD', () => {
  assert.equal(esFecha('2026-02-28'), true);
  assert.equal(esFecha('2024-02-29'), true);
  assert.equal(esFecha('2026-02-29'), false);
  assert.equal(esFecha('2026-13-01'), false);
  assert.equal(esFecha('26-1-1'), false);
  assert.equal(esFecha('2026-01-01T00:00'), false);
  assert.equal(esFecha(20260101), false);
});

test('esMes, sumarMeses y ultimosMeses manejan los cambios de año', () => {
  assert.equal(esMes('2026-12'), true);
  assert.equal(esMes('2026-00'), false);
  assert.equal(esMes('2026-1'), false);
  assert.equal(sumarMeses('2026-12', 1), '2027-01');
  assert.equal(sumarMeses('2026-01', -1), '2025-12');
  assert.equal(sumarMeses('2026-03', -14), '2025-01');
  assert.deepEqual(ultimosMeses('2026-02', 3), ['2025-12', '2026-01', '2026-02']);
});

test('celdaCsv desactiva fórmulas y pone comillas cuando hace falta', () => {
  assert.equal(celdaCsv('=HIPERVINCULO("x")'), `"'=HIPERVINCULO(""x"")"`);
  assert.equal(celdaCsv('+34'), "'+34");
  assert.equal(celdaCsv('-resta'), "'-resta");
  assert.equal(celdaCsv('@suma'), "'@suma");
  assert.equal(celdaCsv('pan; leche'), '"pan; leche"');
  assert.equal(celdaCsv('normal'), 'normal');
});

test('transaccionesACsv: BOM, cabecera, punto y coma y gastos en negativo', () => {
  const csv = transaccionesACsv([
    { fecha: '2026-12-01', tipo: 'ingreso', categoria: 'Nómina', descripcion: 'Sueldo', importe_cent: 210000 },
    { fecha: '2026-12-02', tipo: 'gasto', categoria: null, descripcion: 'Café; bollo', importe_cent: 350 },
  ]);
  assert.ok(csv.startsWith('\uFEFFFecha;Tipo;Categoría;Descripción;Importe (EUR)\r\n'));
  const lineas = csv.slice(1).trim().split('\r\n');
  assert.equal(lineas[1], '2026-12-01;Ingreso;Nómina;Sueldo;2100,00');
  assert.equal(lineas[2], '2026-12-02;Gasto;Sin categoría;"Café; bollo";-3,50');
});

test('porcentaje no divide entre cero', () => {
  assert.equal(porcentaje(50, 0), 0);
  assert.equal(porcentaje(1, 3), 33);
  assert.equal(porcentaje(150, 100), 150);
});

test('límites de años, de importe y del filtro de fórmulas', () => {
  assert.equal(esFecha('2201-01-01'), false);
  assert.equal(esFecha('1899-12-31'), false);
  assert.equal(esFecha('2200-12-31'), true);
  assert.equal(esMes('2201-01'), false);
  assert.equal(esMes('1899-12'), false);
  assert.equal(aCentimos('999999999,99'), 99_999_999_999);
  assert.equal(aCentimos('1000000000'), null);
  assert.equal(celdaCsv('\t=cmd'), "'\t=cmd");
  assert.equal(celdaCsv('\r=cmd'), `"'\r=cmd"`);
});

test('aCentimosOCero acepta el cero escrito de cualquier forma y rechaza lo no válido', () => {
  for (const cero of [null, undefined, '', '0', '0,00', '0.0', ' 0 ', 0]) assert.equal(aCentimosOCero(cero), 0, String(cero));
  assert.equal(aCentimosOCero('12,5'), 1250);
  assert.equal(aCentimosOCero('-1'), null);
  assert.equal(aCentimosOCero('abc'), null);
});

test('textoPlano quita tildes y mayúsculas, también Ñ y vocales con tilde', () => {
  assert.equal(textoPlano('ÓPTICA Ñandú'), 'optica nandu');
  assert.equal(textoPlano('Alimentación'), 'alimentacion');
  assert.equal(textoPlano(null), '');
});
