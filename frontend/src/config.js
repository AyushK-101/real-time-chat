// Production defaults to the page's origin; local Vite development can
// point to a separate Express server through VITE_API_URL.
const configuredApiUrl = import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:4040');
const api = new URL(configuredApiUrl);
if (!['http:', 'https:'].includes(api.protocol)) {
  throw new Error('VITE_API_URL must be an HTTP or HTTPS URL.');
}
export const apiUrl = api.href.replace(/\/$/, '');
const socket = new URL(apiUrl);
socket.protocol = api.protocol === 'https:' ? 'wss:' : 'ws:';
export const webSocketUrl = socket.href;
