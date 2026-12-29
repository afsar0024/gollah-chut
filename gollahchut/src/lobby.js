// Team lobby (Wi-Fi multiplayer + offline quick-start solo/local 2P)
import { TEAMS, GORLA_DRESSES } from './config.js';
import { MOOD_ORDER, MOODS } from './moods.js';

let k = 0; // which player on this device is choosing (1 = arrow keys)
let offlineGorDress = [0, 1];
let offlineGorIdx = 0;
let offlineTeamSize = 5;
let offlineMode = '1p';

function nextDressIdx(cur, other) {
  let d = (cur + 1) % GORLA_DRESSES.length;
  if (d === other) d = (d + 1) % GORLA_DRESSES.length;
  return d;
}

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));

export function renderLobby(card, net, show, { moodId = 'dusk', onMood, onLocalMode, onOpenSettings } = {}) {
  const L = net.lobby;
  const hostName = escapeHtml(L.names[L.host] || 'Host');
  const mine = c => c?.startsWith(net.id + ':');
  const label = c => {
    const devId = c.split(':')[0];
    const crown = devId === L.host ? '👑 ' : '';
    return crown + escapeHtml(L.names[devId] || 'Player') + (c.endsWith(':1') ? ' (2)' : '');
  };
  const typingEl = document.activeElement?.id === 'nm' ? document.activeElement : null;
  const typingVal = typingEl ? typingEl.value : null;

  const team = (t, tm) => {
    const dress = GORLA_DRESSES[(L.gorDress?.[t] ?? t) % GORLA_DRESSES.length];
    return `<div class="seat-col ${t ? 'blue' : 'red'}">
      <div class="seat-col-head"><b>${tm.label}</b><span class="dress-badge"><i class="dress-dot" style="background:${dress.body};border-color:${dress.sash}"></i>${dress.name}</span></div>` +
      tm.players.slice(0, L.n).map((bot, i) => {
        const key = `${t}-${i}`, c = L.seats[key], g = L.gor[t] === i;
        return `<div class="seat">
          <button type="button" class="chip ${mine(c) ? 'mine' : ''}" data-seat="${key}" ${c && !mine(c) ? 'disabled' : ''}>
            ${c ? label(c) : bot + ' · AI'}</button>
          <button type="button" class="chip ${g ? 'gorla' : ''}" data-gorla="${key}" aria-label="Make Gorla (changes dress)" title="Select Gorla & change dress">${g ? `<i class="dress-dot" style="background:${dress.body}"></i>★ Gorla` : '☆'}</button></div>`;
      }).join('') + '</div>';
  };

  const moodChips = MOOD_ORDER.map(id =>
    `<button type="button" class="chip ${id === moodId ? 'active-pill' : ''}" data-mood="${id}">${MOODS[id].name}</button>`
  ).join('');

  show(`
    <h1>গোল্লাছুট Gollachut 3D</h1>
    <p class="sub">${net.isHost
      ? `<b>👑 You are the Main Host.</b> Only you can start the match. Players can pick any seat & tap ☆ to select Gorla.`
      : `Main Host: <b>👑 ${hostName}</b>. Pick your seat & tap ☆ to choose the Gorla (changes dress). Only the Main Host can start.`}</p>
    <div class="row">
      <label>Your name <input id="nm" maxlength="12"></label>
      <label>Team size <select id="sz" ${net.isHost ? '' : 'disabled'}><option>5</option><option>6</option></select></label>
      <label><input type="checkbox" id="k2" ${k ? 'checked' : ''}> 2nd player on keyboard</label>
    </div>
    <div class="row" aria-label="Lighting mood">${moodChips}</div>
    <div class="seats">${TEAMS.map((tm, t) => team(t, tm)).join('')}</div>
    <p class="sub">${Object.keys(L.names).length} device(s) connected · Server: <b>${escapeHtml((net.url || '').replace(/^wss?:\/\//, ''))}</b></p>
    <div class="btn-row">
      ${net.isHost ? '<button id="go" type="button" class="primary">👑 Start match</button>' : `<span class="sub" style="margin:6px">Waiting for <b>👑 ${hostName}</b> to start...</span>`}
      <button id="btn-lobby-local" type="button" class="secondary">Solo / Local 2P</button>
      <button id="btn-lobby-settings" type="button" class="secondary">⚙ Look & Controls</button>
    </div>
  `);

  const $ = id => card.querySelector('#' + id);
  $('nm').value = typingVal ?? (L.names[net.id] || 'Player');
  if (typingVal !== null) {
    $('nm').focus();
    const len = $('nm').value.length;
    try { $('nm').setSelectionRange(len, len); } catch (_) {}
  }
  $('nm').onchange = e => net.send({ type: 'name', name: e.target.value });
  $('sz').value = L.n;
  $('sz').onchange = e => net.send({ type: 'size', n: +e.target.value });
  $('k2').onchange = e => (k = e.target.checked ? 1 : 0);
  card.querySelectorAll('[data-seat]').forEach(b => (b.onclick = () => net.send({ type: 'seat', seat: b.dataset.seat, k })));
  card.querySelectorAll('[data-gorla]').forEach(b => (b.onclick = () => net.send({ type: 'gorla', seat: b.dataset.gorla })));
  card.querySelectorAll('[data-mood]').forEach(b => (b.onclick = () => { if (onMood) onMood(b.dataset.mood); }));
  if ($('btn-lobby-local') && onLocalMode) $('btn-lobby-local').onclick = onLocalMode;
  if ($('btn-lobby-settings') && onOpenSettings) $('btn-lobby-settings').onclick = onOpenSettings;
}

