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

export function createNet({ onLobby, onMessage, onClose, onStatus }) {
  const net = {
    id: null,
    lobby: null,
    connected: false,
    url: resolveWsUrl(),
    send() {},
    get isHost() { return !!net.id && net.lobby?.host === net.id; }
  };

  let ws = null;
  let retries = 0;
  let manuallyStopped = false;
  let everConnected = false;

  function connect() {
    if (manuallyStopped) return;
    try {
      ws = new WebSocket(net.url);
      let handledClose = false;

      net.send = msg => {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
      };

      ws.onopen = () => {
        net.connected = true;
        everConnected = true;
        retries = 0;
        if (onStatus) onStatus('connected');
      };

      ws.onmessage = e => {
        try {
          const m = JSON.parse(e.data);
          if (m.type === 'you') net.id = m.id;
          else if (m.type === 'lobby') { net.lobby = m.lobby; onLobby(m.lobby); }
          else onMessage(m);
        } catch (_) {}
      };

      const handleDrop = reason => {
        if (handledClose || manuallyStopped) return;
        handledClose = true;
        net.connected = false;
        // If we were connected before, auto-reconnect seamlessly (great for phones waking up!)
        if (everConnected && retries < 6) {
          retries++;
          if (onStatus) onStatus('reconnecting');
          setTimeout(connect, Math.min(4000, 600 * retries));
          return;
        }
        if (retries < 2) {
          retries++;
          setTimeout(connect, 900);
          return;
        }
        if (onClose) onClose(reason);
      };

      ws.onerror = () => handleDrop('error');
      ws.onclose = () => handleDrop('closed');
    } catch (_) {
      if (onClose) onClose('offline');
    }
  }

  net.close = () => {
    manuallyStopped = true;
    try { ws && ws.close(); } catch (_) {}
  };

  connect();
  return net;
}
