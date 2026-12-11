/**
 * Extensible Indian state-to-language mapping and browser geolocation resolver.
 * To add another Indian state or language:
 *   1. Add the locale JSON under src/i18n/locales/<code>.json and register it in src/i18n/index.js
 *   2. Add the language metadata to SUPPORTED_LANGUAGES below
 *   3. Map state names to the language code in STATE_LANGUAGE_MAP below
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
];

export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export const STATE_LANGUAGE_MAP = {
  karnataka: 'kn',
  maharashtra: 'mr',
  'tamil nadu': 'ta',
  tamilnadu: 'ta',
  kerala: 'ml',
  'andhra pradesh': 'te',
  telangana: 'te',
  // Additional regional Hindi-speaking states / union territories
  delhi: 'hi',
  'nct of delhi': 'hi',
  'new delhi': 'hi',
  'uttar pradesh': 'hi',
  'madhya pradesh': 'hi',
  rajasthan: 'hi',
  bihar: 'hi',
  haryana: 'hi',
  'himachal pradesh': 'hi',
  uttarakhand: 'hi',
  jharkhand: 'hi',
  chhattisgarh: 'hi',
};

// Offline bounding-box + reference centroid fallback for Indian states when reverse-geocoding
// is blocked or offline (covers all required states plus major non-mapped states -> English).
const INDIAN_REGION_ANCHORS = [
  { state: 'Karnataka', lat: 12.9716, lon: 77.5946, bounds: [11.55, 18.45, 74.05, 78.58] },
  { state: 'Karnataka', lat: 15.3647, lon: 75.124, bounds: [11.55, 18.45, 74.05, 78.58] },
  { state: 'Maharashtra', lat: 19.076, lon: 72.8777, bounds: [15.6, 22.05, 72.6, 80.9] },
  { state: 'Maharashtra', lat: 18.5204, lon: 73.8567, bounds: [15.6, 22.05, 72.6, 80.9] },
  { state: 'Maharashtra', lat: 21.1458, lon: 79.0882, bounds: [15.6, 22.05, 72.6, 80.9] },
  { state: 'Tamil Nadu', lat: 13.0827, lon: 80.2707, bounds: [8.05, 13.56, 76.23, 80.35] },
  { state: 'Tamil Nadu', lat: 9.9252, lon: 78.1198, bounds: [8.05, 13.56, 76.23, 80.35] },
  { state: 'Kerala', lat: 9.9312, lon: 76.2673, bounds: [8.18, 12.8, 74.85, 77.42] },
  { state: 'Kerala', lat: 8.5241, lon: 76.9366, bounds: [8.18, 12.8, 74.85, 77.42] },
  { state: 'Telangana', lat: 17.385, lon: 78.4867, bounds: [15.85, 19.92, 77.25, 81.32] },
  { state: 'Andhra Pradesh', lat: 16.5062, lon: 80.648, bounds: [12.6, 19.15, 76.75, 84.8] },
  { state: 'Andhra Pradesh', lat: 17.6868, lon: 83.2185, bounds: [12.6, 19.15, 76.75, 84.8] },
  { state: 'Delhi', lat: 28.6139, lon: 77.209, bounds: [28.4, 28.89, 76.84, 77.35] },
  { state: 'Uttar Pradesh', lat: 26.8467, lon: 80.9462, bounds: [23.87, 30.4, 77.08, 84.63] },
  { state: 'Rajasthan', lat: 26.9124, lon: 75.7873, bounds: [23.05, 30.2, 69.5, 78.28] },
  { state: 'Madhya Pradesh', lat: 23.2599, lon: 77.4126, bounds: [21.08, 26.87, 74.03, 82.82] },
  { state: 'West Bengal', lat: 22.5726, lon: 88.3639, bounds: [21.52, 27.22, 85.82, 89.88] },
  { state: 'Gujarat', lat: 23.0225, lon: 72.5714, bounds: [20.1, 24.7, 68.1, 74.48] },
];

export function resolveLanguageFromState(stateName) {
  if (!stateName || typeof stateName !== 'string') return 'en';
  const normalized = stateName.trim().toLowerCase().replace(/\s+/g, ' ');
  return STATE_LANGUAGE_MAP[normalized] || 'en';
}

export function inferIndianStateFromCoordinates(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return null;
  }
  // Rough bounding box of India
  if (lat < 6.5 || lat > 37.5 || lon < 68.0 || lon > 97.5) {
    return null;
  }

  const candidates = INDIAN_REGION_ANCHORS.filter(
    ({ bounds: [minLat, maxLat, minLon, maxLon] }) =>
      lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon
  );
  if (candidates.length === 0) return null;

  let best = candidates[0];
  let bestDist = Infinity;
  for (const candidate of candidates) {
    const dLat = lat - candidate.lat;
    const dLon = lon - candidate.lon;
    const dist = dLat * dLat + dLon * dLon;
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best.state;
}

export async function reverseGeocodeState(lat, lon, fetchFn = typeof fetch === 'function' ? fetch : null) {
  if (fetchFn) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lon)}&zoom=5&addressdetails=1`;
      const response = await fetchFn(url, {
        headers: { Accept: 'application/json', 'Accept-Language': 'en' },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (response && response.ok) {
        const data = await response.json();
        const addr = data?.address || {};
        const state = addr.state || addr.state_district || addr.region || null;
        if (state) return state;
      }
    } catch {
      // Network restricted or timed out — fall back to offline coordinate resolver
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return inferIndianStateFromCoordinates(lat, lon);
}

export function detectLocationLanguage({
  geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : null,
  fetchFn = typeof fetch === 'function' ? fetch : null,
} = {}) {
  return new Promise((resolve) => {
    if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
      resolve({ language: 'en', state: null, status: 'unavailable' });
      return;
    }

    geolocation.getCurrentPosition(
      async (position) => {
        const lat = position?.coords?.latitude;
        const lon = position?.coords?.longitude;
        const state = await reverseGeocodeState(lat, lon, fetchFn);
        const language = resolveLanguageFromState(state);
        resolve({ language, state, status: 'detected' });
      },
      (error) => {
        const status = error && error.code === 1 ? 'denied' : 'error';
        resolve({ language: 'en', state: null, status });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 86400000 }
    );
  });
}
