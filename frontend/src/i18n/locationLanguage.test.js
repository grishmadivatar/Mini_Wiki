import { describe, it, expect, vi } from 'vitest';
import {
  LOCALE_MESSAGES,
  SUPPORTED_LANGUAGE_CODES,
  translate,
} from './index';
import {
  detectLocationLanguage,
  inferIndianStateFromCoordinates,
  resolveLanguageFromState,
  reverseGeocodeState,
} from './locationLanguage';

function collectLeafKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, nextKey));
    } else {
      keys.push(nextKey);
    }
  }
  return keys;
}

describe('Indian state-to-language mapping & locales', () => {
  it('maps required Indian states to their regional languages', () => {
    expect(resolveLanguageFromState('Karnataka')).toBe('kn');
    expect(resolveLanguageFromState('Maharashtra')).toBe('mr');
    expect(resolveLanguageFromState('Tamil Nadu')).toBe('ta');
    expect(resolveLanguageFromState('Kerala')).toBe('ml');
    expect(resolveLanguageFromState('Andhra Pradesh')).toBe('te');
    expect(resolveLanguageFromState('Telangana')).toBe('te');
  });

  it('maps supported other Indian states and falls back to English otherwise', () => {
    expect(resolveLanguageFromState('Delhi')).toBe('hi');
    expect(resolveLanguageFromState('Uttar Pradesh')).toBe('hi');
    expect(resolveLanguageFromState('West Bengal')).toBe('en');
    expect(resolveLanguageFromState('Gujarat')).toBe('en');
    expect(resolveLanguageFromState('California')).toBe('en');
    expect(resolveLanguageFromState('')).toBe('en');
    expect(resolveLanguageFromState(null)).toBe('en');
  });

  it('infers Indian state from coordinates when reverse-geocode is unavailable', async () => {
    expect(inferIndianStateFromCoordinates(12.9716, 77.5946)).toBe('Karnataka');
    expect(inferIndianStateFromCoordinates(19.076, 72.8777)).toBe('Maharashtra');
    expect(inferIndianStateFromCoordinates(13.0827, 80.2707)).toBe('Tamil Nadu');
    expect(inferIndianStateFromCoordinates(9.9312, 76.2673)).toBe('Kerala');
    expect(inferIndianStateFromCoordinates(17.385, 78.4867)).toBe('Telangana');
    expect(inferIndianStateFromCoordinates(16.5062, 80.648)).toBe('Andhra Pradesh');

    const failingFetch = vi.fn().mockRejectedValue(new Error('offline'));
    const state = await reverseGeocodeState(12.9716, 77.5946, failingFetch);
    expect(state).toBe('Karnataka');
  });

  it('handles geolocation approval, denial, and unavailability cleanly', async () => {
    const okGeo = {
      getCurrentPosition: (success) =>
        success({ coords: { latitude: 13.0827, longitude: 80.2707 } }),
    };
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ address: { state: 'Tamil Nadu' } }),
    });

    const detected = await detectLocationLanguage({ geolocation: okGeo, fetchFn: okFetch });
    expect(detected).toEqual({ language: 'ta', state: 'Tamil Nadu', status: 'detected' });

    const deniedGeo = {
      getCurrentPosition: (_, err) => err({ code: 1 }),
    };
    const denied = await detectLocationLanguage({ geolocation: deniedGeo, fetchFn: okFetch });
    expect(denied).toEqual({ language: 'en', state: null, status: 'denied' });

    const unavailable = await detectLocationLanguage({ geolocation: null, fetchFn: okFetch });
    expect(unavailable).toEqual({ language: 'en', state: null, status: 'unavailable' });
  });

  it('includes all English translation keys across every supported locale and supports interpolation', () => {
    const enKeys = collectLeafKeys(LOCALE_MESSAGES.en);
    expect(enKeys.length).toBeGreaterThan(50);

    for (const code of SUPPORTED_LANGUAGE_CODES) {
      const localeKeys = collectLeafKeys(LOCALE_MESSAGES[code]);
      for (const key of enKeys) {
        expect(localeKeys).toContain(key);
        const value = translate(code, key, { count: 2, name: 'Test', query: 'x', mode: 'keyword', language: code, state: 'Karnataka', role: 'Admin', status: 'Active', version: 1, page: 1, total: 3, articles: 2, docs: 4, date: '2026-01-01', title: 'Doc', added: 1, updated: 1, deleted: 0 });
        expect(typeof value).toBe('string');
        expect(value.length).toBeGreaterThan(0);
      }
    }

    expect(translate('unknown', 'nav.dashboard')).toBe('Dashboard');
  });
});
