const configuredApiUrl = import.meta.env.VITE_API_URL;
if (!configuredApiUrl) {
  throw new Error('Set VITE_API_URL before starting or building the frontend.');
}
const api = new URL(configuredApiUrl);
if (!['http:', 'https:'].includes(api.protocol)) {
  throw new Error('VITE_API_URL must be an HTTP or HTTPS URL.');
}
export const apiUrl = api.href.replace(/\/$/, '');
const socket = new URL(apiUrl);
socket.protocol = api.protocol === 'https:' ? 'wss:' : 'ws:';
export const webSocketUrl = socket.href;
