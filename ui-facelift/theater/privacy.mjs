import { setupTheater } from './app.mjs?v=privacy-1';
import { savedCabinetPin, unlockCabinetPin } from '../library-cabinets.mjs?v=note-questions-1';

// Never change game IDs, titles or snapshots when moving a game between shelves.
export function adventureCatalog(games, privacy, locked) {
  const flags = async () => new Map((await privacy.list()).map(row => [row.id, row]));
  return {
    async list() {
      return games.listSelected(async ids => {
        const state = await flags();
        return new Set(ids.filter(id => (state.get(id)?.locked ?? false) === locked));
      });
    },
    async save(row, previous) {
      const flag = (await flags()).get(row.id);
      if (previous && (flag?.locked ?? false) !== locked) throw Error('Privacy changed. Reopen Theater.');
      if (!previous && locked && !flag) {
        // Reserve privacy first. An interrupted creation must never expose a new title.
        await privacy.save({ id: row.id, locked: true });
      } else if (!previous && flag && flag.locked !== locked) throw Error('Privacy changed. Reopen Theater.');
      return games.save(row, previous);
    },
    async move(id) {
      const flag = (await flags()).get(id);
      if ((flag?.locked ?? false) !== locked) throw Error('Privacy changed. Reopen Theater.');
      await privacy.save({ id, locked: !locked }, flag ?? null);
    }
  };
}

