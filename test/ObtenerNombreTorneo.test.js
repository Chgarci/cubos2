import { describe, test, expect, vi, beforeEach } from 'vitest';

vi.mock('../js/i18n.js', () => ({
  ErrorI18n: class ErrorI18n extends Error {}
}));

import { obtenerNombreTorneo } from '../js/api.js';

describe('obtenerNombreTorneo (async con API estática y caché)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    const store = {};
    global.localStorage = {
      getItem: vi.fn(key => store[key] || null),
      setItem: vi.fn((key, val) => { store[key] = val; })
    };
  });

  test('devuelve cadena vacía si el ID es inválido o vacío', async () => {
    expect(await obtenerNombreTorneo('')).toBe('');
    expect(await obtenerNombreTorneo(null)).toBe('');
    expect(await obtenerNombreTorneo(undefined)).toBe('');
    expect(await obtenerNombreTorneo(12345)).toBe('');
  });

  test('obtiene el nombre oficial desde la API de competiciones', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'VillanuevadelaCanadaOpen2017',
        name: 'Villanueva de la Cañada Open 2017',
        date: { from: '2017-05-20' }
      })
    });

    const nombre = await obtenerNombreTorneo('VillanuevadelaCanadaOpen2017');

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(nombre).toBe('Villanueva de la Cañada Open 2017');
  });

  test('usa la caché en memoria y no repite llamadas a fetch para el mismo torneo', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'SolvinginSale2026',
        name: 'Solving in Sale 2026',
        date: { from: '2026-03-14' }
      })
    });

    const primero = await obtenerNombreTorneo('SolvinginSale2026');
    const segundo = await obtenerNombreTorneo('SolvinginSale2026');

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(primero).toBe('Solving in Sale 2026');
    expect(segundo).toBe('Solving in Sale 2026');
  });

  test('lee desde localStorage si ya estaba guardado de una sesión anterior', async () => {
    global.localStorage.getItem.mockReturnValue(
      JSON.stringify({ fecha: '2027-08-13', nombre: 'MCA Heartland Championship 2027' })
    );
    global.fetch = vi.fn();

    const nombre = await obtenerNombreTorneo('HeartlandChampionship2027');

    expect(fetch).not.toHaveBeenCalled();
    expect(nombre).toBe('MCA Heartland Championship 2027');
  });

  test('usa el formateador de respaldo si la API falla o no encuentra el torneo', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404
    });

    const nombre = await obtenerNombreTorneo('NxNMuroCubea2023');

    expect(nombre).toBe('NxN Muro Cubea 2023');
  });
});
