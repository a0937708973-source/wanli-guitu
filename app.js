// Static paths are already complete in the HTML. Only the first visit draws them.
(() => {
  const map = document.querySelector('.atlas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!map || motion.matches || !('IntersectionObserver' in window)) return;

  const flights = [...map.querySelectorAll('.flight')].map(group => {
    const path = group.querySelector('.route');
    const tip = group.querySelector('.tip');
    return { path, tip, halo: group.querySelector('.underlay'),
             length: path.getTotalLength(), end: tip.getAttribute('transform') };
  });

  let frame, started = false;
  function finish() {
    cancelAnimationFrame(frame);
    observer.disconnect();
    for (const {path, tip, end, halo} of flights) {
      path.removeAttribute('stroke-dasharray');
      halo.removeAttribute('stroke-dasharray');
      tip.setAttribute('transform', end);
      tip.removeAttribute('opacity');
    }
    map.dataset.motion = 'complete';
    motion.removeEventListener?.('change', finish);
    window.removeEventListener('pagehide', finish);
    window.removeEventListener('beforeprint', finish);
  }

  function draw(fraction) {
    for (const {path, tip, length, halo} of flights) {
      const distance = length * fraction;
      path.setAttribute('stroke-dasharray', distance + ' ' + (length + 1));
      halo.setAttribute('stroke-dasharray', distance + ' ' + (length + 1));
      const a = path.getPointAtLength(Math.max(0, distance - 1));
      const b = path.getPointAtLength(distance);
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      tip.setAttribute('transform', 'translate(' + b.x + ' ' + b.y + ') rotate(' + angle + ')');
      tip.setAttribute('opacity', Math.min(1,distance / 16));
    }
  }

  const observer = new IntersectionObserver(entries => {
    if (started || !entries.some(e => e.isIntersecting && e.intersectionRatio >= .26)) return;
    started = true;
    observer.disconnect();
    map.dataset.motion = 'drawing';
    const start = performance.now();
    function step(now) {
      const elapsed = Math.min(1, Math.max(0,(now - start) / 1580));
      if (elapsed >= 1 || motion.matches) return finish();
      draw(elapsed * (2 - elapsed));
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }, {threshold: [.26]});
  motion.addEventListener?.('change', finish);
  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeprint', finish);
  draw(0);
  observer.observe(map);
})();

// The page is pre-rendered. Only selections and one-time emphasis need JS.
(() => {
  const timeline=document.querySelector('#timeline');
  const filter=timeline.querySelector('.year-filter');
  const ranges=filter.querySelectorAll('button');
  function showYears(range) {
    timeline.dataset.range=range;
    ranges.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.range===range)));
  }
  for (const button of ranges) button.addEventListener('click',()=>showYears(button.dataset.range));
  showYears('century');
  filter.hidden=false;

  const flow=document.querySelector('.flow');
  const reset=document.querySelector('#reset-flow'), text=document.querySelector('.readout output');
  const all=[...flow.querySelectorAll('.node,.band,.mark')];
  const def=text.textContent;
  let pinned=null;
  function illuminate(el){
    const chosen=el?.dataset||{};
    for (const item of all) {
      const d=item.dataset;
      const related=all.some(b=>b.classList.contains('band') && ['src','dst'].every(
        key=>(!chosen[key]||b.dataset[key]===chosen[key]) && (!d[key]||b.dataset[key]===d[key])));
      item.classList.toggle('dim', !!el && !related);
      item.classList.toggle('active', !!el && related);
      if(item.tagName==='BUTTON')item.setAttribute('aria-pressed',String(item===pinned));
    }
    text.textContent=el?el.getAttribute('aria-label'):def;
  }
  function select(el){
    if(el?.classList.contains('band')) el=all.find(i=>i.classList.contains('mark')&&i.dataset.src===el.dataset.src&&i.dataset.dst===el.dataset.dst);
    pinned=(pinned===el?null:el);
    illuminate(pinned);
  }
  for(const item of all){
    item.addEventListener('click',()=>select(item));
    item.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!pinned)illuminate(item)});
    item.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')illuminate(pinned)});
    item.addEventListener('focus',()=>{if(!pinned)illuminate(item)});
    item.addEventListener('blur',()=>illuminate(pinned));
  }
  reset.addEventListener('click',()=>select(null));
  flow.addEventListener('keydown',e=>{if(e.key==='Escape')select(null)});

  const chart=document.querySelector('#periods');
  const options=chart.querySelectorAll('[data-mode]'),pieces=chart.querySelectorAll('.stack button');
  const info=chart.querySelector('output');
  let message=info.textContent, selected=null;
  function describe(part){
    info.textContent=part?part.dataset.label:message;
    pieces.forEach(p=>p.classList.toggle('chosen',p===part));
  }
  options.forEach(button=>button.addEventListener('click',()=>{
    options.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    const count=button.dataset.mode==='count';
    chart.classList.toggle('count',count);
    message=count?'两条共用同一数量尺度，最大值为 25 起':'色块长度表示当期占比，数字为事件数';
    selected=null;
    describe(null);
  }));
  for (const part of pieces) {
    part.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')describe(part)});
    part.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')describe(selected)});
    part.addEventListener('focus',()=>describe(part));
    part.addEventListener('blur',()=>describe(selected));
    part.addEventListener('click',()=>{selected=part===selected?null:part;describe(selected)});
  }

  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const obs=new IntersectionObserver(entries=> {
      for (const entry of entries) if (entry.isIntersecting){
        entry.target.classList.add('seen');
        obs.unobserve(entry.target);
      }
    },{threshold:.25});
    document.querySelectorAll('.epoch,.ruler').forEach(el=>obs.observe(el));
  }
})();

