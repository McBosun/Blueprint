// Explore tiles: a small picture for every post, and a tiny 3 second preview that plays only while the tile is on screen.
// Pictures and previews are made when a video is posted, so browsing uses very little data.
(() => {
  window.tileMedia = p => p.poster
    ? `<img src="${p.poster}" data-vid="${p.store === 'r2' && p.src ? p.src : ''}" alt="" loading="lazy">${p.preview ? `<video data-pv="${p.preview}" muted loop playsinline preload="none"></video>` : ''}`
    : p.imgs ? `<img src="${p.imgs[0]}" alt="" loading="lazy">`
    : (p.src && p.store === 'r2') ? `<video src="${p.src}#t=0.2" muted playsinline preload="metadata"></video>` : '';
  document.head.insertAdjacentHTML('beforeend', '<style>.tile .th{position:relative;overflow:hidden}.tile .th video,.tile .th img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tile .th::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 55%,rgba(0,0,0,.55));pointer-events:none}.tile .tt{position:relative;z-index:1;text-shadow:0 1px 6px rgba(0,0,0,.7)}</style>');
  document.head.insertAdjacentHTML('beforeend', '<style>.pg>div>img,.pg>div>video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.pg>div::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 55%,rgba(0,0,0,.55));pointer-events:none}.pg>div>span{z-index:1;text-shadow:0 1px 5px rgba(0,0,0,.7)}</style>'); // pictures fill the tiles on profiles too
  const grid = document.getElementById('grid'); if (!grid) return;
  const slow = () => { const c = navigator.connection; return c && (c.saveData || ['slow-2g', '2g', '3g'].includes(c.effectiveType)); };
  const playing = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && e.intersectionRatio > .6 && !slow() && (playing.has(v) || playing.size < 4)) { if (!v.src) v.src = v.dataset.pv; playing.add(v); v.play().catch(() => {}); }
    else { playing.delete(v); v.pause(); }
  }), { threshold: [0, .6, 1] });
  const watch = () => grid.querySelectorAll('video[data-pv]').forEach(v => { if (!v._w) { v._w = 1; io.observe(v); } });
  new MutationObserver(watch).observe(grid, { childList: true }); watch();
  // if a small picture fails to load, show the video's first frame instead (only for videos stored in R2)
  document.addEventListener('error', e => {
    const i = e.target; if (!i || i.tagName !== 'IMG' || !i.dataset || !i.dataset.vid || i.dataset.fb) return;
    i.dataset.fb = '1'; const v = document.createElement('video'); v.src = i.dataset.vid + '#t=0.2'; v.muted = true; v.setAttribute('playsinline', ''); v.preload = 'metadata'; i.replaceWith(v);
  }, true);
})();
