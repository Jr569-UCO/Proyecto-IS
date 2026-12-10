import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDay, dateKey, nextWorkingDay } from '../public/ui.ts';

test('Reservas: el día predeterminado salta el fin de semana en Madrid y los cambios de hora', () => {
  for (const [now,expected] of [
    ['2026-12-10T23:30:00+01:00','2026-12-11'],
    ['2026-12-11T23:30:00+01:00','2026-12-14'],
    ['2026-12-12T10:00:00+01:00','2026-12-14'],
    ['2026-12-13T23:30:00+01:00','2026-12-14'],
    ['2027-03-26T23:30:00+01:00','2027-03-29'],
    ['2027-10-29T23:30:00+02:00','2027-11-01'],
    ['2027-12-31T23:30:00+01:00','2028-01-03'],
  ]) assert.equal(dateKey(nextWorkingDay(Date.parse(now))),expected);
});

test('Calendario: los cinco días del gráfico no repiten fecha al terminar el horario de verano', () => {
  const now = Date.parse('2027-10-31T00:30:00+02:00');
  assert.deepEqual(Array.from({ length: 5 }, (_, i) => dateKey(calendarDay(now, i))), [
    '2027-10-31', '2027-11-01', '2027-11-02', '2027-11-03', '2027-11-04',
  ]);
});

test('Calendario: los cinco días del gráfico no omiten fecha al empezar el horario de verano', () => {
  const now = Date.parse('2027-03-27T23:30:00+01:00');
  assert.deepEqual(Array.from({ length: 5 }, (_, i) => dateKey(calendarDay(now, i))), [
    '2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30', '2027-03-31',
  ]);
});

test('Calendario: mañana es el siguiente día de Madrid en ambos cambios de hora', () => {
  assert.equal(dateKey(calendarDay(Date.parse('2027-03-27T23:30:00+01:00'), 1)), '2027-03-28');
  assert.equal(dateKey(calendarDay(Date.parse('2027-10-31T00:30:00+02:00'), 1)), '2027-11-01');
});

test('Calendario: los desplazamientos atraviesan el cambio de año y febrero bisiesto', () => {
  assert.equal(dateKey(calendarDay(Date.parse('2027-12-31T23:30:00+01:00'), 1)), '2028-01-01');
  assert.equal(dateKey(calendarDay(Date.parse('2028-03-01T00:30:00+01:00'), -1)), '2028-02-29');
  assert.equal(dateKey(calendarDay(Date.parse('2028-02-28T23:30:00+01:00'), 2)), '2028-03-01');
});
