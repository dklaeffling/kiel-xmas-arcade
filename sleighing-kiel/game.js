(() => {
  const canvas = document.getElementById('runner-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 960, H = 540, GROUND = 430, WORLD = 3350;
  const keys = new Set();
  const gifts = [420, 775, 1210, 1795, 2450];
  const obstacles = [
    { x: 600, w: 58, h: 38, kind: 'snowbank' }, { x: 1015, w: 48, h: 54, kind: 'snowman' },
    { x: 1450, w: 70, h: 42, kind: 'snowbank' }, { x: 1960, w: 48, h: 54, kind: 'snowman' },
    { x: 2340, w: 64, h: 39, kind: 'snowbank' }, { x: 2780, w: 48, h: 54, kind: 'snowman' }
  ];
  let player = { x: 72, y: GROUND - 56, vy: 0, speed: 0, w: 37, h: 56, grounded: true };
  let camera = 0, collected = [], state = 'ready', lastTime = 0, hitCooldown = 0;
  const giftLabel = document.getElementById('gift-count');
  const distLabel = document.getElementById('distance-count');
  const message = document.getElementById('runner-message');
  const result = document.getElementById('runner-result');

  function reset() {
    player = { x: 72, y: GROUND - 56, vy: 0, speed: 0, w: 37, h: 56, grounded: true };
    camera = 0; collected = []; state = 'playing'; hitCooldown = 0; lastTime = 0;
    result.hidden = true; message.textContent = 'The harbor is snowy. The tree is… not small.';
    updateHud(); requestAnimationFrame(loop);
  }
  function updateHud() {
    giftLabel.textContent = `PRESENTS ${collected.length} / ${gifts.length}`;
    const left = Math.max(0, Math.ceil((WORLD - player.x) / 100));
    distLabel.textContent = left < 6 ? 'INSTITUTE AHEAD' : `${left} SNOWY STREETS LEFT`;
  }
  function finish() {
    state = 'won'; result.hidden = false;
    document.getElementById('result-copy').textContent = `The tree made it to the main hall, along with ${collected.length} of ${gifts.length} presents. The Institute’s Christmas party can begin.`;
    document.getElementById('result-title').textContent = collected.length === gifts.length ? 'Tree and presents delivered!' : 'Tree delivered!';
    if (window.ArcadeAudio) window.ArcadeAudio.play('bell');
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
  function drawPine(x, base, size, color='#25604f') {
    rect(x-size*.12,base-size*.32,size*.24,size*.32,'#75513c');
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,base-size);ctx.lineTo(x-size*.42,base-size*.35);ctx.lineTo(x+size*.42,base-size*.35);ctx.fill();
    ctx.beginPath();ctx.moveTo(x,base-size*.72);ctx.lineTo(x-size*.52,base-size*.08);ctx.lineTo(x+size*.52,base-size*.08);ctx.fill();
    rect(x-2,base-size*.82,4,4,'#ffd26f');rect(x-size*.24,base-size*.43,5,5,'#e75a58');rect(x+size*.15,base-size*.22,5,5,'#ffd26f');
  }
  function drawBuilding(x, scale=1) {
    const y=GROUND-127*scale, w=150*scale, h=127*scale;
    rect(x-8*scale,y-11*scale,w+16*scale,12*scale,'#c95655');rect(x,y,w,h,'#e8d7ae');
    for(let i=0;i<4;i++){rect(x+(16+i*31)*scale,y+20*scale,18*scale,23*scale,'#ffc96d');rect(x+(16+i*31)*scale,y+55*scale,18*scale,23*scale,'#ffc96d');}
    rect(x+60*scale,y+87*scale,31*scale,40*scale,'#304c69');rect(x+66*scale,y+93*scale,19*scale,34*scale,'#ffc96d');
    ctx.fillStyle='#f9f7ed';ctx.font=`bold ${9*scale}px monospace`;ctx.textAlign='center';ctx.fillText('INSTITUTE',x+w/2,y+12*scale);
  }
  function drawBackground(cam) {
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#1c2c4d');sky.addColorStop(.6,'#6d9db0');sky.addColorStop(1,'#deedf0');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#fff0bf';ctx.beginPath();ctx.arc(765-cam*.035,82,30,0,Math.PI*2);ctx.fill();
    for(let i=0;i<28;i++){const sx=((i*157-cam*.08)%W+W)%W,sy=25+(i*53)%175;rect(sx,sy,3,3,'rgba(255,255,255,.78)');}
    // Distant rooftops and the Kiel waterfront.
    rect(0,292,W,58,'#42697e');rect(0,350,W,82,'#2d5972');
    for(let i=0;i<14;i++){const x=((i*112-cam*.22)%W+W)%W;rect(x,235+(i%3)*12,72,115,'#244750');rect(x+12,250+(i%3)*12,7,10,'#ffd27d');rect(x+40,274+(i%3)*12,7,10,'#ffd27d');}
    // Harbor ferry.
    const ferryX=300-cam*.12;rect(ferryX,309,130,26,'#f6eee0');rect(ferryX+20,289,86,21,'#d8e8e5');rect(ferryX+38,294,14,9,'#6c94a5');rect(ferryX+60,294,14,9,'#6c94a5');
    for(let i=0;i<7;i++){let x=((i*190-cam*.38)%W+W)%W;drawPine(x,GROUND,58+(i%3)*12,i%2?'#28604f':'#2c6b58');}
    // Snowy ground and faint footpath.
    rect(0,GROUND,W,H-GROUND,'#f2f1e8');rect(0,GROUND-5,W,9,'#fffaf1');
    for(let i=0;i<9;i++){let x=((i*139-cam*.7)%W+W)%W;rect(x,GROUND+26+(i%3)*21,44,3,'#d9e5df');}
    const bx=WORLD-280-cam;
    if(bx<W+180&&bx>-180){drawBuilding(bx,1.2);drawPine(bx-35,GROUND,70);drawPine(bx+230,GROUND,62,'#28614e');}
  }
  function drawGift(x,y) {
    rect(x-9,y-11,19,19,'#e75a58');rect(x-2,y-11,5,19,'#ffd26f');rect(x-9,y-4,19,4,'#ffd26f');
    ctx.strokeStyle='#ffd26f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-13,4,Math.PI,Math.PI*1.9);ctx.arc(x+3,y-13,4,Math.PI*1.1,Math.PI*2);ctx.stroke();
  }
  function drawObstacle(o) {
    const x=o.x-camera;
    if(o.kind==='snowbank'){
      ctx.fillStyle='#e9f3ef';ctx.beginPath();ctx.moveTo(x,GROUND);ctx.quadraticCurveTo(x+o.w*.1,GROUND-o.h,x+o.w*.52,GROUND-o.h*.72);ctx.quadraticCurveTo(x+o.w*.83,GROUND-o.h*1.1,x+o.w,GROUND);ctx.fill();
      rect(x+12,GROUND-8,7,3,'#b4d9e1');
    } else {
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x+24,GROUND-35,21,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+24,GROUND-7,25,0,Math.PI*2);ctx.fill();
      rect(x+15,GROUND-40,4,4,'#20314d');rect(x+29,GROUND-40,4,4,'#20314d');rect(x+20,GROUND-32,11,3,'#e78958');rect(x+6,GROUND-18,34,4,'#ae4248');rect(x+13,GROUND-60,22,7,'#253653');
    }
  }
  function drawSanta() {
    const x=player.x-camera, y=player.y;
    // Tree on a tiny sled, tugged behind Santa.
    const tx=x-75;rect(tx-14,GROUND-8,75,5,'#87563b');rect(tx-4,GROUND-3,5,6,'#304458');rect(tx+43,GROUND-3,5,6,'#304458');
    drawPine(tx+20,GROUND-9,66,'#26715a');rect(tx+16,GROUND-68,8,4,'#ffd26f');
    // Pixel Santa.
    rect(x+10,y+10,22,28,'#e75a58');rect(x+7,y+5,29,11,'#f2eee2');rect(x+14,y+1,16,9,'#d7444d');rect(x+25,y-3,14,7,'#f2eee2');
    rect(x+13,y+38,8,14,'#9f3847');rect(x+26,y+38,8,14,'#9f3847');rect(x+6,y+15,9,17,'#d7444d');rect(x+32,y+15,9,16,'#d7444d');
    rect(x+20,y+17,4,4,'#24334c');rect(x+29,y+17,4,4,'#24334c');rect(x+21,y+27,12,7,'#fff5df');rect(x+22,y+33,11,3,'#cf8068');rect(x+15,y+36,19,4,'#ffc96d');
  }
  function draw() {
    ctx.clearRect(0,0,W,H);drawBackground(camera);
    for(const g of gifts)if(!collected.includes(g)){const gx=g-camera;const giftY=GROUND-70-(g%3)*22;if(gx>-30&&gx<W+30)drawGift(gx,giftY);}
    for(const o of obstacles)drawObstacle(o);
    drawSanta();
    if(state==='ready'){
      ctx.fillStyle='rgba(14,24,45,.72)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff5df';ctx.textAlign='center';ctx.font='bold 28px Trebuchet MS,Arial';ctx.fillText('Pull the tree to the Institute!',W/2,H/2-12);ctx.font='18px Trebuchet MS,Arial';ctx.fillText('Use ← → and Space, or the buttons below.',W/2,H/2+23);
    }
  }
  function update(dt) {
    if(state!=='playing')return;
    const dir=(keys.has('right')?1:0)-(keys.has('left')?1:0);
    player.speed=dir*250;
    player.x=Math.max(10,Math.min(WORLD-105,player.x+player.speed*dt));
    if(keys.has('jump')&&player.grounded){player.vy=-650;player.grounded=false;}
    player.vy+=1500*dt;player.y+=player.vy*dt;
    if(player.y+player.h>=GROUND){player.y=GROUND-player.h;player.vy=0;player.grounded=true;}
    if(hitCooldown>0)hitCooldown-=dt;
    for(const o of obstacles){if(hitCooldown<=0&&player.x+player.w>o.x+7&&player.x<o.x+o.w-5&&player.y+player.h>GROUND-o.h+9){player.x=Math.max(10,player.x-68);player.vy=-260;hitCooldown=.9;message.textContent='Snowy slip! Santa and the tree are back on track.';}}
    for(const g of gifts){const giftY=GROUND-70-(g%3)*22;const overlaps=player.x+player.w>g-9&&player.x<g+10&&player.y<giftY+8&&player.y+player.h>giftY-11;if(!collected.includes(g)&&overlaps){collected.push(g);message.textContent='A present rescued!';if(window.ArcadeAudio)window.ArcadeAudio.play('pickup');}}
    camera=Math.max(0,Math.min(WORLD-W,player.x-240));updateHud();
    if(player.x>=WORLD-190)finish();
  }
  function loop(now){if(state==='won')return;const dt=lastTime?Math.min(.035,(now-lastTime)/1000):0;lastTime=now;update(dt);draw();if(state==='playing')requestAnimationFrame(loop);}
  const keyMap={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',' ':'jump',w:'jump'};
  window.addEventListener('keydown',(e)=>{if(e.target instanceof Element&&e.target.closest('button,a,input,textarea,select,[contenteditable="true"]'))return;const k=keyMap[e.key];if(!k)return;e.preventDefault();if(state==='ready')reset();keys.add(k);});
  window.addEventListener('keyup',(e)=>{const k=keyMap[e.key];if(k)keys.delete(k);});
  document.querySelectorAll('[data-control]').forEach((button)=>{
    const control=button.dataset.control;
    const down=(e)=>{e.preventDefault();if(state==='ready')reset();keys.add(control);button.setPointerCapture?.(e.pointerId);};
    const up=(e)=>{e.preventDefault();keys.delete(control);};
    button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);
  });
  document.getElementById('restart-run').addEventListener('click',reset);
  draw();
})();
