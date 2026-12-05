// Where files live. With r2Base in config.js, new files go to Cloudflare R2 (cheap data out) through the r2-sign function.
// Without it, everything stays in Supabase Storage. Each saved post/sound/ad remembers which one holds its files.
(() => {
  const C = window.BLUEPRINT_CONFIG || {}, BASE = String(C.r2Base || '').replace(/\/+$/, '');
  const mode = () => (BASE ? 'r2' : 'supabase');
  async function call(body) {
    const r = await window.BP.sb.functions.invoke('r2-sign', { body });
    if (r.error) { let m = r.error.message; try { const j = await r.error.context.json(); if (j && j.error) m = j.error; } catch (e) {} throw new Error(m); }
    return r.data;
  }
  window.BPStore = {
    mode,
    base: BASE,
    url(bucket, path, store) {
      if (!path) return '';
      if (store === 'r2') return BASE ? BASE + '/' + bucket + '/' + path : '';
      return window.BP.sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    },
    // the path part of a file address in either place, or null if it is not one of ours
    pathOf(url, bucket) {
      if (BASE && url.startsWith(BASE + '/' + bucket + '/')) return decodeURIComponent(url.slice((BASE + '/' + bucket + '/').length).split('?')[0]);
      const m = url.match(new RegExp('/storage/v1/object/public/' + bucket + '/(.+)$')); return m ? decodeURIComponent(m[1].split('?')[0]) : null;
    },
    async put(bucket, path, blob, type, onProgress) {
      if (mode() !== 'r2') throw new Error('R2 is not set up.');
      const { url } = await call({ action: 'put', bucket, path, type, size: blob.size });
      await new Promise((ok, no) => {
        const x = new XMLHttpRequest(); x.open('PUT', url);
        x.setRequestHeader('Content-Type', type); // only one extra header, so the browser's pre-check is as simple as possible
        x.upload.onprogress = e => { if (onProgress && e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
        x.onload = () => (x.status < 300 ? ok() : no(new Error('Upload to R2 failed (' + x.status + ').')));
        x.onerror = () => no(new Error('Upload blocked. In Cloudflare R2, add a CORS rule that allows PUT from this website.'));
        x.send(blob);
      });
      if (onProgress) onProgress(100);
    },
    async remove(files, store) {
      if (!files || !files.length) return;
      try {
        if ((store || mode()) === 'r2') await call({ action: 'delete', files });
        else await Promise.all(files.map(([b, p]) => window.BP.sb.storage.from(b).remove([p])));
      } catch (e) { /* the clean-up list catches anything missed */ }
    },
    async purgeMine() { if (mode() === 'r2') await call({ action: 'purge_user' }); },
    async purge() { return call({ action: 'purge' }); },
    async download(bucket, path, filename, url, store) {
      const href = url || this.url(bucket, path, store);
      if (store === 'r2' || (BASE && href.startsWith(BASE))) {
        try { const b = await (await fetch(href)).blob(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); return; } catch (e) { window.open(href, '_blank', 'noopener'); return; }
      }
      const a = document.createElement('a'); a.href = window.BP.sb.storage.from(bucket).getPublicUrl(path, { download: filename }).data.publicUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    }
  };
})();
