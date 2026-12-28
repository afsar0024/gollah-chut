// Wi-Fi link. The server keeps the lobby; the host runs the game; others send controls.
export function createNet({ onLobby, onMessage, onClose }) {
  const net = { id: null, lobby: null, send() {}, get isHost() { return !!net.id && net.lobby?.host === net.id; } };
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  net.send = msg => ws.readyState === 1 && ws.send(JSON.stringify(msg));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'you') net.id = m.id;
    else if (m.type === 'lobby') { net.lobby = m.lobby; onLobby(m.lobby); }
    else onMessage(m);
  };
  ws.onclose = onClose;
  return net;
}
