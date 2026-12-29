// Multiplayer WebSocket link (auto-uses current host on Render/LAN, or gollah-chut.onrender.com from file://)
// The server keeps the lobby; the host runs the game; others send controls.
export const RENDER_SERVER = 'gollah-chut.onrender.com';

function resolveWsUrl() {
  const params = new URLSearchParams(location.search);
  const override = params.get('server');
  if (override) {
    const clean = override.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '').replace(/\/+$/, '');
    const proto = override.startsWith('http://') || override.startsWith('ws://') || /^localhost|^127\.|^192\.168\./.test(clean) ? 'ws' : 'wss';
    return `${proto}://${clean}`;
  }
  if (location.protocol === 'https:') {
    // Static hosts like Netlify don't run WebSockets — route multiplayer straight to Render!
    if (/\.netlify\.app$|\.github\.io$|\.pages\.dev$|\.vercel\.app$/i.test(location.hostname)) {
      return `wss://${RENDER_SERVER}`;
    }
    return `wss://${location.host}`;
  }
  if (location.protocol === 'http:') return `ws://${location.host}`;
  return `wss://${RENDER_SERVER}`;
}

export function createNet({ onLobby, onMessage, onClose }) {
  const net = {
    id: null,
    lobby: null,
    connected: false,
    url: resolveWsUrl(),
    send() {},
    get isHost() { return !!net.id && net.lobby?.host === net.id; }
  };

  let closed = false;
  try {
    const ws = new WebSocket(net.url);
    net.send = msg => ws.readyState === 1 && ws.send(JSON.stringify(msg));
    ws.onopen = () => { net.connected = true; };
    ws.onmessage = e => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'you') net.id = m.id;
        else if (m.type === 'lobby') { net.lobby = m.lobby; onLobby(m.lobby); }
        else onMessage(m);
      } catch (_) {}
    };
    ws.onerror = () => {
      if (!closed) {
        closed = true;
        net.connected = false;
        if (onClose) onClose('error');
      }
    };
    ws.onclose = () => {
      if (!closed) {
        closed = true;
        net.connected = false;
        if (onClose) onClose('closed');
      }
    };
  } catch (_) {
    setTimeout(() => onClose && onClose('offline'), 10);
  }
  return net;
}
