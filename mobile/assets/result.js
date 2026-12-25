// Evaluated in the main frame only. No cookies, storage, frames or network.
(() => {
  const page = '__PAGE__'
  if (window !== window.top || document.visibilityState !== 'visible' ||
      location.href !== page || !document.body) return ''
  const visible = (node, box) => {
    if (!box.width || !box.height || box.left < 0 || box.top < 0 ||
        box.right > innerWidth || box.bottom > innerHeight) return false
    for (let e = node; e; e = e.parentElement || e.getRootNode().host) {
      const css = getComputedStyle(e)
      if (css.visibility !== 'visible' || +css.opacity < 0.95 ||
          css.display === 'none' || css.filter !== 'none') return false
    }
    const x=box.x+box.width/2, y=box.y+box.height/2
    let top = document.elementFromPoint(x,y)
    for(let depth=0;depth<5 && top?.shadowRoot;depth++){
      const hit=top.shadowRoot.elementFromPoint(x,y)
      if(!hit || hit===top)break
      top=hit
    }
    if (top && node.contains(top)) return true
    // A non-interactive HUD may be painted above the hit target.
    // Only accept it when Chromium independently verifies visibility.
    if (getComputedStyle(node).pointerEvents !== 'none' ||
        !('isVisible' in IntersectionObserverEntry.prototype)) return false
    const key = Symbol.for('magdurs.visibleHud')
    if (!window[key]) {
      const seen = new WeakMap()
      const observer = new IntersectionObserver(entries=>{
        for (const item of entries) seen.set(item.target,item.isVisible && item.intersectionRatio===1)
      },{trackVisibility:true,delay:150,threshold:1})
      window[key]={seen,observer}
    }
    const {seen,observer}=window[key]
    if(!seen.has(node)){
      seen.set(node,false)
      observer.observe(node)
    }
    return seen.get(node)===true
  }
  if (location.hostname === 'www.nytimes.com') {
    const tiles = [...document.querySelectorAll('div[data-state]')]
      .filter(t => /^(empty|tbd|absent|present|correct)$/.test(t.dataset.state))
    if (tiles.length !== 30) return ''
    for (let n=0; n<6; ++n) {
      const row = tiles.slice(n*5,n*5+5)
      if (!row.every(t => visible(t,t.getBoundingClientRect()) &&
        /^(absent|present|correct)$/.test(t.dataset.state))) return ''
      if (row.every(t => t.dataset.state === 'correct')) return (n+1)+'/6'
    }
    return 'X/6'
  }
  const krill = location.hostname === 'krillion.io'
  const tr = location.hostname === 'wordleturkce.bundle.app'
  if (!tr && !krill && location.hostname !== 'fevkaladle.com') return ''
  // Only the default palette of the painted Turkish board is supported.
  // Do not inspect guesses, letter values, attributes or stored state.
  if (tr) {
    const app = document.querySelector('game-app')
    if (app) {
      const rows = [...(app.shadowRoot?.querySelectorAll('game-row') || [])]
      if (rows.length !== 6) return ''
      const green = 'rgb(61, 143, 70)'
      const palette = [green,'rgb(120, 124, 126)','rgb(240, 193, 5)']
      for (const [n,row] of rows.entries()) {
        const tiles = [...(row.shadowRoot?.querySelectorAll('game-tile') || [])]
        if (tiles.length !== 5) return ''
        let solved = true
        for (const tile of tiles) {
          const face = tile.shadowRoot?.querySelector('.tile')
          if (!face) return ''
          const box = face.getBoundingClientRect()
          if (!visible(face, box)) return ''
          const color = getComputedStyle(face).backgroundColor
          if (!palette.includes(color)) return ''
          if (color !== green) solved = false
        }
        if (solved) return (n+1)+'/6'
      }
      return 'X/6'
    }
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const parts = []
  for (let t; (t=walker.nextNode());) {
    const line = t.textContent.trim()
    if (!line || line.length>60 || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(t.parentElement.tagName)) continue
    const range=document.createRange()
    range.selectNodeContents(t)
    if (visible(t.parentElement,range.getBoundingClientRect())) {
      const upper=line.toLocaleUpperCase('tr-TR')
      parts.push(!krill && !tr && /^(DERİNLİK|PUAN|SORU 7 \/ 7)$/.test(upper) ? upper : line)
    }
  }
  const text=parts.join('\n')
  if (tr) {
    if (!parts.some(s=>/^Paylaş$/i.test(s))) return ''
    const hits=text.match(/(?:^|\s)[1-6X]\/6(?=\s|$)/g)
    return hits?.length===1 ? hits[0].trim() : ''
  }
  if (krill ? !parts.includes('DIVE COMPLETE') :
    !parts.some(s=>/^Sonuçlar$/i.test(s)) || !/SORU\s+7\s*\/\s*7/.test(text)) return ''
  const matches=[...text.matchAll(krill ? /^DEPTH\s+(\d{1,4}|\d[,.]\d{3})\s*m$/gm :
    /^DERİNLİK\s+(\d{1,4}|\d[,.]\d{3})\s*m$/gm)]
  const pts=[...text.matchAll(krill ? /^SCORE\s+(\d{1,3})$/gm : /^PUAN\s+(\d{1,3})$/gm)]
  if (matches.length!==1 || pts.length!==1) return ''
  const meters=Number(matches[0][1].replace(/[,.]/g,''))
  return meters<=7000 && meters===10*Number(pts[0][1]) ? meters+' m' : ''
})()

