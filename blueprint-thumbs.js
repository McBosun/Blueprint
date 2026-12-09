// Fixes missing thumbnails: makes a small picture for your own videos that don't have one yet.
(async () => {
  let tries = 0;
  while ((!window.BP || !document.getElementById('outrow') || !window.BPPoster) && tries++ < 80) await new Promise(r => setTimeout(r, 100));
  const BP = window.BP; if (!BP || !window.BPPoster) return; // demo mode
  const sb = BP.sb, me = () => BP.me;
  $('#outrow').insertAdjacentHTML('beforebegin', "<div class='row' id='throw' hidden><span id='thst'>Video thumbnails</span><button class='btn alt' id='thb' style='width:auto;margin:0'>Fix</button></div>");
  const missing = () => sb.from('bp_videos').select('id,video_path', { count: 'exact' }).eq('user_id', me().id).eq('kind', 'video').is('poster_path', null).eq('store', 'r2');
  document.querySelector('nav [data-v="me"]').addEventListener('click', async () => {
    $('#throw').hidden = !me(); if (!me()) return;
    const c = await missing().limit(1);
    $('#thst').textContent = c.count ? 'Fix video thumbnails (' + c.count + ' need one)' : 'Video thumbnails are all set';
    $('#thb').hidden = !c.count;
  });
  $('#thb').onclick = async () => {
    const rows = (await missing().limit(60)).data || []; let n = 0;
    for (const [i, v] of rows.entries()) {
      $('#thst').textContent = 'Fixing ' + (i + 1) + ' of ' + rows.length + '…';
      const blob = await BPPoster(BPStore.url('videos', v.video_path, 'r2'));
      if (!blob) continue;
      const path = me().id + '/poster-' + v.id + '.jpg';
      try { await BPStore.put('media', path, blob, 'image/jpeg'); const u = await sb.from('bp_videos').update({ poster_path: path }).eq('id', v.id); if (!u.error) n++; } catch (e) { /* try the next one */ }
    }
    BP.note(n ? 'Fixed ' + n + ' thumbnail' + (n > 1 ? 's' : '') + '.' : 'Couldn’t make thumbnails. Check the R2 CORS rule allows GET from this site.', n > 0);
    $('#thst').textContent = n === rows.length ? 'Video thumbnails are all set' : 'Some thumbnails still need fixing'; $('#thb').hidden = n === rows.length;
    BP.load();
  };
})();