export function setupAdventureRooms({ games, privacy, ...options }) {
  const el = id => document.getElementById(id);
  const panel = el('theater-room'), launch = el('theater-open'), title = el('theater-title');
  if (launch.dataset.ready) return;
  const gate = el('adventure-gate'), pin = el('adventure-pin'), notice = el('adventure-status');
  const toggle = el('adventure-switch'), move = el('adventure-move');
  const template = el('adventure-stage');
  template.remove();
  // Each detached stage keeps its own unsent drafts and pending turn state.
  const rooms = new Map();
  const updates = typeof BroadcastChannel === 'function' ? new BroadcastChannel('aida-theater-privacy-v1') : null;
  if (updates) updates.onmessage = () => lock();
  let active, intent, epoch = 0, working = false;
  function controls() {
    toggle.textContent = active?.privateRoom ? 'Lock & return to public games' : 'Private Adventures';
    toggle.disabled = working || !!intent || !options.canManage() || (!active?.privateRoom && !!active?.busy);
    move.hidden = !active?.game || !!intent || working;
    move.disabled = !!active?.blocked || !options.canManage();
    move.title = active?.blocked ? 'Save changes and finish drafts or pending turns before moving.' : '';
    move.textContent = active?.privateRoom ? 'Make public' : 'Make private';
    gate.hidden = !intent;
    el('adventure-cancel').disabled = working;
    gate.querySelector('button[type=submit]').disabled = working;
    if (active) active.stage.inert = !!intent || working;
    gate.querySelector('button[type=submit]').textContent = intent === 'move' ? 'Confirm move' : 'Unlock';
  }
  function detach() {
    ++epoch;
    pin.value = '';
    intent = undefined;
    working = false;
    if (active) {
      if (!active.privateRoom) active.api.receipt();
      active.stage.remove();
      active = undefined;
    }
    title.textContent = 'RPG Theater';
    notice.textContent = '';
    controls();
  }
  function roomFor(privateRoom) {
    if (rooms.has(privateRoom)) return rooms.get(privateRoom);
    const room = { stage: template.cloneNode(true), privateRoom, catalog: adventureCatalog(games, privacy, privateRoom) };
    const scopedGames = {
      ...room.catalog,
      async save(row, previous) {
        const saved = await room.catalog.save(row, previous);
        if (!room.ids.includes(saved.id)) room.ids.push(saved.id);
        return saved;
      }
    };
    room.api = setupTheater({ ...options, games: scopedGames, privateRoom, stage: room.stage,
      onControls(game, blocked, busy) {
        Object.assign(room, { game, blocked, busy });
        if (room === active) controls();
      }
    });
    rooms.set(privateRoom, room);
    return room;
  }
  async function show(privateRoom, message = '') {
    detach();
    const ticket = epoch;
    working = true;
    controls();
    notice.textContent = 'Checking adventures…';
    try {
      if (!options.canManage()) throw Error('Connect Drive before opening Theater.');
      let room = roomFor(privateRoom);
      if (room.busy) {
        notice.textContent = 'A turn is still running. Reopen Theater in a moment.';
        return;
      }
      const rows = await room.catalog.list();
      if (ticket !== epoch || !options.canManage()) return;
      // A change in another tab must not expose a cached scene or backstage report.
      const ids = new Set(rows.map(row => row.id));
      if (room.ids?.some(id => !ids.has(id)) || (room.game && !ids.has(room.game.id))) {
        if (room.blocked) {
          notice.textContent = 'The game list changed elsewhere. Your draft is hidden. Restore the previous privacy setting there to resume.';
          return;
        }
        rooms.delete(privateRoom);
        room = roomFor(privateRoom);
      }
      room.ids = [...ids];
      await room.api.open(rows);
      if (ticket !== epoch || !options.canManage()) return;
      active = room;
      panel.append(room.stage);
      title.textContent = privateRoom ? 'Private Adventures' : 'RPG Theater';
      notice.textContent = message;
      title.focus();
    } catch {
      if (ticket === epoch) notice.textContent = 'Adventures unavailable. Return to Aida and reopen Theater to retry.';
    } finally {
      if (ticket === epoch) { working = false; controls(); }
    }
  }
  function request(action) {
    if (working || intent || !options.canManage()) return;
    try {
      if (!savedCabinetPin(localStorage)) {
        notice.textContent = 'Set a Cabinet PIN in the Library under Locked post-its & notes first.';
        return;
      }
    } catch { notice.textContent = 'Cannot read the Cabinet PIN on this browser.'; return; }
    intent = action;
    notice.textContent = action === 'open' ? 'Unlock Private Adventures' : 'Confirm your PIN to move this game into Private Adventures.';
    controls();
    pin.focus();
  }
  async function transfer(room) {
    room.api.refresh();
    if (room !== active || room.blocked || !room.game || !options.canManage()) {
      working = false;
      intent = undefined;
      controls();
      notice.textContent = 'Save your game and finish any pending turn first.';
      return;
    }
    const ticket = epoch;
    working = true;
    controls();
    try {
      await room.catalog.move(room.game.id);
      updates?.postMessage('refresh');
      rooms.delete(room.privateRoom);
      if (ticket === epoch) await show(false, room.privateRoom ? 'Game moved to public games.' : 'Game moved to Private Adventures.');
    } catch {
      if (ticket === epoch) {
        rooms.delete(room.privateRoom);
        await show(false, 'Could not confirm the move. Check both lists before retrying.');
      }
    }
  }
  gate.addEventListener('submit', async event => {
    event.preventDefault();
    if (!intent || working) return;
    const ticket = epoch;
    const code = pin.value;
    pin.value = '';
    working = true;
    controls();
    try {
      if (!savedCabinetPin(localStorage)) throw Error('Missing PIN');
      await unlockCabinetPin(localStorage, code);
      if (ticket !== epoch || !options.canManage()) return;
      if (intent === 'open') await show(true);
      else await transfer(active);
    } catch {
      if (ticket === epoch) {
        notice.textContent = 'Could not unlock. Check your Cabinet PIN and try again.';
        working = false;
        controls();
        pin.focus();
      }
    }
  });
  el('adventure-cancel').addEventListener('click', () => {
    if (working) return;
    intent = undefined;
    working = false;
    pin.value = notice.textContent = '';
    controls();
    toggle.focus();
  });
  toggle.addEventListener('click', () => active?.privateRoom ? show(false) : request('open'));
  move.addEventListener('click', () => {
    if (!active?.game || active.blocked || working) return;
    if (!active.privateRoom) return request('move');
    if (confirm('Make this adventure and its saved history visible without the Cabinet PIN?')) transfer(active);
  });
  launch.dataset.ready = 'true';
  launch.disabled = false;
  launch.addEventListener('click', () => {
    panel.dispatchEvent(new CustomEvent('theater-enter'));
    show(false);
  });
  el('theater-return').addEventListener('click', () => panel.dispatchEvent(new CustomEvent('theater-exit')));
  panel.addEventListener('theater-leave', detach);
  function lock() {
    if (panel.hidden) return;
    panel.dispatchEvent(new CustomEvent('theater-exit'));
    if (active || intent || working) detach();
  }
  window.addEventListener('pagehide', lock);
  window.addEventListener('storage', e => { if (!e.key || e.key === 'aida.cabinet-pin.v1') lock(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (active?.privateRoom || intent || working)) lock();
  });
  const watch = new MutationObserver(() => {
    if (el('mobile-room').hidden || !el('mobile-settings').hidden || el('sleep-farewell').open) lock();
  });
  for (const id of ['mobile-room', 'mobile-settings', 'sleep-farewell'])
    watch.observe(el(id), { attributes: true, attributeFilter: ['hidden', 'open'] });
  controls();
  return { lock };
}