export function renderOfflineMenu(card, show, { moodId = 'dusk', onMood, onStart, onOpenSettings, onDressChange, offlineReason = '' }) {
  const moodChips = MOOD_ORDER.map(id =>
    `<button type="button" class="chip ${id === moodId ? 'active-pill' : ''}" data-mood="${id}">${MOODS[id].name}</button>`
  ).join('');

  const d0 = GORLA_DRESSES[offlineGorDress[0]];
  const d1 = GORLA_DRESSES[offlineGorDress[1]];

  show(`
    <h1>গোল্লাছুট Gollachut 3D</h1>
    <p class="sub">${offlineReason ? escapeHtml(offlineReason) + ' ' : ''}Selecting a Gorla automatically changes their dress so anyone can spot them on the field.</p>
    <div class="row">
      <label>Mode
        <select id="off-mode">
          <option value="1p">1P vs Computer (Padma)</option>
          <option value="2p">2P Local Keyboard (Padma vs Meghna)</option>
          <option value="ai">Watch AI Match</option>
        </select>
      </label>
      <label>Team size
        <select id="off-sz">
          <option value="5">5 v 5</option>
          <option value="6">6 v 6</option>
        </select>
      </label>
      <label>Gorla #
        <select id="off-gor">
          <option value="0">#1 (Captain)</option>
          <option value="1">#2</option>
          <option value="2">#3</option>
          <option value="3">#4</option>
          <option value="4">#5</option>
          ${offlineTeamSize === 6 ? '<option value="5">#6</option>' : ''}
        </select>
      </label>
    </div>
    <div class="row gorla-dress-row">
      <span class="dress-badge red"><i class="dress-dot" style="background:${d0.body};border-color:${d0.sash}"></i>Padma Gorla: <b>${d0.name}</b></span>
      <span class="dress-badge blue"><i class="dress-dot" style="background:${d1.body};border-color:${d1.sash}"></i>Meghna Gorla: <b>${d1.name}</b></span>
      <button id="btn-swap-dress" type="button" class="chip">🎨 Change Dress</button>
    </div>
    <div class="row" aria-label="Lighting mood">${moodChips}</div>
    <p class="sub">P1: <b class="kbd">WASD</b> + <b class="kbd">Space</b> · P2: <b class="kbd">Arrows</b> + <b class="kbd">Enter</b></p>
    <div class="btn-row">
      <button id="go" type="button" class="primary">Play Now</button>
      <button id="btn-off-settings" type="button" class="secondary">⚙ Look & Controls</button>
    </div>
  `);

  const $ = id => card.querySelector('#' + id);
  $('off-mode').value = offlineMode;
  $('off-sz').value = String(offlineTeamSize);
  $('off-gor').value = String(Math.min(offlineGorIdx, offlineTeamSize - 1));

  const rerender = () => renderOfflineMenu(card, show, { moodId, onMood, onStart, onOpenSettings, onDressChange, offlineReason });

  $('off-mode').onchange = e => { offlineMode = e.target.value; };
  $('off-sz').onchange = e => {
    offlineTeamSize = +e.target.value;
    offlineGorIdx = Math.min(offlineGorIdx, offlineTeamSize - 1);
    rerender();
  };
  // Automatically change BOTH teams' Gorla dress whenever Gorla selection changes!
  $('off-gor').onchange = e => {
    offlineGorIdx = +e.target.value;
    offlineGorDress[0] = nextDressIdx(offlineGorDress[0], offlineGorDress[1]);
    offlineGorDress[1] = nextDressIdx(offlineGorDress[1], offlineGorDress[0]);
    if (onDressChange) onDressChange(GORLA_DRESSES[offlineGorDress[0]]);
    rerender();
  };
  $('btn-swap-dress').onclick = () => {
    offlineGorDress[0] = nextDressIdx(offlineGorDress[0], offlineGorDress[1]);
    offlineGorDress[1] = nextDressIdx(offlineGorDress[1], offlineGorDress[0]);
    if (onDressChange) onDressChange(GORLA_DRESSES[offlineGorDress[0]]);
    rerender();
  };
  card.querySelectorAll('[data-mood]').forEach(b => (b.onclick = () => { if (onMood) onMood(b.dataset.mood); }));
  if ($('btn-off-settings') && onOpenSettings) $('btn-off-settings').onclick = onOpenSettings;
  $('go').onclick = () => onStart({
    mode: offlineMode,
    n: offlineTeamSize,
    gorIdx: Math.min(offlineGorIdx, offlineTeamSize - 1),
    gorDress: [...offlineGorDress]
  });
}
