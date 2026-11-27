import { Group, Tween } from '@tweenjs/tween.js';
import design from './design.json';
import * as garment0 from './wardrobe-hd-0.js';
import * as garment1 from './wardrobe-hd-1.js';
import * as garment2 from './wardrobe-hd-2.js';
import * as garment3 from './wardrobe-hd-3.js';
import * as garment4 from './wardrobe-hd-4.js';
import * as garment5 from './wardrobe-hd-5.js';
import * as garment6 from './wardrobe-hd-6.js';
const garmentArtwork=[garment0,garment1,garment2,garment3,garment4,garment5,garment6];
const imageUrl=encoded=>'data:image/webp;base64,'+encoded;

const canvas=document.querySelector('canvas');
const context=canvas.getContext('2d', {alpha:true});
const stage=document.querySelector('main');
const status=document.querySelector('#status');
const controls=document.querySelector('.controls');
const animation=new Group();
const phases={};
const progress=Array.from({length:28},(_,i)=>smooth(i/27));
const metrics={ready:false,selected:3,transitions:0,renders:0,frameGaps:[],activeTweens:0};
window.__wardrobeDiagnostics=metrics;
let selected=3;
let tween;
let raf=0;
let previousTime;
let frames;
let labels;

function smooth(t) { return t*t*(3-2*t); }

async function bitmap(url) {
  const response=await fetch(url);
  if(!response.ok) throw new Error('Unable to load '+url);
  return createImageBitmap(await response.blob());
}
async function poseBitmap(encoded) {
  const binary=atob(encoded);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return createImageBitmap(new Blob([bytes],{type:'image/webp'}));
}

function layout() {
  const widths=design.pieces.map((piece,i)=>piece.sideWidth+(piece.frontWidth-piece.sideWidth)*phases[i]);
  let cursor=803-(widths.reduce((sum,width)=>sum+width,0)+24)/2;
  return widths.map(width=>{
    const center=cursor+width/2;
    cursor+=width+4;
    return {center,width};
  });
}

function nearestFrame(phase) {
  let best=0;
  for(let i=1;i<progress.length;i++) if(Math.abs(progress[i]-phase)<Math.abs(progress[best]-phase)) best=i;
  return best;
}

function draw() {
  const scale=canvas.width/design.width;
  context.setTransform(scale,0,0,scale,0,0);
  context.clearRect(0,0,design.width,design.height);
  context.drawImage(labels[selected],design.rack.x,design.rack.y);
  for(const [i,placement] of layout().entries()) {
    const frame=frames[i][nearestFrame(phases[i])];
    const width=frame.width/2;
    context.drawImage(frame,design.rack.x+placement.center-width/2,design.rack.y+32,width,frame.height/2);
  }
  metrics.renders++;
}

function tick(time) {
  raf=0;
  if(previousTime!==undefined) {
    metrics.frameGaps.push(time-previousTime);
    if(metrics.frameGaps.length>600) metrics.frameGaps.shift();
  }
  previousTime=time;
  animation.update(time);
  metrics.activeTweens=animation.getAll().filter(item=>item.isPlaying()).length;
  draw();
  if(metrics.activeTweens) raf=requestAnimationFrame(tick);
  else previousTime=undefined;
}

function choose(index) {
  if(!metrics.ready || index===selected) return;
  const now=performance.now();
  animation.update(now);
  tween?.stop();
  animation.removeAll();
  selected=index;
  metrics.selected=index;
  metrics.transitions++;
  const destination=Object.fromEntries(design.pieces.map((_,i)=>[i,i===index?1:0]));
  tween=new Tween(phases,animation).to(destination,700).easing(smooth).start(now);
  for(const [i,button] of [...controls.children].entries()) button.setAttribute('aria-pressed',String(i===index));
  canvas.setAttribute('aria-label',design.pieces[index].name);
  if(!raf) raf=requestAnimationFrame(tick);
}

function point(event) {
  const bounds=canvas.getBoundingClientRect();
  return {x:(event.clientX-bounds.left)*design.width/bounds.width-design.rack.x,
    y:(event.clientY-bounds.top)*design.height/bounds.height-design.rack.y};
}

