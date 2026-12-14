const B=window.AP_BUILDINGS||[], ROOT=window.AP_ROOT||'', IMG=p=>p?ROOT+'/assets/img/'+p:'', LINK=p=>p?(/^https?:/.test(p)?p:ROOT+'/'+p):'', RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches, $=id=>document.getElementById(id);
const card=$('card'), main=$('main');
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function highlight(id){
  $('list').querySelectorAll('[data-id]').forEach(row=>{
    if(row.dataset.id===id)row.setAttribute('aria-current','true');
    else row.removeAttribute('aria-current');
  });
}
function cardGallery(b) {
  const media = [];
  if (b.photo) media.push({...b.photo, type: 'Photo'});
  const drawings = b.thumbs?.length ? b.thumbs : b.sketch ? [b.sketch] : [];
  for (const path of drawings) {
    const project = b.kind === 'project';
    const alt = path === b.sketch && b.image_alt ? b.image_alt : b.name + ' · ' + path.split('/').pop().split('.')[0].replaceAll('-', ' ');
    media.push({path, alt, type: project ? 'Portfolio image' : 'Episode artwork',
      credit: project ? 'Laszlo Andrasi’s portfolio · ' + b.firm : 'Architect’s Palette'});
  }
  return media;
}
function cardFigure(image) {
  const credit = image.source ? `<a href="${esc(LINK(image.source))}" target="_blank" rel="noopener">${esc(image.credit)}</a>` : esc(image.credit);
  const license = image.license_url ? `<a href="${esc(image.license_url)}" target="_blank" rel="noopener">${esc(image.license)}</a>` : esc(image.license || '');
  return `<img class="card-photo" src="${esc(IMG(image.path))}" alt="${esc(image.alt)}">
    <figcaption>${image.caption ? esc(image.caption) + ' ' : ''}${image.type}: ${credit}${license ? ' · ' + license : ''}</figcaption>`;
}
function open(b){
  highlight(b.id);
  const current=$('list').querySelector('[aria-current]');
  if(current){
    const panel=current.closest('.city-index');
    const row=current.getBoundingClientRect(), bounds=panel.getBoundingClientRect();
    if(row.top<bounds.top||row.bottom>bounds.bottom)panel.scrollTop+=row.top-bounds.top-24;
  }
  const images = cardGallery(b);
  const firm = b.firm ? `Firm · ${esc(b.firm)}${b.role ? ' · ' + esc(b.role) : ''}` : '';
  const byline = firm || (b.architect ? 'Original architect · ' + esc(b.architect) : esc(b.story || ''));
  const url = b.project_url || b.post;
  const linkLabel = b.link_label || (b.post ? 'Read the building story' : 'View project');
  card.innerHTML = `<div class="card-heading"><h2 id="card-title">${esc(b.name)}</h2><button type="button" class="x" aria-label="Close card">×</button></div>
    <div class="card-body">
      ${images.length ? `<figure class="card-figure">${cardFigure(images[0])}</figure>` : ''}
      <p class="card-byline">${byline}</p><p>${esc(b.summary)}</p>
      ${b.location_note ? `<p class="map-location-note">${esc(b.location_note)}</p>` : ''}
      ${images.length > 1 ? `<div class="card-thumbs" role="group" aria-label="Project images">${images.map((img, index) =>
        `<button type="button" aria-pressed="${index === 0}" aria-label="${esc(img.alt)}"><img alt="" src="${esc(IMG(img.path))}"></button>`).join('')}</div>` : ''}
      ${b.video ? `<a class="card-video" href="${esc(LINK(b.video))}" target="_blank" rel="noopener">Watch the video essay</a>` : ''}
    </div>
    ${url ? `<a class="card-link" href="${esc(LINK(url))}" target="_blank" rel="noopener">${esc(linkLabel)} <span aria-hidden="true">↗</span></a>` : ''}`;
  card.classList.add('open');main.classList.add('has-card');
  card.querySelector('.x').onclick=closeCard;
  const thumbnails = card.querySelectorAll('.card-thumbs button');
  thumbnails.forEach((button, index) => button.onclick = () => {
    card.querySelector('.card-figure').innerHTML = cardFigure(images[index]);
    thumbnails.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  });
  card.querySelector('.x').focus({preventScroll:true});
}
let map=null;
let kind='all';
let visible=B;
let updateMap=()=>{};
const locationSelect=$('map-location');
function goTo(b){
  if(map)map.flyTo({center:[b.lng,b.lat],zoom:b.zoom??(b.kind==='project'?15:17),duration:RM?0:750});
}
function boundsFor(items){
  const bounds=new maplibregl.LngLatBounds();
  items.forEach(b=>bounds.extend([b.lng,b.lat]));
  return bounds;
}
const globeCenter=[-76,29];
function globeZoom(latitude=globeCenter[1]){
  const {clientWidth,clientHeight}=$('map');
  // Convert the desired screen radius to MapLibre's latitude-dependent world scale.
  const radius=Math.min(clientWidth,clientHeight)*.42;
  const distance=clientHeight*1.5;
  const scale=radius/(1-radius/distance);
  return Math.log2(scale*2*Math.PI*Math.cos(latitude*Math.PI/180)/512);
}
function showGlobe(duration=RM?0:900){
  map.easeTo({center:globeCenter,zoom:globeZoom(),bearing:0,pitch:0,duration});
}
function fitTo(items,duration=RM?0:650){
  if(!map||!items.length)return;
  if(items.length===1){goTo(items[0]);return}
  const bounds=boundsFor(items);
  if(bounds.getEast()-bounds.getWest()>100){showGlobe(duration);return}
  map.fitBounds(bounds,{padding:48,maxZoom:14.6,duration});
}
function refresh(){
  const matching=B.filter(b=>kind==='all'||b.kind===kind);
  const regions=[...new Set(matching.map(b=>b.region))].sort();
  const selected=locationSelect.value;
  locationSelect.replaceChildren(new Option('All locations',''),...regions.map(r=>new Option(r,r)));
  locationSelect.value=regions.includes(selected)?selected:'';
  visible=matching.filter(b=>!locationSelect.value||b.region===locationSelect.value);
  const cities=[...new Set(visible.map(b=>b.city))].sort();
  $('list').innerHTML=cities.map(city=>{
    const items=visible.filter(b=>b.city===city);
    const rows=items.map(b=>`<button class="index-work" data-id="${esc(b.id)}"><i class="dot-${esc(b.kind)}" aria-hidden="true"></i>${esc(b.name)}</button>`).join('');
    return `<section class="city-group"><h3>${esc(city)}</h3>${rows}</section>`;
  }).join('');
  const kinds=new Set(visible.map(b=>b.kind));
  $('legend').innerHTML=[['video','','Video essay'],['project','k','Project'],['site','s','Site']].filter(([k])=>kinds.has(k)).map(([,c,label])=>`<i class="${c}"></i>${label}`).join(' &nbsp; ');
  closeCard();
  updateMap();
  fitTo(visible);
}
$('list').addEventListener('click',event=>{
  const item=event.target.closest('[data-id]');
  if(!item)return;
  const building=visible.find(b=>b.id===item.dataset.id);
  view(false);
  goTo(building);open(building);
});
const buttons=document.querySelectorAll('.map-kinds button');
buttons.forEach(btn=>btn.onclick=()=>{
  kind=btn.dataset.kind;
  buttons.forEach(b=>b.setAttribute('aria-pressed',b===btn));
  locationSelect.value='';
  refresh();
});
locationSelect.onchange=refresh;
refresh();
function view(showIndex){
  main.classList.toggle('index-open',showIndex);
  $('index-switch').setAttribute('aria-expanded',String(showIndex));
}
$('index-switch').onclick=()=>view(!main.classList.contains('index-open'));
function closeCard(){card.classList.remove('open');main.classList.remove('has-card');highlight(null)}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCard()});
const COLORS={video:['#f88379','#c4493e'],site:['#fbd0cb','#c4493e'],project:['#008b83','#006961']};
try{
  map=new maplibregl.Map({container:'map',center:globeCenter,zoom:globeZoom(),minZoom:-2,attributionControl:{compact:true},cooperativeGestures:!!window.AP_COOP});
  let overviewZoom=globeZoom();
  map.on('resize',()=>{
    const newZoom=globeZoom();
    const latitude=map.getCenter().lat;
    const previousZoom=globeZoom(latitude)+overviewZoom-newZoom;
    overviewZoom=newZoom;
    if(Math.abs(map.getZoom()-previousZoom)<.05)map.setZoom(globeZoom(latitude));
  });
  // Read the WebGL buffer during paint; keeping it alive between frames slows normal panning.
  window.AP_captureMapFrame = () => new Promise(resolve => {
    map.once('render', () => {
      try { resolve(map.getCanvas().toDataURL('image/png')); }
      catch { resolve(null); }
    });
    map.triggerRepaint();
  });
  // Keep the world view free of lettering. Bring cities and street names back in stages.
  map.setStyle('https://tiles.openfreemap.org/styles/positron',{transformStyle:(_previous,style)=>{
    const thresholds={label_city:7,label_city_capital:7,label_town:11,'highway-name-major':14,'highway-name-minor':16};
    const layers=style.layers.flatMap(layer=>{
      if(layer.type!=='symbol')return [layer];
      const threshold=thresholds[layer.id];
      return threshold===undefined?[]:[{...layer,minzoom:Math.max(layer.minzoom||0,threshold)}];
    });
    // Dissolve the dotted atlas into the detailed street map as the camera approaches.
    const fade=['interpolate',['linear'],['zoom'],2.8,1,4.4,0];
    layers.push(
      {id:'globe-paper',type:'background',maxzoom:4.4,paint:{'background-color':'#fffefa','background-opacity':fade}},
      {id:'land-dots',type:'circle',source:'land-dots',maxzoom:4.4,paint:{
        'circle-color':'#111111','circle-opacity':fade,
        'circle-radius':['interpolate',['linear'],['zoom'],-1,.9,1,1.6,2,2.1,3,2.5,4.4,3]
      }}
    );
    const sources={...style.sources,'land-dots':{type:'geojson',data:ROOT+'/assets/map/land-dots.geojson'}};
    return {...style,projection:{type:'globe'},sources,layers};
  }});
  map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
  const reset=document.createElement('button');
  reset.type='button';
  reset.className='reset-globe';
  reset.title='Return to globe';
  reset.setAttribute('aria-label',reset.title);
  reset.innerHTML='<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="10" cy="10" r="8"/><ellipse cx="10" cy="10" rx="3.6" ry="8"/><path d="M2 10h16"/></svg>';
  reset.onclick=()=>{closeCard();showGlobe()};
  $('map').querySelector('.maplibregl-ctrl-zoom-in').parentElement.append(reset);
  const cityZoom=12, outlineZoom=15.5;
  const pins={}, outlined={}, cities=new Map();
  function marker(label,kind,location,action){
    const el=document.createElement('button');
    el.type='button';
    el.className='pin '+kind;
    el.setAttribute('role','button');
    el.title=label;
    el.onclick=action;
    new maplibregl.Marker({element:el,anchor:'center'}).setLngLat(location).addTo(map);
    el.setAttribute('aria-label',label);
    return el;
  }
  B.forEach(b=>{
    pins[b.id]=marker(b.name,b.kind,[b.lng,b.lat],()=>{goTo(b);open(b)});
    const city=b.city||b.region||b.name;
    if(!cities.has(city))cities.set(city,[]);
    cities.get(city).push(b);
  });
  // At world scale, nearby cities share a target. A pair of dots indicates both kinds of work.
  const groups=[];
  function addGroup(projects,splitZoom){
    const group={projects,splitZoom};
    group.el=marker('','city',boundsFor(projects).getCenter(),()=>fitTo(group.active));
    groups.push(group);
  }
  const regions=[];
  for(const projects of cities.values()){
    const center=boundsFor(projects).getCenter();
    const region=regions.find(r=>r.center.distanceTo(center)<250000);
    if(region)region.projects.push(...projects);
    else regions.push({center,projects:[...projects]});
  }
  for(const {projects} of regions){
    if(new Set(projects.map(b=>b.city)).size>1)addGroup(projects,6.5);
  }
  for(const projects of cities.values()){
    if(projects.length>1)addGroup(projects,cityZoom);
  }
  fitTo(visible,0);

  // Pick the map's own building shape for a point: prefer the polygon that contains it,
  // then stitch back together pieces that were cut apart at map-tile edges.
  const TE=360/Math.pow(2,14);
  function onTileEdge(lng,lat){
    const x=(lng+180)/TE, fx=Math.abs(x-Math.round(x));
    const r=lat*Math.PI/180, y=(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*Math.pow(2,14), fy=Math.abs(y-Math.round(y));
    return fx<1e-3||fy<1e-3;
  }
  function inRing(pt,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
  function touches(p,q){
    for(const a of p[0])for(const b of q[0])
      if(Math.abs(a[0]-b[0])<1.5e-5&&Math.abs(a[1]-b[1])<1.5e-5&&onTileEdge(a[0],a[1]))return true;
    return false;
  }
  function pickBuilding(b){
    const pt=map.project([b.lng,b.lat]),R=60;
    const feats=map.queryRenderedFeatures([[pt.x-R,pt.y-R],[pt.x+R,pt.y+R]]).filter(f=>f.sourceLayer==='building'&&f.geometry&&/Polygon/.test(f.geometry.type));
    const polys=[];feats.forEach(f=>{const g=f.geometry;(g.type==='Polygon'?[g.coordinates]:g.coordinates).forEach(c=>polys.push(c))});
    let best=null,bs=1e9;
    polys.forEach(p=>{
      let sc;
      if(inRing([b.lng,b.lat],p[0]))sc=0;
      else{sc=1e9;p[0].forEach(v=>{const q=map.project(v);sc=Math.min(sc,Math.hypot(q.x-pt.x,q.y-pt.y))})}
      if(sc<bs){bs=sc;best=p}
    });
    if(!best||bs>40)return null;
    const set=[best];let grew=true;
    while(grew){grew=false;polys.forEach(p=>{if(!set.includes(p)&&set.some(q=>touches(p,q))){set.push(p);grew=true}})}
    return {type:'MultiPolygon',coordinates:set};
  }

  function addOutline(b,geom){
    const id='o-'+b.id,[fill,line]=COLORS[b.kind]||COLORS.video;
    map.addSource(id,{type:'geojson',data:{type:'Feature',properties:{},geometry:geom}});
    map.addLayer({id:id+'-f',minzoom:outlineZoom,type:'fill',source:id,paint:{'fill-color':fill,'fill-opacity':0.85}});
    const stroke={'line-color':line,'line-width':2};
    if(b.kind==='site')stroke['line-dasharray']=[2,2];
    map.addLayer({id:id+'-l',minzoom:outlineZoom,type:'line',source:id,paint:stroke});
    map.on('click',id+'-f',()=>open(b));
    map.on('mouseenter',id+'-f',()=>map.getCanvas().style.cursor='pointer');
    map.on('mouseleave',id+'-f',()=>map.getCanvas().style.cursor='');
    outlined[b.id]=true;
  }
  function syncDots(){
    const z=map.getZoom();
    const clustered=new Set();
    groups.forEach(group=>{
      const show=z<group.splitZoom&&group.enabled&&!clustered.has(group.active[0].id);
      group.el.hidden=!show;
      if(show)group.active.forEach(b=>clustered.add(b.id));
    });
    B.forEach(b=>{
      pins[b.id].hidden=!visible.includes(b)||clustered.has(b.id)||Boolean(outlined[b.id]&&z>=outlineZoom);
    });
  }
  updateMap=()=>{
    groups.forEach(group=>{
      group.active=group.projects.filter(b=>visible.includes(b));
      const names=[...new Set(group.active.map(b=>b.city))];
      group.enabled=group.splitZoom===cityZoom?group.active.length>1:names.length>1;
      const label=names.join(', ')+' · '+group.active.length+' works';
      group.el.title=label;
      group.el.setAttribute('aria-label',label);
      group.el.classList.toggle('project',group.active.length>0&&group.active.every(b=>b.kind==='project'));
      group.el.classList.toggle('mixed',new Set(group.active.map(b=>b.kind)).size>1);
    });
    B.filter(b=>outlined[b.id]).forEach(b=>{
      const visibility=visible.includes(b)?'visible':'none';
      for(const suffix of ['-f','-l'])map.setLayoutProperty('o-'+b.id+suffix,'visibility',visibility);
    });
    syncDots();
  };
  function syncOutlines(){
    visible.forEach(b=>{
      if(!outlined[b.id]){
        if(b.footprint){
          const geometry=Array.isArray(b.footprint)?{type:'Polygon',coordinates:b.footprint}:b.footprint;
          addOutline(b,geometry);
        }
        else if(b.kind!=='project'&&map.getZoom()>=outlineZoom){
          // Use the map's own building shape if it is loaded at this spot.
          const g=pickBuilding(b);
          if(g) addOutline(b,g);
        }
      }
    });
    syncDots();
  }
  updateMap();
  map.on('zoom',syncDots);
  map.on('load',syncOutlines);
  map.on('idle',syncOutlines);
  map.on('error',e=>{ if(!map.getStyle()&&!e.tile) view(true) });
}catch(e){view(true)}
if(typeof maplibregl==='undefined') view(true);
