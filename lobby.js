// Team lobby: every device picks a seat; empty seats are played by the computer
import { TEAMS } from './config.js';

let k = 0; // which player on this device is choosing (1 = arrow keys)

export function renderLobby(card, net, show) {
  const L = net.lobby, mine = c => c?.startsWith(net.id + ':');
  const label = c => L.names[c.split(':')[0]] + (c.endsWith(':1') ? ' (2)' : '');
  const typing = document.activeElement?.id === 'nm' ? document.activeElement.value : null;
  const team = (t, tm) => `<div class="seat-col ${t ? 'blue' : 'red'}"><b>${tm.label}</b>` +
    tm.players.slice(0, L.n).map((bot, i) => {
      const key = `${t}-${i}`, c = L.seats[key], g = L.gor[t] === i;
      return `<div class="seat">
        <button type="button" class="chip ${mine(c) ? 'mine' : ''}" data-seat="${key}" ${c && !mine(c) ? 'disabled' : ''}>
          ${c ? label(c) : bot + ' · computer'}</button>
        <button type="button" class="chip ${g ? 'gorla' : ''}" data-gorla="${key}" aria-label="Make Gorla">${g ? '★ Gorla' : '☆'}</button></div>`;
    }).join('') + '</div>';

  show(`
    <h1>গোল্লাছুট Gollachut 3D</h1>
    <p class="sub">Tap a seat to join, tap it again to leave. Tap ☆ to choose your team's Gorla. Empty seats are played by the computer.</p>
    <div class="row">
      <label>Your name <input id="nm" maxlength="12"></label>
      <label>Team size <select id="sz" ${net.isHost ? '' : 'disabled'}><option>5</option><option>6</option></select></label>
      <label><input type="checkbox" id="k2" ${k ? 'checked' : ''}> Seat a second player on this keyboard</label>
    </div>
    <div class="seats">${TEAMS.map((tm, t) => team(t, tm)).join('')}</div>
    <p class="sub">${Object.keys(L.names).length} device(s) connected</p>
    ${net.isHost ? '<button id="go" type="button" class="primary">Start match</button>' : '<p class="sub">Waiting for the host to start.</p>'}
  `);

  const $ = id => card.querySelector('#' + id);
  $('nm').value = typing ?? L.names[net.id];
  if (typing !== null) $('nm').focus();
  $('nm').onchange = e => net.send({ type: 'name', name: e.target.value });
  $('sz').value = L.n;
  $('sz').onchange = e => net.send({ type: 'size', n: +e.target.value });
  $('k2').onchange = e => (k = e.target.checked ? 1 : 0);
  card.querySelectorAll('[data-seat]').forEach(b => (b.onclick = () => net.send({ type: 'seat', seat: b.dataset.seat, k })));
  card.querySelectorAll('[data-gorla]').forEach(b => (b.onclick = () => net.send({ type: 'gorla', seat: b.dataset.gorla })));
}