canvas.addEventListener('pointermove',event=>{
  if(!metrics.ready || event.pointerType==='touch') return;
  const {x,y}=point(event);
  if(y<32 || y>400) {canvas.style.cursor='default';return;}
  const boxes=layout();
  const index=boxes.findIndex(box=>Math.abs(x-box.center)<=box.width/2+2);
  canvas.style.cursor=index<0?'default':'pointer';
  if(index>=0) choose(index);
});

canvas.addEventListener('pointerdown',event=>{
  const {x,y}=point(event);
  const arrow=design.hotspots.find(box=>x>=box.x && x<=box.x+box.width && y>=box.y && y<=box.y+box.height);
  if(arrow) choose((selected+(arrow.name==='Next piece'?1:6))%7);
  else if(y>=32 && y<=400) {
    const index=layout().findIndex(box=>Math.abs(x-box.center)<=box.width/2+2);
    if(index>=0) choose(index);
  }
});

canvas.addEventListener('keydown',event=>{
  if(event.key==='ArrowRight' || event.key==='ArrowLeft') {
    event.preventDefault();
    choose((selected+(event.key==='ArrowRight'?1:6))%7);
  }
});

function resize() {
  const ratio=Math.max(1,Math.min(window.devicePixelRatio || 1,2));
  const width=Math.max(design.width,stage.clientWidth*ratio);
  canvas.width=Math.round(width);
  canvas.height=Math.round(width*design.height/design.width);
  context.imageSmoothingQuality='high';
  if(metrics.ready) draw();
}

new ResizeObserver(resize).observe(stage);

async function start() {
  for(let i=0;i<7;i++) {
    phases[i]=i===3?1:0;
    const button=document.createElement('button');
    button.textContent=design.pieces[i].name;
    button.type='button';
    button.setAttribute('aria-pressed',String(i===3));
    button.addEventListener('click',()=>choose(i));
    controls.append(button);
  }
  // Decode before accepting hover so playback never waits on an image request.
  [frames,labels]=await Promise.all([
    Promise.all(garmentArtwork.map(({motion})=>Promise.all(motion.map(poseBitmap)))),
    Promise.all(design.pieces.map((_,i)=>bitmap(`assets/labels-${i}.png`)))
  ]);
  metrics.ready=true;
  resize();
  canvas.dataset.ready='';
  canvas.setAttribute('aria-label',design.pieces[3].name);
}

start().catch(error=>{
  status.textContent='衣服素材加载失败，请重新载入。';
  metrics.error=error.message;
  console.error(error);
});



