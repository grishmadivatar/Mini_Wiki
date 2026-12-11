import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LanguageProvider } from './LanguageContext.jsx';
import LanguageSelector from '../components/common/LanguageSelector.jsx';
import { ToastProvider } from '../components/common/ToastProvider.jsx';
import { useTranslation } from '../hooks/useTranslation.js';
import { translate } from '../i18n';
import {
  DETECTED_STATE_KEY,
  GEO_ATTEMPTED_KEY,
  LANGUAGE_KEY,
  LANGUAGE_SOURCE_KEY,
} from '../utils/constants';

function SamplePortalView() {
  const { language, source, detectedState, t } = useTranslation();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="source">{source}</span>
      <span data-testid="state">{detectedState || 'none'}</span>
      <h1 data-testid="heading">{t('search.title')}</h1>
      <p data-testid="kb-doc-content">Original KB document stays untouched</p>
      <LanguageSelector showDetectButton />
    </div>
  );
}

function renderWithProvider() {
  return render(
    <LanguageProvider>
      <ToastProvider>
        <SamplePortalView />
      </ToastProvider>
    </LanguageProvider>
  );
}

describe('LanguageContext & location detection', () => {
  const originalGeo = navigator.geolocation;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeo,
    });
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  it('auto-detects state via geolocation on first visit and sets regional language without modifying KB content', async () => {
    const getCurrentPosition = vi.fn((success) =>
      success({ coords: { latitude: 12.9716, longitude: 77.5946 } })
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ address: { state: 'Karnataka' } }),
    });

    const { unmount } = renderWithProvider();

    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('kn'));
    expect(screen.getByTestId('source').textContent).toBe('auto');
    expect(screen.getByTestId('state').textContent).toBe('Karnataka');
    expect(screen.getByTestId('heading').textContent).toBe(translate('kn', 'search.title'));
    expect(screen.getByTestId('heading').textContent).not.toBe('Search Knowledge Base');
    expect(screen.getByTestId('kb-doc-content').textContent).toBe('Original KB document stays untouched');
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);

    // Subsequent visit does NOT prompt for location again
    unmount();
    renderWithProvider();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('lang').textContent).toBe('kn');
  });

  it('falls back to English when location permission is denied and does not prompt repeatedly', async () => {
    const getCurrentPosition = vi.fn((_, error) => error({ code: 1 }));
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const { unmount } = renderWithProvider();

    await waitFor(() => expect(localStorage.getItem(GEO_ATTEMPTED_KEY)).toBe('true'));
    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('heading').textContent).toBe('Search Knowledge Base');
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);

    unmount();
    renderWithProvider();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('persists manual language selection across reloads and skips geolocation prompt', async () => {
    const getCurrentPosition = vi.fn((_, error) => error({ code: 1 }));
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const { unmount } = renderWithProvider();
    await waitFor(() => expect(localStorage.getItem(GEO_ATTEMPTED_KEY)).toBe('true'));

    fireEvent.change(screen.getByLabelText(/Select interface language/i), {
      target: { value: 'mr' },
    });

    expect(screen.getByTestId('lang').textContent).toBe('mr');
    expect(screen.getByTestId('source').textContent).toBe('manual');
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('mr');
    expect(localStorage.getItem(LANGUAGE_SOURCE_KEY)).toBe('manual');

    // Simulate page reload in new mount with fresh geolocation mock
    unmount();
    const freshGeo = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: freshGeo },
    });

    renderWithProvider();
    expect(screen.getByTestId('lang').textContent).toBe('mr');
    expect(screen.getByTestId('source').textContent).toBe('manual');
    expect(screen.getByTestId('heading').textContent).toBe(translate('mr', 'search.title'));
    expect(screen.getByTestId('heading').textContent).not.toBe('Search Knowledge Base');
    expect(freshGeo).not.toHaveBeenCalled();
  });

  it('allows explicit location re-detection from settings button', async () => {
    localStorage.setItem(LANGUAGE_KEY, 'en');
    localStorage.setItem(LANGUAGE_SOURCE_KEY, 'manual');
    localStorage.setItem(GEO_ATTEMPTED_KEY, 'true');

    const getCurrentPosition = vi.fn((success) =>
      success({ coords: { latitude: 17.385, longitude: 78.4867 } })
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ address: { state: 'Telangana' } }),
    });

    renderWithProvider();
    expect(screen.getByTestId('lang').textContent).toBe('en');

    fireEvent.click(screen.getByRole('button', { name: /Detect from Location/i }));
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('te'));
    expect(localStorage.getItem(DETECTED_STATE_KEY)).toBe('Telangana');
  });
});
