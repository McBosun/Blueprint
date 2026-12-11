// Connects Blueprint to Supabase: accounts, feed, uploads, likes, follows, comments, saved Blueprints.
(async () => {
  const C = window.BLUEPRINT_CONFIG || {};
  if (!C.url || C.url.includes('YOUR_') || !window.supabase) return; // demo mode
  const sb = supabase.createClient(C.url, C.key);
  const MAXMB = C.maxMB || 50;
  let me = (await sb.auth.getSession()).data.session?.user || null;
  sb.auth.onAuthStateChange((e, s) => { me = s?.user || null; if (e === 'PASSWORD_RECOVERY') setTimeout(() => showAuth('reset'), 250); });
  window.BP = { sb, get me() { return me; }, openAuth: m => showAuth(m), load: () => load(), loadComments: p => loadComments(p) };

  // Message banner
  document.body.insertAdjacentHTML('beforeend', "<div id='bpn' style='position:fixed;left:12px;right:12px;top:calc(64px + env(safe-area-inset-top,0px));z-index:30;color:#fff;border-radius:12px;padding:10px 14px;font-size:13px;display:none'></div>");
  const note = (t, ok) => { const el = $('#bpn'); el.style.background = ok ? '#1a9e5a' : '#e5484d'; el.textContent = t; el.style.display = 'block'; setTimeout(() => { el.style.display = 'none'; }, 7000); };

  // ---------- Sign in, create account, forgot password, new password ----------
  const COUNTRIES = ['', 'Nigeria', 'Ghana', 'Kenya', 'South Africa', 'Cameroon', 'Senegal', 'Ivory Coast', 'Uganda', 'Tanzania', 'United Kingdom', 'United States', 'Canada', 'Other'];
  const TAGS = ['Music', 'Comedy', 'Food', 'Fashion', 'Sports', 'Education', 'Travel', 'Gaming', 'Tech', 'Faith', 'Business', 'Art'];
  document.body.insertAdjacentHTML('beforeend', "<div class='sheet' id='au'><div id='aub'></div></div>");
  const aub = $('#aub'), back = () => location.origin + location.pathname, picked = new Set();
  const say = (t, ok) => { const m = $('#am'); if (m) { m.className = 'msg ' + (ok ? 'ok' : 'err'); m.textContent = t; } };
  const ageOf = d => { const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const lnk = (v, t) => `<a data-v='${v}' style='color:var(--blue);cursor:pointer;text-decoration:underline'>${t}</a>`;
  const closeBtn = "<button class='btn alt' data-v='close'>Close</button>";
  function showAuth(v) {
    v = ['up', 'forgot', 'reset'].includes(v) ? v : 'in'; $('#au').classList.add('on'); picked.clear();
    if (v === 'in') aub.innerHTML = `<h2>Sign in</h2><input id='ae' type='email' autocomplete='email' placeholder='Email'><input id='ap' type='password' autocomplete='current-password' placeholder='Password'><div class='msg' id='am'></div><button class='btn' id='go' data-k='in'>Sign in</button><div style='display:flex;justify-content:space-between;font-size:13px;margin:10px 2px'>${lnk('forgot', 'Forgot password?')}${lnk('up', 'New here? Create an account')}</div>${closeBtn}`;
    if (v === 'forgot') aub.innerHTML = `<h2>Forgot password</h2><p style='font-size:14px;color:var(--mut)'>Enter your email and we’ll send you a link to choose a new password.</p><input id='ae' type='email' autocomplete='email' placeholder='Email'><div class='msg' id='am'></div><button class='btn' id='go' data-k='forgot'>Send reset link</button><div style='font-size:13px;margin:10px 2px'>${lnk('in', '‹ Back to sign in')}</div>${closeBtn}`;
    if (v === 'reset') aub.innerHTML = `<h2>Choose a new password</h2><input id='ap' type='password' autocomplete='new-password' placeholder='New password (8+ characters, letters and numbers)'><input id='ap2' type='password' autocomplete='new-password' placeholder='Repeat new password'><div class='msg' id='am'></div><button class='btn' id='go' data-k='reset'>Save new password</button>`;
    if (v === 'up') aub.innerHTML = `<h2>Create your account</h2>
<input id='sn' maxlength='30' autocomplete='name' placeholder='Full name'>
<input id='su' maxlength='20' autocomplete='username' autocapitalize='none' placeholder='Username (letters, numbers, _ and .)'><div id='sus' style='font-size:12px;min-height:16px'></div>
<input id='ae' type='email' autocomplete='email' placeholder='Email'>
<label style='font-size:12px;color:var(--mut)'>Date of birth (private, used only to check your age)</label><input id='sd' type='date' max='${new Date().toISOString().slice(0, 10)}'>
<label style='font-size:12px;color:var(--mut)'>Country (optional)</label><select id='sc' style='width:100%;padding:10px;border-radius:10px;background:var(--card);color:var(--fg);border:1px solid var(--line);margin:6px 0'>${COUNTRIES.map(c => `<option value='${c}'>${c || 'Choose…'}</option>`).join('')}</select>
<label style='font-size:12px;color:var(--mut)'>Pick up to 3 interests (optional)</label><div style='margin:6px 0'>${TAGS.map(t => `<span class='pill' data-t='${t}' style='cursor:pointer'>${t}</span>`).join('')}</div>
<input id='ap' type='password' autocomplete='new-password' placeholder='Password (8+ characters, letters and numbers)'><input id='ap2' type='password' autocomplete='new-password' placeholder='Repeat password'>
<label id='spw' hidden style='font-size:12px;display:flex;gap:8px;align-items:flex-start;margin:6px 0'><input type='checkbox' id='spar' style='width:auto;margin-top:2px'><span>My parent or guardian knows I’m joining Blueprint and agrees.</span></label>
<label style='font-size:12px;display:flex;gap:8px;align-items:flex-start;margin:6px 0'><input type='checkbox' id='aterms' style='width:auto;margin-top:2px'><span>I agree to the <a href='terms.html' target='_blank'>Terms and Rules</a> and <a href='privacy.html' target='_blank'>Privacy Policy</a>.</span></label>
<div class='msg' id='am'></div><button class='btn' id='go' data-k='up'>Create account</button><div style='font-size:13px;margin:10px 2px'>Already have an account? ${lnk('in', 'Sign in')}</div>${closeBtn}`;
  }
  async function doIn() {
    const email = $('#ae').value.trim(), password = $('#ap').value;
    if (!email || !password) return say('Enter your email and password.');
    say('One moment…', true);
    const r = await sb.auth.signInWithPassword({ email, password });
    if (r.error) return say(/invalid login/i.test(r.error.message) ? 'Wrong email or password.' : /not confirmed/i.test(r.error.message) ? 'Please confirm your email first. Check your inbox.' : r.error.message);
    me = r.data.user; $('#au').classList.remove('on'); load(); note('Welcome back!', true);
  }
  async function doForgot() {
    const email = $('#ae').value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return say('Enter the email you signed up with.');
    say('One moment…', true);
    const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: back() });
    if (r.error && /rate|seconds|limit/i.test(r.error.message)) return say('Please wait a minute and try again.');
    say('If that email has an account, a reset link is on its way. Check your inbox and spam folder.', true);
  }
  async function doReset() {
    const pw = $('#ap').value; if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return say('Password: at least 8 characters with letters and numbers.');
    if (pw !== $('#ap2').value) return say('The two passwords don’t match.');
    const r = await sb.auth.updateUser({ password: pw });
    if (r.error) return say(r.error.message);
    say('Password changed. You are signed in.', true); history.replaceState(null, '', location.pathname); setTimeout(() => { $('#au').classList.remove('on'); load(); }, 1200);
  }
  async function doUp() {
    const g = id => $(id).value.trim(), name = g('#sn').replace(/[✓✔☑]/g, '').trim(), user = g('#su').toLowerCase(), email = g('#ae'), dob = g('#sd'), pw = $('#ap').value, minAge = (window.BLUEPRINT_CONFIG || {}).minAge || 16;
    if (name.length < 2) return say('Please enter your full name.');
    if (!/^[a-z0-9_.]{3,20}$/.test(user)) return say('Username: 3 to 20 letters, numbers, _ or .');
    if (!/^\S+@\S+\.\S+$/.test(email)) return say('Please enter a valid email address.');
    if (!dob) return say('Please enter your date of birth.');
    const age = ageOf(dob); if (isNaN(age) || age < 0 || age > 120) return say('That date of birth doesn’t look right.');
    if (age < minAge) return say(`You must be at least ${minAge} years old to use Blueprint.`);
    if (age < 18 && !$('#spar').checked) return say('A parent or guardian must agree for people under 18.');
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return say('Password: at least 8 characters with letters and numbers.');
    if (pw !== $('#ap2').value) return say('The two passwords don’t match.');
    if (!$('#aterms').checked) return say('Please agree to the Terms and Privacy Policy.');
    say('One moment…', true);
    const taken = await sb.from('bp_profiles').select('id', { count: 'exact', head: true }).eq('username', user);
    if (taken.count) return say('That username is taken. Try another.');
    const r = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: back(), data: { terms: true, username: user, display_name: name, dob, country: $('#sc').value, interests: [...picked].map(x => x.toLowerCase()), parent_ok: age < 18 } } });
    if (r.error) return say(/already|registered/i.test(r.error.message) ? 'That email already has an account. Try signing in.' : /database error/i.test(r.error.message) ? 'We couldn’t create the account. Check your details and try again.' : r.error.message);
    if (!r.data.session) { aub.innerHTML = `<h2>Check your email</h2><p style='font-size:14px'>We sent a confirmation link to <b>${email.replace(/[<>&"']/g, '')}</b>. Open it, then come back and sign in.</p><div style='margin:10px 2px;font-size:13px'>${lnk('in', 'Go to sign in')}</div>${closeBtn}`; return; }
    me = r.data.user; $('#au').classList.remove('on'); load(); note('Welcome to Blueprint!', true);
  }
  let ut;
  $('#au').addEventListener('input', e => {
    if (e.target.id === 'su') { clearTimeout(ut); const u = e.target.value.trim().toLowerCase(), o = $('#sus'); if (!/^[a-z0-9_.]{3,20}$/.test(u)) { o.textContent = u ? '3 to 20 letters, numbers, _ or .' : ''; o.style.color = 'var(--mut)'; return; } ut = setTimeout(async () => { const r = await sb.from('bp_profiles').select('id', { count: 'exact', head: true }).eq('username', u); o.textContent = r.count ? 'Taken. Try another.' : 'Available'; o.style.color = r.count ? '#e5484d' : '#1a9e5a'; }, 400); }
    if (e.target.id === 'sd') { const a = ageOf(e.target.value); $('#spw').hidden = !(a >= 0 && a < 18); }
  });
  $('#au').addEventListener('click', e => {
    const v = e.target.closest('[data-v]'), pill = e.target.closest('[data-t]'), go = e.target.closest('#go');
    if (v) { if (v.dataset.v === 'close') $('#au').classList.remove('on'); else showAuth(v.dataset.v); }
    if (pill) { const t = pill.dataset.t; if (picked.has(t)) picked.delete(t); else if (picked.size < 3) picked.add(t); pill.style.cssText = 'cursor:pointer;' + (picked.has(t) ? 'background:var(--blue);color:#fff' : ''); }
    if (go) ({ in: doIn, up: doUp, forgot: doForgot, reset: doReset })[go.dataset.k]();
  });
  $('#au').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && $('#go')) $('#go').click(); });
  const openAuth = v => showAuth(v);

  // Feed (plain queries, no embeds, so nothing can be ambiguous)
  const pub = (b, path, store) => (window.BPStore ? BPStore.url(b, path, store) : sb.storage.from(b).getPublicUrl(path).data.publicUrl);
  const STORE = () => (window.BPStore ? BPStore.mode() : 'supabase');
  const rm = files => (window.BPStore ? BPStore.remove(files, STORE()) : Promise.all(files.map(([b, x]) => sb.storage.from(b).remove([x]))));
  async function build(rows) {
    if (!rows.length) return [];
    const ids = rows.map(v => v.id), uids = [...new Set(rows.map(v => v.user_id))];
    const sids = [...new Set(rows.map(v => v.sound_id).filter(Boolean))];
    const [pr, lk, cm, sd] = await Promise.all([
      sb.from('bp_profiles').select('id,username,avatar_url,verified').in('id', uids),
      sb.from('bp_likes').select('video_id').in('video_id', ids),
      sb.from('bp_comments').select('video_id').in('video_id', ids),
      sids.length ? sb.from('bp_sounds').select('id,title,artist,audio_path,store').in('id', sids) : { data: [] }
    ]);
    const SD = {}; (sd.data || []).forEach(x => { SD[x.id] = x; });
    const nm = {}, AV = {}, VF = {}; (pr.data || []).forEach(x => { nm[x.id] = x.username; AV[x.id] = x.avatar_url; VF[x.id] = x.verified; });
    const cnt = r => { const m = {}; (r.data || []).forEach(x => { m[x.video_id] = (m[x.video_id] || 0) + 1; }); return m; };
    const L = cnt(lk), K = cnt(cm);
    return rows.map((v, i) => {
      const tag = [...(v.tags || []), ...(v.is_live_replay ? ['live'] : [])];
      const post = { id: v.id, uid: v.user_id, u: '@' + (nm[v.user_id] || 'user'), t: v.title, tag: tag.length ? tag : ['new'], d: v.duration_s,
        l: (L[v.id] || 0) - (liked.has(v.id) ? 1 : 0), c: Array(K[v.id] || 0).fill(['@viewer', 'Comment']), g: i % 5, steps: v.steps, dl: v.allow_download !== false };
      if (v.kind === 'photo') {
        post.imgs = (v.image_paths || []).map(x => pub('media', x, v.store));
        if (v.music_path) { post.music = pub('media', v.music_path, v.store); post.mt = v.music_title || 'Music'; }
      } else post.src = pub('videos', v.video_path, v.store);
      if (v.music_url) { post.music = v.music_url; post.mt = v.music_title || 'Sound'; post.mc = String(v.music_credit || '').replace(/[<>&"']/g, ''); }
      if (v.sound_id && SD[v.sound_id]) { const q = SD[v.sound_id]; post.sid = q.id; post.surl = pub('sounds', q.audio_path, q.store); post.sname = 'Original sound · ' + String(q.artist).replace(/[<>&"']/g, ''); }
      post.mv = v.music_vol ?? 0.8; post.ov = v.orig_vol ?? 1; post.ms = v.music_start || 0; post.av = AV[v.user_id] || ''; post.vf = !!VF[v.user_id]; post.poster = v.poster_path ? pub('media', v.poster_path, v.store) : ''; post.preview = v.preview_path ? pub('media', v.preview_path, v.store) : '';
      post.files = v.kind === 'photo' ? [...(v.image_paths || []).map(x => ['media', x]), ...(v.music_path ? [['media', v.music_path]] : [])] : [['videos', v.video_path]];
      post.store = v.store || 'supabase';
      if (v.poster_path) post.files.push(['media', v.poster_path]);
      if (v.preview_path) post.files.push(['media', v.preview_path]);
      return post;
    });
  }
  window.BP.build = build;
  window.BP.note = note;
  // For You ranking: engagement, freshness, who you follow, tags you like; already-watched posts sink.
  async function rankPosts(posts, rows) {
    if (posts.length < 2) return posts;
    const st = await sb.rpc('bp_stats', { ids: posts.map(p => p.id) }), S = {};
    (st.data || []).forEach(x => { S[x.video_id] = x; });
    const mine = new Set(); posts.forEach(p => { if (liked.has(p.id) || saved.has(p.id)) p.tag.forEach(t => mine.add(t)); });
    let seen = new Set();
    if (me) { const r = await sb.from('bp_views').select('video_id').eq('viewer_id', me.id).gt('created_at', new Date(Date.now() - 6048e5).toISOString()); seen = new Set((r.data || []).map(x => x.video_id)); }
    const born = {}; rows.forEach(v => { born[v.id] = v.created_at; });
    posts.forEach(p => {
      const age = (Date.now() - new Date(born[p.id])) / 36e5, s = S[p.id] || {};
      const eng = (p.l + (liked.has(p.id) ? 1 : 0)) * 3 + p.c.length * 4 + (Number(s.saves) || 0) * 5 + (Number(s.views) || 0) * .5;
      p._s = eng / Math.pow(age + 2, 1.3) + (followed.has(p.uid) ? 6 : 0) + p.tag.filter(t => mine.has(t)).length * 3 + Math.random() * 1.5 - (seen.has(p.id) ? 8 : 0) - (me && p.uid === me.id ? 2 : 0);
    });
    posts.sort((a, b) => b._s - a._s);
    const out = [], rest = [...posts]; // no more than two in a row from one creator
    while (rest.length) { const i = rest.findIndex(p => !(out.length >= 2 && out[out.length - 1].uid === p.uid && out[out.length - 2].uid === p.uid)); out.push(rest.splice(i < 0 ? 0 : i, 1)[0]); }
    return out.slice(0, 40).concat(out.slice(40).filter(p => saved.has(p.id)));
  }
  async function load() {
    const { data, error } = await sb.from('bp_videos').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) { note('Couldn’t load posts: ' + error.message); renderFeed(); return; }
    if (!data.length) { renderFeed(); return; } // demo posts until real ones exist
    liked.clear(); saved.clear(); followed.clear();
    if (me) {
      const [l, s, f] = await Promise.all([
        sb.from('bp_likes').select('video_id').eq('user_id', me.id),
        sb.from('bp_saves').select('video_id').eq('user_id', me.id),
        sb.from('bp_follows').select('following_id').eq('follower_id', me.id)
      ]);
      (l.data || []).forEach(x => liked.add(x.video_id));
      (s.data || []).forEach(x => saved.add(x.video_id));
      (f.data || []).forEach(x => followed.add(x.following_id));
    }
    let rows = data;
    const have = new Set(data.map(v => v.id)), missing = [...saved].filter(id => !have.has(id));
    if (missing.length) { const m = await sb.from('bp_videos').select('*').in('id', missing); rows = rows.concat(m.data || []); }
    P = await rankPosts(await build(rows), rows);
    renderFeed();
  }
  async function loadComments(p) {
    const r = await sb.from('bp_comments').select('id,body,user_id,created_at').eq('video_id', p.id).order('created_at').limit(100);
    const rows = r.data || [], uids = [...new Set(rows.map(x => x.user_id))];
    const pr = uids.length ? await sb.from('bp_profiles').select('id,username').in('id', uids) : { data: [] };
    const nm = {}; (pr.data || []).forEach(x => { nm[x.id] = x.username; });
    p.c = rows.map(x => ['@' + (nm[x.user_id] || 'user'), x.body, x.id, x.user_id]);
    drawC();
  }

  // Photo slideshows and music
  window.musicBtn = p => `<button class="mu" data-a="mu" data-src="${p.music}" data-vol="${p.mv ?? 1}" data-start="${p.ms || 0}">♪ ${String(p.mt || 'Music').replace(/[<>&"']/g, '')}</button>`;
  window.slideHtml = p => `<div class="slides">${p.imgs.map((u, i) => `<img src="${u}" alt="" class="${i ? '' : 'on'}">`).join('')}</div>${p.music ? musicBtn(p) : ''}`;
  setInterval(() => { $$('.slides').forEach(s => { const im = [...s.children]; if (im.length < 2) return; const i = im.findIndex(x => x.classList.contains('on')); im[i].classList.remove('on'); im[(i + 1) % im.length].classList.add('on'); }); }, 4000);
  // Sound and music autoplay are handled in blueprint-sound.js

  // Like, save, follow, comments (saved to the database)
  $('#feed').addEventListener('click', async e => {
    const b = e.target.closest('[data-a]');
    if (!b || !['like', 'sv', 'follow', 'cm'].includes(b.dataset.a)) return;
    const a = b.dataset.a, p = P.find(x => String(x.id) === b.closest('.post').dataset.id);
    if (!p || typeof p.id !== 'string') return; // demo posts keep the local behaviour
    e.stopImmediatePropagation();
    if (a === 'cm') { cur = p; await loadComments(p); $('#cs').classList.add('on'); return; }
    if (!me) return openAuth();
    const keep = () => { renderFeed(); const el = $(`.post[data-id="${p.id}"]`); if (el) el.scrollIntoView(); };
    let set, id, table, row, match;
    if (a === 'like') { set = liked; id = p.id; table = 'bp_likes'; row = { video_id: p.id }; match = { video_id: p.id, user_id: me.id }; }
    if (a === 'sv') { set = saved; id = p.id; table = 'bp_saves'; row = { video_id: p.id }; match = { video_id: p.id, user_id: me.id }; }
    if (a === 'follow') { if (!p.uid) return; set = followed; id = p.uid; table = 'bp_follows'; row = { following_id: p.uid }; match = { follower_id: me.id, following_id: p.uid }; }
    const on = set.has(id);
    on ? set.delete(id) : set.add(id); keep();
    const r = on ? await sb.from(table).delete().match(match) : await sb.from(table).insert(row);
    if (r.error) { on ? set.add(id) : set.delete(id); keep(); note('Couldn’t save that: ' + r.error.message); }
  }, true);

  const cbOld = $('#cb').onclick;
  $('#cb').onclick = async () => {
    if (!cur || typeof cur.id !== 'string') return cbOld();
    const v = $('#ci').value.trim(); if (!v) return;
    if (!me) { $('#cs').classList.remove('on'); return openAuth(); }
    const r = await sb.from('bp_comments').insert({ video_id: cur.id, body: v.slice(0, 500) });
    if (r.error) return note('Couldn’t post comment: ' + r.error.message);
    $('#ci').value = ''; await loadComments(cur);
    renderFeed(); const el = $(`.post[data-id="${cur.id}"]`); if (el) el.scrollIntoView();
  };

  // Posting: a video, or photos with music. Account required.
  const plusOld = $('#plus').onclick;
  $('#plus').onclick = () => (me ? plusOld() : openAuth());
  $('#up h2').textContent = 'New post';
  $('#up h2').insertAdjacentHTML('afterend', "<div style='display:flex;gap:8px'><button class='btn' id='m1'>Video</button><button class='btn alt' id='m2'>Photos + music</button></div>");
  $('#file').insertAdjacentHTML('afterend', "<div id='pp' hidden><input type='file' id='pimg' accept='image/*' multiple><input type='file' id='pmus' accept='audio/*'><div style='font-size:12px;color:var(--mut)'>Pick 1 to 10 photos, then optional music from your phone (max 15 MB). Only use music you have the right to share.</div></div>");
  $('#umsg').insertAdjacentHTML('afterend', `<div id='mx' style='font-size:12px;color:var(--mut)'>Maximum video size: ${MAXMB} MB.</div>`);
  $('#ud').insertAdjacentHTML('afterend', "<label style='font-size:13px;display:flex;gap:8px;align-items:center;margin:6px 0'><input type='checkbox' id='adl' checked style='width:auto;margin:0'> Let others download this post</label><label style='font-size:13px;display:flex;gap:8px;align-items:center;margin:6px 0'><input type='checkbox' id='asd' checked style='width:auto;margin:0'> Let others use this video’s sound</label>");
  let mode = 'video', busy = false;
  const setMode = k => {
    mode = k; $('#m1').className = 'btn' + (k === 'video' ? '' : ' alt'); $('#m2').className = 'btn' + (k === 'photo' ? '' : ' alt');
    $('#file').style.display = $('#mx').style.display = k === 'video' ? '' : 'none'; $('#pp').hidden = k !== 'photo';
    $('#umsg').className = 'msg'; $('#umsg').textContent = k === 'video' ? 'Videos can be up to 20 minutes long.' : 'Add 1 to 10 photos.';
  };
  $('#m1').onclick = () => setMode('video'); $('#m2').onclick = () => setMode('photo');

  const toJpeg = (f, max = 1600) => new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => (b ? ok(b) : no(new Error('That photo can’t be read.'))), 'image/jpeg', .85);
    };
    im.onerror = () => no(new Error('That photo can’t be read. Try a JPG or PNG.')); im.src = u;
  });
  // a small still picture of the video, so grids never need to download the video itself (takes a file or a web address)
  const makePoster = src => new Promise(ok => {
    const isUrl = typeof src === 'string', u = isUrl ? src : URL.createObjectURL(src), v = document.createElement('video'); let over = false;
    if (isUrl) v.crossOrigin = 'anonymous';
    v.muted = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v);
    const done = r => { if (over) return; over = true; try { v.remove(); if (!isUrl) URL.revokeObjectURL(u); } catch (e) {} ok(r); };
    const draw = () => { try { const w = v.videoWidth; if (!w) return; const k = Math.min(1, 720 / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(bl => done(bl), 'image/jpeg', .84); } catch (e) { done(null); } };
    setTimeout(() => done(null), 12000); v.onerror = () => done(null);
    v.onloadedmetadata = () => { try { v.currentTime = Math.min(0.6, (isFinite(v.duration) ? v.duration : 1) / 2); } catch (e) {} };
    v.onseeked = draw;
    v.onloadeddata = () => setTimeout(() => { if (!over && v.readyState >= 2) draw(); }, 1500); // if the seek event never comes
    v.src = u;
  });
  window.BPPoster = makePoster;
  // a 3 second, very small moving preview (about 100 KB) for Explore tiles
  const makePreview = blob => new Promise(ok => {
    try {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return ok(null);
      const v = document.createElement('video'), u = URL.createObjectURL(blob);
      v.muted = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v); v.src = u;
      const end = r => { try { v.remove(); URL.revokeObjectURL(u); } catch (e) {} ok(r); };
      v.onerror = () => end(null);
      v.onloadedmetadata = () => { v.currentTime = Math.min(.5, (v.duration || 1) / 4); };
      v.onseeked = () => {
        v.onseeked = null; const c = document.createElement('canvas'); c.width = 360; c.height = Math.round(v.videoHeight * 360 / Math.max(v.videoWidth, 1) / 2) * 2; const x = c.getContext('2d');
        const mime = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t)), type = (mime || 'video/webm').split(';')[0];
        const rec = new MediaRecorder(c.captureStream(15), { mimeType: mime, videoBitsPerSecond: 550000 }), ch = []; let raf;
        rec.ondataavailable = e => e.data.size && ch.push(e.data);
        const draw = () => { x.drawImage(v, 0, 0, c.width, c.height); raf = requestAnimationFrame(draw); };
        rec.onstop = () => { cancelAnimationFrame(raf); end(ch.length ? { blob: new Blob(ch, { type }), type } : null); };
        rec.start(); draw(); v.play().then(() => setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, Math.min(3000, Math.max(800, ((v.duration || 3) - v.currentTime) * 1000)))).catch(() => end(null));
      };
      setTimeout(() => end(null), 12000); // never hold up posting
    } catch (e) { ok(null); }
  });
  async function ensureProfile() {
    const pr = await sb.from('bp_profiles').select('id').eq('id', me.id).maybeSingle();
    if (pr.data) return;
    const un = (me.email || 'user').split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 15) + '_' + me.id.slice(0, 4);
    const ins = await sb.from('bp_profiles').insert({ id: me.id, username: un });
    if (ins.error) throw new Error('Your profile is missing. Run update-all.sql in Supabase, then try again. (' + ins.error.message + ')');
  }
  const soundFields = () => { const q = window.BPEdit && window.BPEdit.sound; return q ? { music_url: q.url, music_title: q.title, music_credit: q.credit || '', music_vol: 0.8, orig_vol: 0.4, music_start: 0 } : null; };
  const meta = () => {
    const d = $('#ud').value, steps = d.split('\n').filter(x => /^\d+[.)]/.test(x.trim())).map(x => x.replace(/^\d+[.)]\s*/, ''));
    return { title: $('#ut').value.trim() || 'Untitled', caption: d, tags: (d.match(/#\w+/g) || []).map(x => x.slice(1)), steps: steps.length ? steps : null, allow_download: $('#adl') ? $('#adl').checked : true };
  };
  const finish = async () => {
    if (window.BPEdit) window.BPEdit.clear(); pending = null; ['#file', '#pimg', '#pmus'].forEach(i => { $(i).value = ''; }); $('#ut').value = ''; $('#ud').value = ''; $('#umsg').textContent = '';
    busy = false; $('#post').disabled = false; $('#up').classList.remove('on');
    await load(); show('feed'); $('#feed').scrollTop = 0; note('Posted! It is in the feed and on your profile.', true);
  };
  $('#post').onclick = async () => {
    if (busy) return;
    const m = $('#umsg'), paths = [];
    const fail = t => { m.className = 'msg err'; m.textContent = t; busy = false; $('#post').disabled = false; };
    const up = async (bucket, blob, name, type, onP) => {
      const path = me.id + '/' + Date.now() + '-' + name;
      if (window.BPUpload) await BPUpload.put(bucket, path, blob, type, onP);
      else { const r = await sb.storage.from(bucket).upload(path, blob, { contentType: type }); if (r.error) throw r.error; }
      paths.push([bucket, path]); return path;
    };
    const undo = () => rm(paths);
    const start = t => { busy = true; $('#post').disabled = true; m.className = 'msg'; m.textContent = t; };

    if (mode === 'photo') {
      const EP = window.BPEdit && window.BPEdit.photos, imgs = EP ? EP.blobs : [...$('#pimg').files].slice(0, 10), mus = (EP && EP.musicFile) || $('#pmus').files[0];
      if (!imgs.length) return fail('Choose 1 to 10 photos.');
      if (mus && mus.size > 15 * 1048576) return fail('The music file is over 15 MB.');
      start('Uploading… keep this page open.');
      try {
        await ensureProfile();
        const ip = []; let i = 0;
        for (const f of imgs) ip.push(await up('media', (EP ? f : await toJpeg(f)), (i++) + '.jpg', 'image/jpeg'));
        const pp = await up('media', await toJpeg(imgs[0], 360), 'poster.jpg', 'image/jpeg');
        const mp = mus ? await up('media', mus, 'music-' + mus.name.replace(/[^\w.-]/g, '_'), mus.type || 'audio/mpeg') : null;
        const r = await sb.from('bp_videos').insert({ ...meta(), kind: 'photo', store: STORE(), image_paths: ip, poster_path: pp, music_path: mp, music_title: mus ? mus.name.replace(/\.[^.]+$/, '') : null, duration_s: Math.max(1, ip.length * 5), ...((EP && EP.music) || soundFields() || {}) });
        if (r.error) throw r.error;
      } catch (e) { await undo(); return fail(e.message || 'Upload failed. Try again.'); }
      return finish();
    }

    const f0 = $('#file').files[0], ED = window.BPEdit && window.BPEdit.video;
    if (!f0 && !ED) return fail('Choose a video first.');
    if (!pending && !ED) return fail('Still reading the video. Wait a second and tap Post again, or choose a different file.');
    const f = ED ? ED.blob : f0, fname = ED ? 'edited.' + (ED.type.includes('mp4') ? 'mp4' : 'webm') : f0.name, dsec = ED ? ED.duration : pending.d;
    let file = f, type = ED ? ED.type : (f.type || 'video/mp4');
    const over = f.size > MAXMB * 1048576, mb = (f.size / 1048576).toFixed(0);
    if (over && !(window.BPUpload && confirm(`This video is ${mb} MB and the limit is ${MAXMB} MB.\n\nCompress it now? This takes about as long as the video itself (${fmt(dsec)}), and you need to keep this page open.`)))
      return fail(`This video is ${mb} MB. The limit is ${MAXMB} MB. Trim or compress it and try again.`);
    let opt = false;
    if (!over && !ED && window.BPUpload && dsec <= 240 && f.size * 8 / dsec / 1e6 > 3) opt = confirm('This video is very high quality, so it may stutter on other people’s phones.\n\nOptimize it first? This takes about as long as the video (' + fmt(dsec) + ').\n\nTap Cancel to post it as it is.');
    start('Preparing…');
    let sid = null, pp = null;
    try {
      if (over || opt) {
        m.textContent = 'Compressing… 0%';
        const out = await BPUpload.compress(f, MAXMB * 0.9, pc => { m.textContent = 'Compressing… ' + pc + '%'; });
        if (out.blob.size > MAXMB * 1048576) throw new Error('Still over the ' + MAXMB + ' MB limit after compressing. Please trim the video.');
        file = out.blob; type = out.type;
      }
      await ensureProfile();
      m.textContent = 'Uploading… 0%';
      const ext = (over || opt) ? (type.includes('mp4') ? 'mp4' : 'webm') : (fname.split('.').pop() || 'mp4');
      const path = await up('videos', file, (fname.replace(/\.[^.]+$/, '') + '.' + ext).replace(/[^\w.-]/g, '_'), type, pc => { m.textContent = 'Uploading… ' + pc + '%'; });
      try { let pb = await makePoster(file); if (!pb && STORE() === 'r2') pb = await makePoster(pub('videos', path, 'r2')); if (pb) pp = await up('media', pb, 'poster.jpg', 'image/jpeg'); } catch (e) { /* the poster is optional */ }
      let prv = null; try { const x = await makePreview(file); if (x) prv = await up('media', x.blob, 'preview.' + (x.type.includes('mp4') ? 'mp4' : 'webm'), x.type); } catch (e) { /* the preview is optional */ }
      if (window.BPMp3 && $('#asd') && $('#asd').checked && dsec <= 180) {
        let sp = null;
        try {
          m.textContent = 'Preparing the sound…';
          const mp3 = await BPMp3.fromBlob(file); sp = await up('sounds', mp3, 'original.mp3', 'audio/mpeg');
          const who = (await sb.from('bp_profiles').select('username').eq('id', me.id).maybeSingle()).data;
          const si = await sb.from('bp_sounds').insert({ title: 'Original sound', artist: who ? who.username : 'user', genre: 'Original sound', audio_path: sp, store: STORE(), duration_s: Math.round(dsec) }).select('id').single();
          if (si.error) await rm([['sounds', sp]]); else sid = si.data.id;
        } catch (e) { /* sharing the sound is optional */ }
      }
      const r = await sb.from('bp_videos').insert({ ...meta(), kind: 'video', store: STORE(), video_path: path, duration_s: dsec, poster_path: pp, preview_path: prv, sound_id: sid, ...((ED && ED.music) || soundFields() || {}) });
      if (r.error) throw r.error;
    } catch (e) { await undo(); if (sid) await sb.from('bp_sounds').delete().eq('id', sid); return fail(e.message || 'Upload failed. Try again.'); }
    finish();
  };

  $('#feed').innerHTML = '<article class="post skel"></article>'; // loading placeholder
  load();
})();