// Garment details for the wardrobe rack.
{
  const pieces = [
    ["silver-puffer","Silver Puffer","HOODED DOWN","A silver-grey hooded puffer with horizontal quilting and a full-length zip.",["Padded hood and stand collar","Horizontal quilted channels","Zip front and slanted pockets"]],
    ["burgundy-stripe","Burgundy Stripe","PINSTRIPE JERSEY","A burgundy long-sleeve jersey with fine horizontal stripes and a relaxed shape.",["Fine burgundy and dark stripes","Crew neckline","Long sleeves and a straight hem"]],
    ["striped-stars","Striped Stars","PRINTED JERSEY","A grey-and-white striped long sleeve with scattered dark stars.",["Small stars over horizontal stripes","Ribbed crew neckline","Long sleeves with matching stripes"]],
    ["forest-hybrid","Forest Hybrid","KNIT AND CANVAS","A forest-green jacket with ribbed knit sleeves, canvas panels and an asymmetric zip.",["Ribbed knit sleeves and contrast canvas panels","Asymmetric zip and fold-over collar","Angled front pockets and snap cuffs"]],
    ["black-harp","Antique Harp","GRAPHIC JERSEY","A washed black long-sleeve jersey with a tonal harp illustration and vintage lettering.",["Tonal harp print and ornate lettering","Washed black finish","Crew neckline and straight sleeves"]],
    ["star-hoodie","Star Zip Hoodie","PRINTED FLEECE","A grey zip hoodie with an all-over star pattern, ribbed cuffs and a split front pocket.",["All-over black star print","Full zip and hood","Split front pocket and ribbed cuffs"]],
    ["be-bold","Be Bold","GRAPHIC JERSEY","A heather-grey long sleeve with red Be Bold lettering and a tonal illustration.",["Red Be Bold lettering","Tonal front illustration","Crew neckline and long sleeves"]]
  ];
  const style = document.createElement('style');
  style.textContent = `
    .forest-detail { --ink:#171b16; --muted:#62685e; --line:#e3e6df; --pine:#22352a;
      position:fixed; inset:0; margin:auto; padding:0; border:1px solid #e0e3dd;
      width:min(84vw,1280px); height:min(88vh,790px); max-width:none; max-height:none;
      color:var(--ink); background:#fff; border-radius:3px; overflow:hidden;
      box-shadow:0 22px 80px #18241b29; font:14px/1.5 Arial,sans-serif; }
    .forest-detail[open] { display:grid; grid-template-rows:auto minmax(0,1fr);
      animation:forest-enter 190ms ease-out; }
    .forest-detail::backdrop { background:#232b2452; backdrop-filter:blur(5px); }
    @keyframes forest-enter { from { opacity:0; transform:translateY(9px) scale(.99); } }
    .forest-detail button { font:inherit; color:inherit; cursor:pointer; background:transparent; border:0; }
    .forest-detail button:focus-visible, .forest-detail summary:focus-visible { outline:2px solid #56715b; outline-offset:3px; }
    .forest-detail .forest-head { min-height:48px; padding:0 clamp(16px,2.4vw,35px); display:flex;
      align-items:center; justify-content:space-between; gap:10px; border-bottom:1px solid var(--line); }
    .forest-detail .forest-meta { color:var(--muted); font-size:10px; font-weight:700; letter-spacing:.12em; }
    .forest-detail .forest-close { display:flex; align-items:center; gap:10px; padding:6px 0 6px 8px; }
    .forest-detail .forest-close span { font-size:22px; line-height:1; }
    .forest-detail .forest-body { min-height:0; display:grid; grid-template-columns:1.14fr 1fr; }
    .forest-detail .forest-gallery { min-height:0; min-width:0; display:grid; grid-template-rows:minmax(0,1fr) auto;
      background:#fafbf8; border-right:1px solid var(--line); }
    .forest-detail .forest-stage { min-height:0; position:relative; overflow:hidden; display:grid; place-items:center; }
    .forest-detail .forest-stage img { height:90%; width:82%; object-fit:contain; user-select:none;
      transform:translateY(6%); transition:transform 220ms ease; }
    .forest-detail[data-view='detail'] .forest-stage img { transform:translate(-13%,37%) scale(2.2); }
    .forest-detail[data-zoom] .forest-stage img { transform:translateY(13%) scale(1.55); }
    .forest-detail[data-view='detail'][data-zoom] .forest-stage img { transform:translate(-20%,51%) scale(2.85); }
    .forest-detail .forest-zoom { position:absolute; bottom:13px; right:16px; padding:5px 10px;
      background:#fff; border:1px solid var(--line); border-radius:2px; font-size:12px; }
    .forest-detail .forest-views { display:flex; align-items:center; justify-content:center; gap:clamp(15px,3vw,42px);
      border-top:1px solid var(--line); padding:0 12px; background:#fff; }
    .forest-detail .forest-views button { padding:13px 2px 12px; font-size:12px; color:var(--muted); border-bottom:2px solid transparent; }
    .forest-detail .forest-views button[aria-pressed='true'] { border-color:var(--pine); color:var(--ink); font-weight:700; }
    .forest-detail .forest-info { min-width:0; overflow:auto; overscroll-behavior:contain; padding:clamp(18px,3vw,45px); }
    .forest-detail h1 { margin:3px 0 9px; font-size:clamp(28px,4.1vw,62px); line-height:1.04; letter-spacing:-.055em; font-weight:600; }
    .forest-detail .forest-description { margin:0; color:var(--muted); max-width:39ch; }
    .forest-detail .forest-fit { margin:clamp(16px,3vh,32px) 0 13px; padding:0; border:0; }
    .forest-detail legend { margin-bottom:8px; padding:0; font-size:12px; font-weight:700; }
    .forest-detail .forest-sizes { display:grid; grid-template-columns:repeat(4,1fr); gap:7px; }
    .forest-detail .forest-sizes button { min-height:37px; border:1px solid var(--line); font-size:12px; }
    .forest-detail .forest-sizes button[aria-pressed='true'], .forest-detail .forest-save { background:var(--pine); color:#fff; border-color:var(--pine); }
    .forest-detail .forest-save { width:100%; min-height:42px; font-size:13px; font-weight:700; }
    .forest-detail .forest-sizes button:hover, .forest-detail .forest-zoom:hover { border-color:#778b79; }
    .forest-detail .forest-save:hover { background:#354d3d; }
    .forest-detail .forest-note { margin:6px 0 13px; color:var(--muted); text-align:center; font-size:11px; }
    .forest-detail details { border-top:1px solid var(--line); padding:10px 0; font-size:12px; }
    .forest-detail summary { cursor:pointer; font-weight:700; }
    .forest-detail ul { margin:6px 0 0; padding-left:17px; color:var(--muted); }
    @media(max-width:620px) {
      .forest-detail { width:94vw; height:92dvh; }
      .forest-detail .forest-body { display:block; overflow:auto; }
      .forest-detail .forest-gallery { height:49dvh; min-height:230px; border-right:0; border-bottom:1px solid var(--line); }
      .forest-detail .forest-info { overflow:visible; }
    }
    @media(prefers-reduced-motion:reduce) {
      .forest-detail[open], .forest-detail .forest-stage img { animation:none; transition:none; }
    }
  `;
  document.head.append(style);

  const dialog = document.createElement('dialog');
  dialog.className = 'forest-detail';
  dialog.setAttribute('aria-labelledby','forest-title');
  dialog.innerHTML = `
    <header class="forest-head">
      <div class="forest-meta">2026 AUTUMN/WINTER COLLECTION · PIECE 04 / 07</div>
      <form method="dialog"><button class="forest-close" autofocus>Close <span aria-hidden="true">×</span></button></form>
    </header>
    <div class="forest-body">
      <section class="forest-gallery" aria-label="Garment views">
        <div class="forest-stage">
          <img draggable="false" alt="">
          <button type="button" class="forest-zoom" aria-pressed="false">Zoom +</button>
        </div>
        <div class="forest-views" role="group" aria-label="Select a view">
          <button type="button" data-view="front">Front</button>
          <button type="button" data-view="side">Side</button>
          <button type="button" data-view="detail">Detail</button>
        </div>
      </section>
      <section class="forest-info" aria-label="Garment information">
        <div class="forest-meta">KNIT AND CANVAS</div>
        <h1 id="forest-title">Forest Hybrid</h1>
        <p class="forest-description">A forest-green jacket with ribbed knit sleeves, canvas panels and an asymmetric zip.</p>
        <fieldset class="forest-fit">
          <legend>Preferred size</legend>
          <div class="forest-sizes">
            <button type="button" data-size="S">S</button><button type="button" data-size="M">M</button>
            <button type="button" data-size="L">L</button><button type="button" data-size="XL">XL</button>
          </div>
        </fieldset>
        <button type="button" class="forest-save">Save piece +</button>
        <p class="forest-note" role="status">Saved to this browser.</p>
        <details open><summary>Design details</summary>
          <ul><li>Ribbed knit sleeves and contrast canvas panels</li><li>Asymmetric zip and fold-over collar</li><li>Angled front pockets and snap cuffs</li></ul>
        </details>
      </section>
    </div>
  `;
  document.body.append(dialog);

  const galleryImage = dialog.querySelector('img');
  const zoomButton = dialog.querySelector('.forest-zoom');
  const viewButtons = [...dialog.querySelectorAll('[data-view]')];
  const sizeButtons = [...dialog.querySelectorAll('[data-size]')];
  const saveButton = dialog.querySelector('.forest-save');
  const note = dialog.querySelector('.forest-note');
  const collection = dialog.querySelector('.forest-head .forest-meta');
  const category = dialog.querySelector('.forest-info .forest-meta');
  const heading = dialog.querySelector('h1');
  const description = dialog.querySelector('.forest-description');
  const details = [...dialog.querySelectorAll('li')];
  const viewLabels = { front: 'Front view', side: 'Side view', detail: 'Detail view' };
  let pieceIndex;
  let saveKey;
  let savedSize;
  let size;

  function updateSize() {
    for (const button of sizeButtons) button.setAttribute('aria-pressed', String(button.dataset.size === size));
    saveButton.textContent = savedSize === size ? 'Saved ✓' : 'Save piece +';
    note.textContent = savedSize === size ? 'Saved to this browser · Size ' + size : 'Saved locally when you choose Save piece.';
  }
  function updateZoom(enabled) {
    dialog.toggleAttribute('data-zoom', enabled);
    zoomButton.setAttribute('aria-pressed', String(enabled));
    zoomButton.textContent = enabled ? 'Zoom −' : 'Zoom +';
  }
  function showView(view) {
    dialog.dataset.view = view;
    const photo = view === 'side' ? 'side' : 'front';
    galleryImage.src = imageUrl(garmentArtwork[pieceIndex].detail[photo]);
    galleryImage.alt = viewLabels[view] + ' of ' + pieces[pieceIndex][1];
    for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    updateZoom(false);
  }
  function openPiece(index) {
    if (dialog.open || !pieces[index]) return;
    pieceIndex = index;
    const [id, name, type, copy, bullets] = pieces[index];
    collection.textContent = '2026 AUTUMN/WINTER COLLECTION · PIECE ' + String(index + 1).padStart(2, '0') + ' / 07';
    category.textContent = type;
    heading.textContent = name;
    description.textContent = copy;
    details.forEach((item, i) => { item.textContent = bullets[i]; });
    saveKey = 'closet:' + id + ':size';
    savedSize = null;
    try { savedSize = localStorage.getItem(saveKey); } catch {}
    size = sizeButtons.some(button => button.dataset.size === savedSize) ? savedSize : 'M';
    showView('front');
    updateSize();
    dialog.querySelector('.forest-info').scrollTop = 0;
    dialog.querySelector('.forest-body').scrollTop = 0;
    dialog.showModal();
  }
  for (const button of viewButtons) button.addEventListener('click', () => showView(button.dataset.view));
  for (const button of sizeButtons) button.addEventListener('click', () => { size = button.dataset.size; updateSize(); });
  zoomButton.addEventListener('click', () => updateZoom(!dialog.hasAttribute('data-zoom')));
  saveButton.addEventListener('click', () => {
    try {
      localStorage.setItem(saveKey, size);
      savedSize = size;
      updateSize();
    } catch { note.textContent = 'Browser storage is unavailable in this preview.'; }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  function garmentAt(x, y) {
    if (y < 32 || y > 400) return -1;
    return layout().findIndex(box => Math.abs(x - box.center) <= box.width / 2 + 2);
  }

  let pressedGarment = null;
  canvas.addEventListener('pointerdown', event => {
    if (!metrics.ready || !event.isPrimary || event.button !== 0) return;
    const { x, y } = point(event);
    pressedGarment = { index: garmentAt(x, y), x, y };
  }, true);
  canvas.addEventListener('pointercancel', () => { pressedGarment = null; });
  canvas.addEventListener('click', event => {
    if (!metrics.ready || event.detail === 0) return;
    const { x, y } = point(event);
    const press = pressedGarment;
    pressedGarment = null;
    const index = press && Math.hypot(x - press.x, y - press.y) < 24 ? press.index : garmentAt(x, y);
    if (index >= 0) openPiece(index);
    else if (x >= 1299 && x <= 1612 && y >= 500 && y <= 592) openPiece(selected);
  });
  canvas.addEventListener('keydown', event => {
    if (!metrics.ready || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) openPiece(selected);
  });
  controls.addEventListener('click', event => {
    const index = Array.from(controls.children).indexOf(event.target);
    if (metrics.ready && index >= 0) openPiece(index);
  });
}
