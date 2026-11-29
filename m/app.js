// Rosemary Host phone app. Talks to your PC through Supabase: it queues commands, the desktop app runs them.
(function () {
  'use strict';
  var URL_ = 'https://njqgjcagbgrdlwrxiwgz.supabase.co', KEY = 'sb_publishable_Bw-rYUQ3Gv55rTKsRX_3yg_Fc1yzuxH';
  var sb = window.supabase.createClient(URL_, KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'rh-phone-auth' } });
  var app = document.getElementById('app');
  var S = { session: null, tab: 'home', status: null, seen: 0, ov: null, channel: '', msgs: [], members: null, logs: [], q: '', busy: false, installEvt: null };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // tiny DOM helper: h('div', {class:'x', onclick:fn}, child, 'text')
  function h(tag, props) {
    var el = document.createElement(tag);
    for (var k in (props || {})) { var v = props[k]; if (k === 'class') el.className = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); }
    return el;
  }
  var ICON = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    log: '<path d="M4 6h16M4 12h16M4 18h10"/>'
  };
  function icon(n) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = ICON[n]; return s; }

  var toastT;
  function toast(msg, err) {
    var t = document.getElementById('toast'); if (!t) { t = h('div', { id: 'toast' }); document.body.appendChild(t); }
    t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(function () { t.className = ''; }, err ? 5000 : 2500);
  }
  function sheet(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var done = function (v) { s.remove(); res(v); };
      var s = h('div', { class: 'sheet', onclick: function (e) { if (e.target === s) done(false); } },
        h('div', null, h('h3', null, title), h('p', null, text), h('div', { class: 'row' }, h('button', { class: 'ghost', onclick: function () { done(false); } }, 'Cancel'), h('button', { class: danger ? 'red' : '', onclick: function () { done(true); } }, okLabel))));
      document.body.appendChild(s);
    });
  }

  // run a command on the PC and wait for its answer
  async function cmd(action, args, wait) {
    var ins = await sb.from('phone_commands').insert({ action: action, args: args || {} }).select('id').single();
    if (ins.error) throw new Error(ins.error.message);
    var t0 = Date.now(), limit = wait || 25000;
    while (Date.now() - t0 < limit) {
      await sleep(1100);
      var r = await sb.from('phone_commands').select('status,result').eq('id', ins.data.id).single();
      var st = r.data && r.data.status;
      if (st === 'done' || st === 'error') { var res = r.data.result || {}; if (st === 'error' || res.ok === false) throw new Error(res.error || 'That did not work'); return res; }
      if (st === 'expired') break;
    }
    throw new Error('Your PC did not answer. Open Rosemary Host on it and turn on Settings, Phone app.');
  }
  async function act(label, action, args, after) {
    if (S.busy) return; S.busy = true;
    try { toast(label + '...'); var r = await cmd(action, args); toast('Done'); if (after) await after(r); }
    catch (e) { toast(e.message, true); } finally { S.busy = false; render(); }
  }

  // ---------- status ----------
  function pc() {
    var s = S.status; if (!s) return { k: 'bad', t: 'No PC yet' };
    var age = Date.now() - new Date(s.updated_at).getTime();
    if (age > 30000) return { k: 'bad', t: 'PC offline' };
    if (!s.data || !s.data.allowed) return { k: 'warn', t: 'Phone control off' };
    return { k: 'ok', t: 'PC online' };
  }
  async function pull() {
    var r = await sb.from('phone_status').select('data,updated_at').maybeSingle();
    S.status = r.data || null;
    var ml = (S.status && S.status.data && S.status.data.modlog) || [];
    var newest = ml.length ? ml[0].t : 0;
    if (S.seen && newest > S.seen && 'Notification' in window && Notification.permission === 'granted') {
      ml.filter(function (e) { return e.t > S.seen; }).slice(0, 3).forEach(function (e) { notify('Rosemary Host', e.text || e.type); });
    }
    if (newest) S.seen = Math.max(S.seen, newest);
    if (!document.querySelector('.sheet') && !document.activeElement.matches('input,textarea,select')) render();
  }
  function notify(title, body) {
    try { navigator.serviceWorker.getRegistration('/m/').then(function (r) { if (r) r.showNotification(title, { body: body, icon: 'icon-192.png', badge: 'icon-192.png' }); }); } catch (e) { /* ignore */ }
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* ignore */ }
  }
  function ago(t) { var s = Math.max(1, Math.round((Date.now() - t) / 1000)); if (s < 60) return s + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; }
  function up(t) { if (!t) return ''; var m = Math.round((Date.now() - t) / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }

  // ---------- screens ----------
  function login() {
    var go = function (p) { sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + '/m/' } }); };
    var box = h('div', { class: 'login' }, h('img', { src: 'icon-192.png', alt: '' }), h('h1', null, 'Rosemary Host'), h('p', null, 'Sign in with the same account you use in the Windows app.'),
      h('button', { onclick: function () { go('discord'); } }, 'Continue with Discord'), h('button', { class: 'ghost', onclick: function () { go('google'); } }, 'Continue with Google'));
    if (S.installEvt) box.appendChild(h('button', { class: 'ghost', onclick: function () { S.installEvt.prompt(); } }, 'Install this app'));
    box.appendChild(h('p', { class: 'muted', style: 'margin-top:14px' }, 'Tip: use your browser menu, Add to Home Screen, so it opens like a normal app.'));
    return box;
  }
  function home() {
    var d = (S.status && S.status.data) || {}, p = pc(), live = p.k === 'ok';
    var wrap = h('div');
    if (!live) wrap.appendChild(h('div', { class: 'hint' }, p.t === 'Phone control off' ? 'On your PC open Rosemary Host, go to Settings, and press Turn on under Phone app.' : p.t === 'No PC yet' ? 'Open Rosemary Host on your PC, go to Settings, and turn on Phone app. It will show up here.' : 'Your PC has not checked in for a while. Make sure Rosemary Host is open and the PC is online.'));
    wrap.appendChild(h('div', { class: 'card' }, h('h3', null, 'Bots'),
      h('div', { class: 'row sp' }, h('div', null, h('div', { class: 'big' }, d.running ? 'Running' : 'Stopped'), h('div', { class: 'muted' }, d.running ? (d.online && d.online.length ? d.online.length + ' online' : 'Starting') + (d.startedAt ? ' · up ' + up(d.startedAt) : '') : (d.problem || d.lastError || 'Not running'))), h('div', { class: 'big', style: 'text-align:right;flex:none;color:' + (d.running ? 'var(--ok)' : 'var(--muted)') }, d.running ? 'ON' : 'OFF')),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', { class: 'ok', disabled: !live || d.running, onclick: function () { act('Starting', 'bot.start', {}, pull); } }, 'Start'),
        h('button', { class: 'ghost', disabled: !live, onclick: function () { act('Restarting', 'bot.restart', {}, pull); } }, 'Restart'),
        h('button', { class: 'red', disabled: !live || !d.running, onclick: async function () { if (await sheet('Stop the bots?', 'They go offline until you start them again.', 'Stop', true)) act('Stopping', 'bot.stop', {}, pull); } }, 'Stop'))));
    wrap.appendChild(h('div', { class: 'card' }, h('h3', null, 'Emergency'),
      h('div', { class: 'muted', style: 'margin-bottom:10px' }, d.locked ? 'Lockdown is ON. Nobody can send messages in text channels.' : 'Lockdown stops everyone from sending messages in every text channel. Unlock puts each channel back exactly as it was.'),
      d.locked ? h('button', { class: 'ok', style: 'width:100%', disabled: !live, onclick: async function () { if (await sheet('Unlock the server?', 'Every channel goes back to how it was before the lockdown.', 'Unlock')) act('Unlocking', 'server.unlock', {}, pull); } }, 'Unlock server')
        : h('button', { class: 'red', style: 'width:100%', disabled: !live, onclick: async function () { if (await sheet('Lock the whole server?', 'Everyone loses Send Messages in every text channel until you unlock it.', 'Lock server', true)) act('Locking', 'server.lockdown', {}, pull); } }, 'Lock server')));
    wrap.appendChild(h('div', { class: 'card' }, h('h3', null, 'This app'),
      h('div', { class: 'row' }, h('button', { class: 'ghost', onclick: enableAlerts }, 'Turn on alerts'), h('button', { class: 'ghost', onclick: function () { sb.auth.signOut(); } }, 'Sign out')),
      h('div', { class: 'muted', style: 'margin-top:8px' }, 'Alerts show while this app is open. Desktop version ' + (d.version || '?') + '.')));
    return wrap;
  }
  async function enableAlerts() {
    if (!('Notification' in window)) return toast('This browser cannot show alerts. Add the app to your home screen first.', true);
    var p = await Notification.requestPermission(); toast(p === 'granted' ? 'Alerts are on' : 'Alerts were not allowed', p !== 'granted');
  }

  function server() {
    var live = pc().k === 'ok', wrap = h('div');
    if (!live) wrap.appendChild(h('div', { class: 'hint' }, 'Your PC needs to be online with Phone app turned on.'));
    if (!S.ov) { wrap.appendChild(h('div', { class: 'card' }, h('h3', null, 'Server'), h('p', { class: 'muted', style: 'margin-bottom:10px' }, 'Load your server to read channels, send messages and moderate.'), h('button', { style: 'width:100%', disabled: !live, onclick: function () { act('Loading', 'server.overview', {}, function (r) { S.ov = r; var c = (r.channels || []).filter(function (x) { return x.type === 0 || x.type === 5; })[0]; if (c) { S.channel = c.id; return loadMsgs(); } }); } }, 'Load server'))); return wrap; }
    var g = S.ov.guild || {};
    wrap.appendChild(h('div', { class: 'card' }, h('div', { class: 'big' }, g.name || 'Server'), h('div', { class: 'muted' }, (g.members || '?') + ' members · ' + (g.online || '?') + ' online')));
    var chans = (S.ov.channels || []).filter(function (x) { return x.type === 0 || x.type === 5; });
    var sel = h('select', { onchange: function () { S.channel = sel.value; loadMsgs(); } }, chans.map(function (c) { var o = h('option', { value: c.id }, '#' + c.name); if (c.id === S.channel) o.selected = true; return o; }));
    var msgBox = h('div');
    if (!S.msgs.length) msgBox.appendChild(h('div', { class: 'muted' }, 'No messages loaded.'));
    S.msgs.slice(-25).forEach(function (m) {
      var a = m.author || {};
      msgBox.appendChild(h('div', { class: 'msg' }, h('span', { class: 'who' }, a.name || '?'), h('span', { class: 't' }, ago(new Date(m.ts).getTime())), h('div', null, m.content || (m.attachments && m.attachments.length ? '[attachment]' : (m.embeds && m.embeds.length ? '[embed]' : ''))),
        h('div', { class: 'row', style: 'margin-top:6px;justify-content:flex-start' }, h('button', { class: 'ghost', style: 'flex:none;min-height:34px;padding:6px 12px;font-size:13px', onclick: async function () { if (await sheet('Delete this message?', 'It is removed from Discord.', 'Delete', true)) act('Deleting', 'server.delete', { channelId: S.channel, messageId: m.id }, loadMsgs); } }, 'Delete'))));
    });
    var inp = h('input', { placeholder: 'Message as the bot', value: S.draft || '', oninput: function () { S.draft = inp.value; } });
    wrap.appendChild(h('div', { class: 'card' }, h('h3', null, 'Channel'), sel, h('div', { style: 'margin:10px 0' }, msgBox),
      h('div', { class: 'row' }, inp, h('button', { style: 'flex:none', disabled: !live, onclick: function () { var t = (S.draft || '').trim(); if (!t) return; act('Sending', 'server.send', { channelId: S.channel, content: t }, function () { S.draft = ''; return loadMsgs(); }); } }, 'Send')),
      h('button', { class: 'ghost', style: 'width:100%;margin-top:8px', disabled: !live, onclick: loadMsgs }, 'Refresh')));
    var mem = h('div', { class: 'card' }, h('h3', null, 'Members'));
    if (!S.members) mem.appendChild(h('button', { style: 'width:100%', disabled: !live, onclick: function () { act('Loading', 'server.members', {}, function (r) { S.members = r.members || []; }); } }, 'Load members'));
    else {
      var q = h('input', { placeholder: 'Search members', value: S.q, oninput: function () { S.q = q.value; fill(); } }); var list = h('div');
      var fill = function () { list.innerHTML = ''; var n = S.q.toLowerCase(); S.members.filter(function (m) { return !n || (m.name + ' ' + m.username).toLowerCase().indexOf(n) >= 0; }).slice(0, 40).forEach(function (m) {
        var av = h('div', { class: 'av' }); if (m.avatar) av.appendChild(h('img', { src: 'https://cdn.discordapp.com/avatars/' + m.id + '/' + m.avatar + '.png?size=64', alt: '' }));
        list.appendChild(h('div', { class: 'mem' }, av, h('div', { class: 'n' }, m.name + (m.bot ? ' (bot)' : '')), h('button', { class: 'ghost', style: 'flex:none;min-height:34px;padding:6px 12px;font-size:13px', onclick: function () { person(m); } }, 'Manage'))); }); };
      mem.appendChild(q); mem.appendChild(h('div', { style: 'margin-top:8px' }, list)); fill();
    }
    wrap.appendChild(mem);
    return wrap;
  }
  function loadMsgs() { return cmd('server.messages', { channelId: S.channel }).then(function (r) { S.msgs = r.messages || []; render(); }).catch(function (e) { toast(e.message, true); }); }
  function person(m) {
    var s = h('div', { class: 'sheet', onclick: function (e) { if (e.target === s) s.remove(); } }, h('div', null, h('h3', null, m.name), h('p', null, '@' + m.username),
      h('div', { class: 'row' }, h('button', { class: 'ghost', onclick: async function () { s.remove(); if (await sheet('Kick ' + m.name + '?', 'They can rejoin with a new invite.', 'Kick', true)) act('Kicking', 'server.kick', { userId: m.id }); } }, 'Kick'),
        h('button', { class: 'red', onclick: async function () { s.remove(); if (await sheet('Ban ' + m.name + '?', 'They are banned from the server.', 'Ban', true)) act('Banning', 'server.ban', { userId: m.id }); } }, 'Ban')),
      h('button', { class: 'ghost', style: 'width:100%;margin-top:10px', onclick: function () { s.remove(); } }, 'Close')));
    document.body.appendChild(s);
  }
  function alerts() {
    var ml = (S.status && S.status.data && S.status.data.modlog) || [], c = h('div', { class: 'card' }, h('h3', null, 'Moderation and alerts'));
    if (!ml.length) c.appendChild(h('div', { class: 'muted' }, 'Nothing yet. Bans, kicks, warnings and anti-nuke actions show up here.'));
    ml.forEach(function (e) { c.appendChild(h('div', { class: 'msg' }, h('span', { class: 'who' }, e.type || 'log'), h('span', { class: 't' }, ago(e.t)), h('div', null, e.text || ''))); });
    return h('div', null, c, h('button', { class: 'ghost', style: 'width:100%', onclick: enableAlerts }, 'Turn on alerts'));
  }
  function logs() {
    var d = (S.status && S.status.data) || {}, lines = S.logs.length ? S.logs : (d.logs || []), live = pc().k === 'ok';
    var pre = h('pre', { class: 'log' }, lines.join('\n') || 'No log lines yet.'); setTimeout(function () { pre.scrollTop = pre.scrollHeight; });
    var inp = h('input', { placeholder: 'Type a console command' });
    return h('div', null, h('div', { class: 'card' }, h('h3', null, 'Bot console'), pre, h('button', { class: 'ghost', style: 'width:100%;margin-top:10px', disabled: !live, onclick: function () { act('Loading', 'logs.get', {}, function (r) { S.logs = r.lines || []; }); } }, 'Load latest')),
      h('div', { class: 'card' }, h('div', { class: 'row' }, inp, h('button', { style: 'flex:none', disabled: !live, onclick: function () { var t = inp.value.trim(); if (t) act('Sending', 'bot.console', { line: t }, function () { inp.value = ''; }); } }, 'Send'))));
  }

  var TABS = [['home', 'Home', home], ['server', 'Server', server], ['alerts', 'Alerts', alerts], ['logs', 'Console', logs]];
  function render() {
    app.innerHTML = '';
    if (!S.session) { app.appendChild(login()); return; }
    var p = pc(), body = TABS.filter(function (t) { return t[0] === S.tab; })[0][2]();
    app.appendChild(h('header', null, h('img', { src: 'icon-192.png', alt: '' }), h('b', null, 'Rosemary Host'), h('span', { class: 'pill ' + p.k }, p.t)));
    app.appendChild(h('main', null, body));
    app.appendChild(h('nav', { class: 'tabs' }, TABS.map(function (t) { var b = h('button', { class: t[0] === S.tab ? 'on' : '', onclick: function () { S.tab = t[0]; render(); } }, icon(t[0] === 'home' ? 'home' : t[0] === 'server' ? 'server' : t[0] === 'alerts' ? 'bell' : 'log'), t[1]); return b; })));
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; if (!S.session) render(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/m/sw.js', { scope: '/m/' }).catch(function () {});
  sb.auth.onAuthStateChange(function (ev, session) { var was = !!S.session; S.session = session; if (session && !was) pull(); render(); });
  sb.auth.getSession().then(function (r) { S.session = r.data.session; render(); if (S.session) pull(); });
  setInterval(function () { if (S.session && !document.hidden) pull().catch(function () {}); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.session) pull().catch(function () {}); });
})();
