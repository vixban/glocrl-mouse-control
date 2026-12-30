const paths={
  refresh:'M20 9a8 8 0 0 0-13-4L3.5 8.5 M3.5 3.5v5H9 M4 15a8 8 0 0 0 13 4l3.5-3.5 M20.5 20.5v-5H15',
  minimize:'M5 12h14',maximize:'M5 5h14v14H5Z',close:'M5 5l14 14M19 5 5 19',
  activity:'M2 12h4l3.8-9 4.4 18 3.6-9H22',
  moon:'M20.6 14A9 9 0 0 1 10 3.4 8.9 8.9 0 1 0 20.6 14Z',
  sensor:'M8 4H5a1 1 0 0 0-1 1v3 M16 4h3a1 1 0 0 1 1 1v3 M4 16v3a1 1 0 0 0 1 1h3 M16 20h3a1 1 0 0 0 1-1v-3 M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M12 12h.05',
  sun:'M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19M7.4 12a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0',
  edit:'M15 5l4 4M4 20l4.6-.9L20.3 7.4a2 2 0 0 0 0-2.8l-.9-.9a2 2 0 0 0-2.8 0L4.9 15.4Z',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  orbit:'M8.5 8.4C-1 9-1 16 10 16.8m5.5-8.4C25 9 25 16 14 16.8M7.4 14l3 2.8-3 2.4 M12 4v9',
  reset:'M4 11a8 8 0 1 1 1.3 6M4 5v6h6',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink:'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6',
  pause:'M8 5v14M16 5v14',play:'M7 4v16l13-8Z',
  terminal:'M4 5l7 7-7 7m9-1h7',up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
  check:'m4 12 5 5L20 6',alert:'M12 8v5M12 16v.01M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0',
  stages:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4'
}
export function icon(el,key=el.dataset.icon){
  el.dataset.icon=key
  el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>'
}
export function decorate(){
  for(const el of document.querySelectorAll('[data-icon]'))icon(el)
  document.querySelector('.ticks').innerHTML='<i></i>'.repeat(17)
  const ticks=document.querySelector('.ticks-ring')
  for(let i=0;i<120;i++){
    const major=i%10===0,minor=i%5===0
    const node=document.createElementNS('http://www.w3.org/2000/svg','path')
    node.setAttribute('d','M220 17v'+(major?14:minor?10:6))
    node.setAttribute('stroke-width',major?1.9:1.1)
    node.setAttribute('transform','rotate('+i*3+' 220 220)')
    node.setAttribute('opacity',major?1:minor?.84:.55)
    ticks.appendChild(node)
  }
}
