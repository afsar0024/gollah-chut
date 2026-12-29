// Serves the game and relays messages between the host and the other players
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { WebSocketServer } = require('ws');
const root = __dirname, PORT = process.env.PORT || 8000;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm'
};
const server = http.createServer((req, res) => {
  let rel = (req.url || '/').split('?')[0];
  if (rel === '/health') return res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
  if (rel === '/') rel = '/index.html';
  const sendFile = target => {
    const file = path.join(root, path.normalize(target));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (err, data) => {
      if (err) {
        // Fallback if client JS modules were uploaded flat to the repo root instead of src/
        if (target.startsWith('/src/')) return sendFile('/' + target.slice(5));
        return res.writeHead(404).end('Not found');
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
  };
  sendFile(rel);
});

const clients = new Map(); // id -> socket
const GORLA_DRESS_COUNT = 6;
const lobby = { host: null, n: 5, gor: [0, 0], gorDress: [0, 1], seats: {}, names: {}, playing: false };
let lastState = null; // cached latest host state so joining/reconnecting phones open right into the match
let nextId = 1;
const send = (ws, msg) => ws && ws.readyState === 1 && ws.send(JSON.stringify(msg));
const share = () => clients.forEach(ws => send(ws, { type: 'lobby', lobby }));

new WebSocketServer({ server }).on('connection', ws => {
  const id = String(nextId++);
  clients.set(id, ws);
  lobby.names[id] = 'Player ' + id;
  lobby.host = lobby.host || id;
  send(ws, { type: 'you', id });
  share();
  // If a match is already in progress, immediately send the latest state to the joining phone
  if (lobby.playing && lastState && id !== lobby.host) {
    send(ws, lastState);
  }

  ws.on('message', data => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m) return;
    const isHost = id === lobby.host;
    if (m.type === 'state') {
      if (isHost) {
        lastState = m;
        clients.forEach(c => c !== ws && send(c, m));
      }
    } else if (m.type === 'move' || m.type === 'jump' || m.type === 'away' || m.type === 'pause') {
      send(clients.get(lobby.host), { ...m, from: id });
    } else if (m.type === 'leave') {
      // Either player can cut/end an active match back to the lobby
      if (lobby.playing) {
        lobby.playing = false;
        lastState = null;
        share();
      }
    } else if (m.type === 'playing') {
      // ONLY the Main Host can start or stop the match
      if (isHost) {
        lobby.playing = !!m.on;
        if (!lobby.playing) lastState = null;
        share();
      }
    } else if (m.type === 'name') {
      lobby.names[id] = String(m.name || '').replace(/[<>&"']/g, '').trim().slice(0, 12) || 'Player ' + id;
      share();
    } else if (!lobby.playing) {
      const [t, i] = String(m.seat || '').split('-').map(Number);
      const valid = (t === 0 || t === 1) && Number.isInteger(i) && i >= 0 && i < lobby.n;
      const key = `${t}-${i}`;
      if (m.type === 'seat' && valid) {
        const me = `${id}:${m.k ? 1 : 0}`, owner = lobby.seats[key];
        if (owner === me) delete lobby.seats[key];
        else if (!owner) {
          for (const s in lobby.seats) if (lobby.seats[s] === me) delete lobby.seats[s];
          lobby.seats[key] = me;
        }
      } else if (m.type === 'gorla' && valid) {
        // Any connected player (not only the Main Host) can select a player as Gorla!
        lobby.gor[t] = i;
        // Rotate to a new dress every time a Gorla is picked, always distinct from the other team
        let nextDress = ((lobby.gorDress[t] ?? 0) + 1) % GORLA_DRESS_COUNT;
        if (nextDress === lobby.gorDress[1 - t]) nextDress = (nextDress + 1) % GORLA_DRESS_COUNT;
        lobby.gorDress[t] = nextDress;
      } else if (m.type === 'size' && isHost && (m.n === 5 || m.n === 6)) {
        lobby.n = m.n;
        for (const s in lobby.seats) if (+s.split('-')[1] >= m.n) delete lobby.seats[s];
        lobby.gor = lobby.gor.map(g => Math.min(g, m.n - 1));
      }
      share();
    }
  });

  ws.on('close', () => {
    clients.delete(id);
    delete lobby.names[id];
    for (const s in lobby.seats) if (lobby.seats[s].startsWith(id + ':')) delete lobby.seats[s];
    if (lobby.host === id) {
      lobby.host = clients.keys().next().value || null;
      lobby.playing = false;
      lastState = null;
    }
    share();
  });
});

// Keeps quiet connections open
setInterval(() => clients.forEach(ws => { if (ws.readyState === 1) ws.ping(); }), 25000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Gollachut 3D listening on http://localhost:${PORT}`);
  console.log('  Render URL: https://gollah-chut.onrender.com');
  const nets = Object.values(os.networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal);
  nets.forEach(n => console.log(`  Wi-Fi LAN: http://${n.address}:${PORT}`));
});
