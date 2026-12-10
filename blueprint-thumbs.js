// "Video thumbnails": checks the small picture of each of your videos and remakes any that are missing or broken.
(async () => {
  let tries = 0;
  while ((!window.BP || !document.getElementById('outrow') || !window.BPPoster) && tries++ < 80) await new Promise(r => setTimeout(r, 100));
  const BP = window.BP; if (!BP || !window.BPPoster) return; // demo mode
  const sb = BP.sb, me = () => BP.me;
  $('#outrow').insertAdjacentHTML('beforebegin', "<div class='row' id='throw' hidden><span id='thst'>Video thumbnails</span><button class='btn alt' id='thb' style='width:auto;margin:0'>Check and fix</button></div>");
  document.querySelector('nav [data-v="me"]').addEventListener('click', () => { $('#throw').hidden = !me(); });
  const imgOk = url => new Promise(ok => { if (!url) return ok(false); const i = new Image(), t = setTimeout(() => ok(false), 6000); i.onload = () => { clearTimeout(t); ok(true); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = url; });
  let busy = false;
  $('#thb').onclick = async () => {
    if (busy) return; busy = true; $('#thb').disabled = true;
    const st = t => { $('#thst').textContent = t; };
    try {
      const r = await sb.from('bp_videos').select('id,video_path,poster_path,store').eq('user_id', me().id).eq('kind', 'video').order('created_at', { ascending: false }).limit(40);
      const rows = (r.data || []).filter(v => v.store === 'r2');
      if (!rows.length) { st('No videos in R2 yet'); BP.note((r.data || []).length ? 'Your older videos are in Supabase storage. Only videos in R2 can be fixed here.' : 'You have no videos yet.'); return; }
      let fixed = 0, bad = 0;
      for (const [i, v] of rows.entries()) {
        st('Checking ' + (i + 1) + ' of ' + rows.length + '…');
        if (v.poster_path && await imgOk(BPStore.url('media', v.poster_path, 'r2'))) continue;
        const blob = await BPPoster(BPStore.url('videos', v.video_path, 'r2'));
        if (!blob) { bad++; continue; }
        const path = me().id + '/poster-' + v.id + '-' + Date.now() + '.jpg';
        try { await BPStore.put('media', path, blob, 'image/jpeg'); const u = await sb.from('bp_videos').update({ poster_path: path }).eq('id', v.id); if (u.error) bad++; else fixed++; } catch (e) { bad++; }
      }
      st(bad ? 'Video thumbnails: ' + bad + ' could not be fixed' : 'Video thumbnails are all good');
      BP.note(fixed ? 'Fixed ' + fixed + ' thumbnail' + (fixed > 1 ? 's' : '') + '.' : bad ? 'Couldn’t make thumbnails. Check the R2 CORS rule allows GET from this site, and that public access is on.' : 'All your thumbnails already work.', !bad);
      if (fixed) BP.load();
    } finally { busy = false; $('#thb').disabled = false; }
  };
})();
