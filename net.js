// Wi-Fi link with graceful offline detection.
// The server keeps the lobby; the host runs the game; others send controls.
export function createNet({ onLobby, onMessage, onClose }) {
  const net = {
    id: null,
    lobby: null,
    connected: false,
    send() {},
    get isHost() { return !!net.id && net.lobby?.host === net.id; }
  };

  let closed = false;
  try {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      setTimeout(() => onClose && onClose('offline'), 10);
      return net;
    }
    const ws = new WebSocket(`${proto}://${location.host}`);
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
