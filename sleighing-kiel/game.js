import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261209-2';
import { t, setText } from '../shared/i18n.js?v=20261209-10';

(() => {
  const canvas = document.getElementById('runner-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 960, H = 540, GROUND = 430, WORLD = 5000;
  const keys = new Set();
  const gifts = [580, 1350, 2280, 3320, 4350];
  const obstacles = [
    { x: 730, w: 58, h: 38, kind: 'snowbank' }, { x: 1230, w: 48, h: 54, kind: 'snowman' },
    { x: 1750, w: 70, h: 42, kind: 'snowbank' }, { x: 2360, w: 48, h: 54, kind: 'snowman' },
    { x: 2950, w: 64, h: 39, kind: 'snowbank' }, { x: 3560, w: 48, h: 54, kind: 'snowman' },
    { x: 3900, w: 62, h: 40, kind: 'snowbank' }, { x: 4130, w: 48, h: 54, kind: 'snowman' },
    { x: 4330, w: 70, h: 42, kind: 'snowbank' } // last obstacle: ends before the Institute
  ];
  const snowballStart = [
    { x: 980, speed: 155 }, { x: 1510, speed: 175 }, { x: 2180, speed: 160 },
    { x: 2860, speed: 185 }, { x: 3480, speed: 165 }, { x: 3780, speed: 180 },
    { x: 4060, speed: 185 }, { x: 4250, speed: 195 }
  ];
  let snowballs = snowballStart.map(ball => ({ ...ball, active: true }));
  const instituteArt = new Image();
  instituteArt.src = '../assets/kiel-christmas-hero.svg?v=20261209-3';
  let player = { x: 72, y: GROUND - 56, vy: 0, speed: 0, w: 37, h: 56, grounded: true };
  let camera = 0, collected = [], state = 'ready', lastTime = 0, hitCooldown = 0;
  let lives = 3, hitPenaltySeconds = 0;
  let sleighBase = GROUND - 9;
  let startedAt = 0;
  const giftLabel = document.getElementById('gift-count');
  const distLabel = document.getElementById('distance-count');
  const timeLabel = document.getElementById('runner-time');
  const lifeHats = [...document.querySelectorAll('[data-life]')];
  const lifeDisplay = document.getElementById('runner-lives');
  const message = document.getElementById('runner-message');
  const result = document.getElementById('runner-result');

  function reset() {
    player = { x: 72, y: GROUND - 56, vy: 0, speed: 0, w: 37, h: 56, grounded: true };
    camera = 0; collected = []; snowballs = snowballStart.map(ball => ({ ...ball, active: true }));
    obstacles.forEach(obstacle => { obstacle.active = true; });
    lives = 3; hitPenaltySeconds = 0;
    sleighBase = GROUND - 9; state = 'playing'; hitCooldown = 0; lastTime = 0; startedAt = performance.now();
    result.hidden = true; setText(message, 'sleigh.intro');
    updateHud(); requestAnimationFrame(loop);
  }
  function updateHud() {
    giftLabel.textContent = t('sleigh.hud.presents', { n: collected.length, total: gifts.length });
    const left = Math.max(0, Math.ceil((WORLD - player.x) / 100));
    distLabel.textContent = state === 'ready' ? t('sleigh.hud.route') : left < 6 ? t('sleigh.hud.ahead') : t('sleigh.hud.streets', { n: left });
    lifeHats.forEach((hat, index) => {
      hat.classList.toggle('life-lost', index >= lives);
      hat.setAttribute('aria-hidden', index >= lives ? 'true' : 'false');
    });
    if (lifeDisplay) lifeDisplay.setAttribute('aria-label', lives === 1 ? t('sleigh.lifeAria') : t('sleigh.livesAria', { n: lives }));
    if (timeLabel) {
      const rawSeconds = startedAt ? (performance.now() - startedAt) / 1000 : 0;
      const scoredSeconds = Math.max(0, rawSeconds + hitPenaltySeconds - collected.length);
      timeLabel.textContent = t('sleigh.hud.time', { t: scoredSeconds.toFixed(1) });
    }
  }
  const newBest = document.querySelector('[data-new-best]');
  function finish() {
    if (state !== 'playing') return;
    state = 'won'; result.hidden = false;
    const rawSeconds = (performance.now() - startedAt) / 1000;
    const elapsedSeconds = Math.max(.1, rawSeconds + hitPenaltySeconds - collected.length);
    document.getElementById('result-copy').textContent = '';
    setText(document.getElementById('result-title'), null);
    document.getElementById('result-title').textContent = `${elapsedSeconds.toFixed(1)} s`;
    const scoreStatus=document.getElementById('score-status');
    newBest.hidden=true;
    if(!getNickname())setText(scoreStatus,'score.addName');
    else {
      setText(scoreStatus,null);scoreStatus.textContent='…';
      saveBestScore('sleighing-kiel',elapsedSeconds).then(saved=>{
        setText(scoreStatus,saved==='saved'||saved==='unchanged'?null:'score.notSaved');
        newBest.hidden=saved!=='saved';
      });
    }
    if (window.ArcadeAudio) window.ArcadeAudio.play('bell');
  }
  function loseRun() {
    if (state !== 'playing') return;
    state = 'lost';
    result.hidden = false;
    setText(document.getElementById('result-title'), 'sleigh.out');
    document.getElementById('result-copy').textContent = '';
    setText(document.getElementById('score-status'), null);
    newBest.hidden = true;
    if (window.ArcadeAudio) window.ArcadeAudio.play('storm');
  }
  function hitObstacle(messageText, obstacle) {
    if (hitCooldown > 0 || state !== 'playing') return;
    if (obstacle) obstacle.active = false;
    hitCooldown = .9;
    lives -= 1;
    hitPenaltySeconds += 5;
    player.x = Math.max(10, player.x - 68);
    player.vy = -260;
    player.grounded = false;
    updateHud();
    if (lives <= 0) {
      loseRun();
      return;
    }
    setText(message, null);
    message.textContent = lives === 1 ? t('sleigh.hitOne', { what: t(messageText) }) : t('sleigh.hit', { what: t(messageText), n: lives });
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
  function drawPine(x, base, size, color='#25604f') {
    rect(x-size*.12,base-size*.32,size*.24,size*.32,'#75513c');
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,base-size);ctx.lineTo(x-size*.42,base-size*.35);ctx.lineTo(x+size*.42,base-size*.35);ctx.fill();
    ctx.beginPath();ctx.moveTo(x,base-size*.72);ctx.lineTo(x-size*.52,base-size*.08);ctx.lineTo(x+size*.52,base-size*.08);ctx.fill();
    rect(x-2,base-size*.82,4,4,'#f07828');rect(x-size*.24,base-size*.43,5,5,'#12699b');rect(x+size*.15,base-size*.22,5,5,'#f07828');
  }
  function drawBuilding(x) {
    // Crop the very same three-story Institute illustration shown on the homepage.
    const scale = 0.9, width = 750 * scale, height = 295 * scale;
    const y = GROUND - height;
    if (instituteArt.complete && instituteArt.naturalWidth) {
      ctx.drawImage(instituteArt, 120, 140, 750, 295, x, y, width, height);
    }
  }
  function drawPixelCandle(x,y) {
    // Tiny square candle decorations in shop windows along the route.
    rect(x+5,y,4,4,'#ffd15a');rect(x+6,y+4,2,4,'#fff0bd');
    rect(x+2,y+8,10,14,'#d7434f');rect(x+4,y+11,6,3,'#fff0d6');rect(x+4,y+22,6,3,'#e4bd69');
  }
  function drawPixelCookie(x,y) {
    // A small gingerbread helper, drawn from crisp square pixels.
    rect(x+6,y,8,5,'#b96c3e');rect(x+3,y+5,14,8,'#b96c3e');rect(x,y+11,20,9,'#a95e36');
    rect(x+3,y+20,6,10,'#a95e36');rect(x+11,y+20,6,10,'#a95e36');
    rect(x+5,y+7,3,3,'#fff2d0');rect(x+12,y+7,3,3,'#fff2d0');rect(x+7,y+14,6,3,'#f4cf5b');
  }
  function drawKielLandmarks(cam) {
    const craneX = 1050 - cam * .34;
    if(craneX>-90&&craneX<W+60){
      rect(craneX,216,8,90,'#263d55');rect(craneX-38,216,86,7,'#263d55');rect(craneX+32,223,4,43,'#263d55');
      rect(craneX-41,208,22,8,'#d94f4a');rect(craneX+31,264,7,4,'#ffc96d');rect(craneX-5,306,38,5,'#314b60');
    }
    const sailX = 2250 - cam * .39;
    if(sailX>-100&&sailX<W+80){
      rect(sailX,286,4,76,'#4e5962');ctx.fillStyle='#f8f2df';ctx.beginPath();ctx.moveTo(sailX+3,292);ctx.lineTo(sailX+3,346);ctx.lineTo(sailX+42,346);ctx.fill();
      ctx.fillStyle='#c9504d';ctx.beginPath();ctx.moveTo(sailX+8,302);ctx.lineTo(sailX+8,341);ctx.lineTo(sailX+34,341);ctx.fill();
      ctx.fillStyle='#9e553d';ctx.beginPath();ctx.moveTo(sailX-13,360);ctx.lineTo(sailX+56,360);ctx.lineTo(sailX+42,370);ctx.lineTo(sailX-4,370);ctx.fill();
    }
    const marketX = 3470 - cam * .48;
    if(marketX>-180&&marketX<W+120){
      rect(marketX,255,124,82,'#e7dfce');rect(marketX-8,247,140,11,'#a94740');rect(marketX+9,267,20,28,'#718b96');rect(marketX+43,267,20,28,'#718b96');rect(marketX+78,267,29,70,'#514c49');
      for(let i=0;i<5;i++)rect(marketX+10+i*23,315,6,8,['#e75a58','#ffc96d','#4b9678'][i%3]);
      rect(marketX+76,303,32,5,'#276d53');rect(marketX+88,300,8,8,'#d94b50');
    }
  }
  function drawBackground(cam) {
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#1c2c4d');sky.addColorStop(.6,'#6d9db0');sky.addColorStop(1,'#deedf0');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#fff0bf';ctx.beginPath();ctx.arc(765-cam*.035,82,30,0,Math.PI*2);ctx.fill();
    for(let i=0;i<74;i++){const sx=((i*127-cam*.08)%W+W)%W,sy=18+(i*47)%188;const color=i%7===0?'#ffd15a':'rgba(255,255,255,.86)';rect(sx,sy,i%9===0?4:3,i%9===0?4:3,color);if(i%13===0){rect(sx-3,sy+1,9,2,color);rect(sx+1,sy-3,2,9,color);}}
    // Distant rooftops and the Kiel waterfront.
    rect(0,292,W,58,'#42697e');rect(0,350,W,82,'#2d5972');
    for(let i=0;i<14;i++){const x=((i*112-cam*.22)%W+W)%W, by=235+(i%3)*12;rect(x,by,72,115,'#244750');rect(x+12,by+15,7,10,'#ffd27d');rect(x+40,by+39,7,10,'#ffd27d');if(i%3===0)drawPixelCandle(x+52,by+14);if(i%4===1)drawPixelCookie(x+23,by+57);}
    drawKielLandmarks(cam);
    // Harbor ferry.
    const ferryX=300-cam*.12;rect(ferryX,309,130,26,'#f6eee0');rect(ferryX+20,289,86,21,'#d8e8e5');rect(ferryX+38,294,14,9,'#6c94a5');rect(ferryX+60,294,14,9,'#6c94a5');
    for(let i=0;i<7;i++){let x=((i*190-cam*.38)%W+W)%W;drawPine(x,GROUND,58+(i%3)*12,i%2?'#1d4740':'#21503f');}
    // Snowy ground and faint footpath.
    rect(0,GROUND,W,H-GROUND,'#f2f1e8');rect(0,GROUND-5,W,9,'#fffaf1');
    for(let i=0;i<9;i++){let x=((i*139-cam*.7)%W+W)%W;rect(x,GROUND+26+(i%3)*21,44,3,'#d9e5df');}
    const bx=WORLD-495-cam;
    if(bx<W+180&&bx>-675){drawBuilding(bx);drawPine(bx-35,GROUND,70);drawPine(bx+620,GROUND,62,'#28614e');}
  }
  function drawGift(x,y) {
    rect(x-9,y-11,19,19,'#e75a58');rect(x-2,y-11,5,19,'#ffd26f');rect(x-9,y-4,19,4,'#ffd26f');
    ctx.strokeStyle='#ffd26f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-13,4,Math.PI,Math.PI*1.9);ctx.arc(x+3,y-13,4,Math.PI*1.1,Math.PI*2);ctx.stroke();
  }
  // Obstacles use dark outlines and warning colours so they read as hazards, not scenery.
  const OUTLINE='#1a2238';
  function drawBarrier(x,o){
    const top=GROUND-o.h;
    // Posts
    rect(x+4,top+4,7,o.h-4,OUTLINE);rect(x+o.w-11,top+4,7,o.h-4,OUTLINE);
    rect(x+6,top+6,3,o.h-6,'#d7dde0');rect(x+o.w-9,top+6,3,o.h-6,'#d7dde0');
    // Two striped boards with outline
    for(const by of [top+6,top+o.h*.52]){
      rect(x-2,by-2,o.w+4,13,OUTLINE);
      for(let sx=0;sx<o.w;sx+=10)rect(x+sx,by,Math.min(10,o.w-sx),9,(sx/10)%2?'#fff5df':'#d7444d');
    }
    // Orange warning lamp
    rect(x+o.w/2-5,top-7,10,9,OUTLINE);rect(x+o.w/2-3,top-5,6,5,'#ffb03b');
  }
  function drawGrumpySnowman(x){
    ctx.fillStyle=OUTLINE;
    ctx.beginPath();ctx.arc(x+24,GROUND-35,23,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(x+24,GROUND-7,27,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(x+24,GROUND-35,21,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(x+24,GROUND-7,25,0,Math.PI*2);ctx.fill();
    // Angry slanted brows and eyes
    rect(x+13,GROUND-45,3,3,OUTLINE);rect(x+16,GROUND-43,3,3,OUTLINE);
    rect(x+32,GROUND-45,3,3,OUTLINE);rect(x+29,GROUND-43,3,3,OUTLINE);
    rect(x+15,GROUND-40,4,4,OUTLINE);rect(x+29,GROUND-40,4,4,OUTLINE);
    rect(x+20,GROUND-32,11,3,'#e78958');
    rect(x+17,GROUND-25,14,2,OUTLINE); // frown
    // Cranberry scarf with a flapping end
    rect(x+5,GROUND-19,38,6,'#ae4248');rect(x+33,GROUND-15,7,13,'#ae4248');rect(x+33,GROUND-3,7,2,'#7e2c35');
    // Hat
    rect(x+11,GROUND-61,26,8,OUTLINE);rect(x+13,GROUND-59,22,5,'#253653');rect(x+16,GROUND-70,16,10,'#253653');
  }
  function drawObstacle(o) {
    const x=o.x-camera;
    if(x<-90||x>W+90)return;
    if(o.kind==='snowbank')drawBarrier(x,o);
    else drawGrumpySnowman(x);
  }
  function drawSnowball(ball) {
    const x = ball.x - camera, y = GROUND - 19;
    if(!ball.active||x < -25||x > W+25)return;
    rect(x+22,y-8,14,3,'rgba(26,34,56,.45)');rect(x+24,y,18,3,'rgba(26,34,56,.35)');rect(x+21,y+8,12,3,'rgba(26,34,56,.45)');
    ctx.fillStyle=OUTLINE;ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f7fbf5';ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();
    rect(x-8,y-8,7,5,'#fff');rect(x+5,y+5,6,5,'#d7e8eb');rect(x-19,y+3,4,3,'#d7e8eb');
  }
  function drawSanta() {
    const x=player.x-camera, y=player.y;
    // Tree on a tiny sled, tugged behind Santa.
    const tx=x-75;rect(tx-14,sleighBase-8,75,5,'#87563b');rect(tx-4,sleighBase-3,5,6,'#304458');rect(tx+43,sleighBase-3,5,6,'#304458');
    drawPine(tx+20,sleighBase-9,66,'#26715a');rect(tx+16,sleighBase-68,8,4,'#ffd26f');
    ctx.strokeStyle='#c58a53';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(tx+57,sleighBase-10);ctx.lineTo(x+10,y+42);ctx.stroke();
    // Pixel Santa.
    rect(x+10,y+10,22,28,'#e75a58');rect(x+7,y+5,29,11,'#f2eee2');rect(x+14,y+1,16,9,'#d7444d');rect(x+25,y-3,14,7,'#f2eee2');
    rect(x+13,y+38,8,14,'#9f3847');rect(x+26,y+38,8,14,'#9f3847');rect(x+6,y+15,9,17,'#d7444d');rect(x+32,y+15,9,16,'#d7444d');
    rect(x+20,y+17,4,4,'#24334c');rect(x+29,y+17,4,4,'#24334c');rect(x+21,y+27,12,7,'#fff5df');rect(x+22,y+33,11,3,'#cf8068');rect(x+15,y+36,19,4,'#ffc96d');
  }
  function draw() {
    ctx.clearRect(0,0,W,H);drawBackground(camera);
    for(const g of gifts)if(!collected.includes(g)){const gx=g-camera;const giftY=GROUND-70-(g%3)*22;if(gx>-30&&gx<W+30)drawGift(gx,giftY);}
    for(const o of obstacles)drawObstacle(o);
    for(const ball of snowballs)drawSnowball(ball);
    drawSanta();
    if(state==='ready'){
      ctx.fillStyle='rgba(14,24,45,.72)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff5df';ctx.textAlign='center';ctx.font='bold 28px Trebuchet MS,Arial';ctx.fillText(t('sleigh.start1'),W/2,H/2-12);ctx.font='18px Trebuchet MS,Arial';ctx.fillText(t('sleigh.start2'),W/2,H/2+23);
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
    const jumpHeight=Math.max(0,GROUND-(player.y+player.h));
    const sleighTarget=GROUND-9-jumpHeight*.9;
    sleighBase+=(sleighTarget-sleighBase)*Math.min(1,dt*4.5);
    if(hitCooldown>0)hitCooldown-=dt;
    for (const o of obstacles) {
      if (o.active === false) continue;
      if (player.x + player.w > o.x + 7 && player.x < o.x + o.w - 5 && player.y + player.h > GROUND - o.h + 9) {
        hitObstacle('sleigh.slip', o);
        if (state !== 'playing') return;
      }
    }
    for(const ball of snowballs){
      if(!ball.active)continue;
      ball.x-=ball.speed*dt;
      if(ball.x>WORLD-560)continue; // keep the Institute area obstacle-free
      const overlaps=player.x+player.w>ball.x-14&&player.x<ball.x+14;
      if(overlaps&&player.y+player.h>GROUND-36){
        hitObstacle('sleigh.snowball', ball);
        if (state !== 'playing') return;
      }
    }
    for(const g of gifts){const giftY=GROUND-70-(g%3)*22;const overlaps=player.x+player.w>g-9&&player.x<g+10&&player.y<giftY+8&&player.y+player.h>giftY-11;if(!collected.includes(g)&&overlaps){collected.push(g);setText(message,'sleigh.present');if(window.ArcadeAudio)window.ArcadeAudio.play('pickup');}}
    camera=Math.max(0,Math.min(WORLD-W,player.x-240));updateHud();
    if(player.x>=WORLD-190)finish();
  }
  function loop(now){if(state!=='playing')return;const dt=lastTime?Math.min(.035,(now-lastTime)/1000):0;lastTime=now;update(dt);draw();if(state==='playing')requestAnimationFrame(loop);}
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
  // Language switch: refresh HUD text and the canvas start screen.
  window.addEventListener('arcade:langchange',()=>{updateHud();if(state!=='playing')draw();});
  updateHud(); // translate the HUD before the first run
  instituteArt.addEventListener('load', draw);
  draw();
})();
