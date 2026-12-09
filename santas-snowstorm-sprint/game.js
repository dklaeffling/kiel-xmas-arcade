import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261209-2';
import { t, setText } from '../shared/i18n.js?v=20261209-10';
import { speedAt, spawnGapAt, pickPattern, advanceClock, JUMPABLE } from './difficulty.js?v=20261209-6';

(() => {
  const canvas = document.getElementById('sprint-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const PLAYER_Y = 374, SPAWN_Y = 105, JUMP_SECONDS = .72, DUCK_SECONDS = .7;
  const santa = new Image();
  santa.src = '../assets/santa-pixel.svg';
  const laneKeys = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
  const timeLabel = document.getElementById('sprint-time');
  const message = document.getElementById('sprint-message');
  const result = document.getElementById('sprint-result');
  let state = 'ready', lane = 1, santaX = 480, hazards = [];
  let elapsed = 0, startedAt = 0, lastTime = 0, jumpLeft = 0, duckLeft = 0, roadOffset = 0, spawnIn = 1;
  // Hazards from multi-step patterns waiting to appear: { at: elapsed seconds, hazard }.
  let pending = [];

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function laneX(index, y = PLAYER_Y) {
    const depth = Math.max(0, Math.min(1, (y - 80) / 460));
    const offset = (47 + depth * 70) * (index - 1);
    return 480 + offset;
  }

  function drawPine(x, base, size) {
    rect(x - 3, base - size * .27, 6, size * .27, '#74503d');
    ctx.fillStyle = '#215b4c';
    ctx.beginPath();ctx.moveTo(x, base - size);ctx.lineTo(x - size * .42, base - size * .3);ctx.lineTo(x + size * .42, base - size * .3);ctx.fill();
    ctx.beginPath();ctx.moveTo(x, base - size * .72);ctx.lineTo(x - size * .52, base - size * .05);ctx.lineTo(x + size * .52, base - size * .05);ctx.fill();
    rect(x - 2, base - size * .77, 4, 4, '#ffd26f');rect(x - size * .2, base - size * .35, 4, 4, '#e75a58');
  }

  function drawInstitute() {
    const x = 373, y = 44, width = 214;
    rect(x, y + 23, width, 54, '#eee8d7');
    rect(x - 5, y + 18, width + 10, 7, '#aa443f');
    rect(x + 9, y + 12, 42, 7, '#bd5145');rect(x + 18, y + 5, 23, 8, '#d0694f');
    rect(x + 75, y + 14, 54, 7, '#aa443f');rect(x + 85, y + 5, 34, 9, '#bd5145');
    rect(x + 139, y + 15, 42, 6, '#aa443f');rect(x + 148, y + 8, 24, 8, '#bd5145');
    for(let row=0;row<3;row++)for(let col=0;col<7;col++){
      const wx=x+10+col*28, wy=y+27+row*16;rect(wx,wy,15,12,'#5f6670');rect(wx+3,wy+2,9,8,'#f5cf7b');rect(wx+7,wy+2,2,8,'#d7ded9');
    }
    rect(x+93,y+53,28,24,'#67514b');rect(x+98,y+57,18,20,'#f1cb75');
    rect(x+181,y+31,34,46,'#eee8d7');rect(x+177,y+27,42,6,'#a8443e');rect(x+185,y+20,26,7,'#bd5145');rect(x+191,y+12,14,8,'#d0694f');
    rect(x+12,y+23,4,4,'#ffd26f');rect(x+202,y+23,4,4,'#ffd26f');
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b2949');sky.addColorStop(.56, '#527d91');sky.addColorStop(1, '#e1edf0');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    for(let i=0;i<55;i++){
      const x=(i*173+31)%W, y=12+(i*59)%150;
      rect(x,y,i%7===0?4:2,i%7===0?4:2,i%5===0?'#ffd26f':'#fff7e2');
      if(i%11===0){rect(x-4,y+1,10,2,'#fff7e2');rect(x,y-3,2,10,'#fff7e2');}
    }
    drawInstitute();
    rect(0, 142, W, 82, '#344c63');
    for(let i=0;i<13;i++){
      const x=i*82-16, height=28+(i*31)%45;
      rect(x,224-height,72,height,'#294456');rect(x+9,229-height,6,8,'#ffd26f');rect(x+32,229-height,6,8,'#ffd26f');rect(x+54,229-height,6,8,'#ffd26f');
    }
    drawPine(95, 424, 150);drawPine(185, 412, 96);drawPine(790, 415, 112);drawPine(880, 425, 148);

    // Three-lane snowy street narrowing toward the Institute.
    ctx.fillStyle='#b8d2d3';ctx.beginPath();ctx.moveTo(410,80);ctx.lineTo(550,80);ctx.lineTo(830,H);ctx.lineTo(130,H);ctx.closePath();ctx.fill();
    ctx.fillStyle='#e5edf0';ctx.beginPath();ctx.moveTo(420,80);ctx.lineTo(540,80);ctx.lineTo(790,H);ctx.lineTo(170,H);ctx.closePath();ctx.fill();
    // No lane lines: small snow tufts slide along both road edges to show speed.
    for(let i=0;i<6;i++){
      const p=((i*88+roadOffset*1.5)%528)/528, y=82+p*(H-82), size=3+p*9;
      for(const [topX,bottomX] of [[420,170],[540,790]]){
        const x=topX+(bottomX-topX)*p;
        rect(x-size,y-size*.5,size*2,size,'#c9dadd');rect(x-size*.5,y-size,size,size*.6,'#f6fafa');
      }
    }
    // Garland and lights across the top edge of the playfield.
    rect(0,0,W,7,'#1f684f');
    for(let x=28;x<W;x+=68){rect(x,7,5,7,'#257451');rect(x-3,14,7,7,['#e75a58','#ffc96d','#50a77c'][Math.floor(x/68)%3]);}
    for(let i=0;i<18;i++){
      const x=(i*71-roadOffset*.7+W*3)%W, y=(i*47+17)%220;
      rect(x,y,3,3,'rgba(255,255,255,.72)');
    }
  }

  function drawSnowball(x, y) {
    ctx.fillStyle='#5d7686';ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f8fbf8';ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.fill();
    rect(x-9,y-9,7,5,'#fff');rect(x+5,y+5,7,5,'#d0e2e7');rect(x-20,y+4,4,3,'#d0e2e7');
  }

  // Present: jump over it (wrapped box with ribbon and bow).
  function drawPresent(x, y) {
    rect(x-23,y-21,46,42,'#9b2f3c');rect(x-19,y-17,38,34,'#d7444d');
    rect(x-4,y-17,8,34,'#f4cf67');rect(x-19,y-3,38,7,'#f4cf67');
    rect(x-14,y-29,10,8,'#f4cf67');rect(x+4,y-29,10,8,'#f4cf67');rect(x-4,y-25,8,6,'#e0a93a');
  }

  // Christmas tree standing in the road: too tall to jump, too low to duck, so dodge it.
  function drawRoadTree(x, y) {
    const ground=y+21;
    ctx.fillStyle='rgba(28,48,65,.25)';ctx.beginPath();ctx.ellipse(x,ground,34,8,0,0,Math.PI*2);ctx.fill();
    rect(x-6,ground-16,12,16,'#74503d');
    ctx.fillStyle='#1d5a49';
    for(const [top,half,base] of [[110,24,70],[82,32,42],[56,40,14]]){
      ctx.beginPath();ctx.moveTo(x,ground-top);ctx.lineTo(x-half,ground-base);ctx.lineTo(x+half,ground-base);ctx.closePath();ctx.fill();
    }
    ctx.strokeStyle='#0f3a31';ctx.lineWidth=2;
    for(const [top,half,base] of [[110,24,70],[82,32,42],[56,40,14]]){
      ctx.beginPath();ctx.moveTo(x,ground-top);ctx.lineTo(x-half,ground-base);ctx.lineTo(x+half,ground-base);ctx.closePath();ctx.stroke();
    }
    rect(x-4,ground-120,8,8,'#ffd26f');
    for(const [dx,dy,c] of [[-12,62,'#e75a58'],[10,50,'#f07828'],[-18,30,'#12699b'],[16,24,'#ffd26f'],[0,38,'#e75a58'],[-6,86,'#12699b'],[8,76,'#ffd26f']])rect(x+dx-3,ground-dy-3,6,6,c);
  }
  function drawBauble(x, y, color) {
    rect(x - 5, y - 22, 10, 7, '#c7d4d7');
    ctx.fillStyle = color;
    ctx.beginPath();ctx.arc(x, y, 20, 0, Math.PI * 2);ctx.fill();
    rect(x - 10, y - 7, 7, 5, 'rgba(255,255,255,.7)');
    rect(x + 5, y + 6, 8, 5, 'rgba(10,32,55,.24)');
    ctx.strokeStyle = '#fff2d6';ctx.lineWidth = 2;ctx.beginPath();ctx.arc(x, y, 16, -.9, .25);ctx.stroke();
  }

  // Garland arch: two candy-cane posts with a thick garland and hanging lights.
  // The garland sits above ducking Santa and below standing Santa.
  // half = half the width between the posts (wider for arches spanning several lanes).
  function drawArch(x, y, half=50) {
    const ground=y+21, barBottom=ground-56, barTop=ground-76;
    for(const px of [x-half,x+half]){
      for(let py=ground;py>barTop-6;py-=8)rect(px-4,py-8,8,8,((ground-py)/8)%2?'#fff5df':'#d7444d');
      rect(px-5,barTop-10,10,5,'#fff5df');
    }
    rect(x-half-2,barTop,half*2+4,barBottom-barTop,'#1f684f');
    for(let gx=x-half;gx<x+half;gx+=8)rect(gx,barTop+((gx/8)%2?2:6),6,5,'#2b8a63');
    const colors=['#e75a58','#ffc96d','#12699b','#f07828'];
    const lights=Math.floor((half*2-8)/16);
    for(let i=0;i<lights;i++){const lx=x-half+10+i*16;rect(lx,barBottom,2,3,'#1f684f');rect(lx-2,barBottom+2,6,5,colors[i%4]);}
    rect(x-6,barTop-8,12,8,'#ae4248');rect(x-2,barTop-4,4,4,'#ffd26f'); // bow
  }

  function drawHazard(hazard) {
    const x=laneX(hazard.lane,hazard.y);
    if(hazard.kind==='snowball')drawSnowball(x,hazard.y);
    else if(hazard.kind==='bauble')drawBauble(x,hazard.y,hazard.color);
    else if(hazard.kind==='arch'){
      // Wide arch: centred between its first and last lane, posts outside both.
      const last=laneX(hazard.lane+(hazard.span||1)-1,hazard.y);
      drawArch((x+last)/2,hazard.y,(last-x)/2+50);
    }
    else if(hazard.kind==='present')drawPresent(x,hazard.y);
    else drawRoadTree(x,hazard.y);
  }

  function jumpHeight() {
    if(jumpLeft<=0)return 0;
    const progress=(JUMP_SECONDS-jumpLeft)/JUMP_SECONDS;
    return Math.sin(progress*Math.PI)*78;
  }

  function drawSanta() {
    const targetX=laneX(lane,PLAYER_Y);
    santaX+=(targetX-santaX)*.27;
    const lift=jumpHeight(), bob=state==='playing'?Math.sin(elapsed*13)*2:0;
    const ducking=duckLeft>0&&lift===0;
    const santaWidth=ducking?58:54, santaHeight=ducking?39:59;
    const santaY=ducking?PLAYER_Y-26:PLAYER_Y-49-lift+bob;
    ctx.fillStyle='rgba(28,48,65,.24)';ctx.beginPath();ctx.ellipse(targetX,PLAYER_Y+24,22,7,0,0,Math.PI*2);ctx.fill();
    if(santa.complete&&santa.naturalWidth)ctx.drawImage(santa,santaX-santaWidth/2,santaY,santaWidth,santaHeight);
    else {
      const shift=ducking?13:0;
      rect(santaX-16,PLAYER_Y-37-lift+shift,32,31,'#d7444d');rect(santaX-20,PLAYER_Y-42-lift+shift,40,9,'#f2eee2');rect(santaX-8,PLAYER_Y-54-lift+shift,21,14,'#d7444d');rect(santaX+7,PLAYER_Y-58-lift+shift,16,8,'#f2eee2');
      rect(santaX-10,PLAYER_Y-4-lift+shift,8,23,'#9f3847');rect(santaX+5,PLAYER_Y-4-lift+shift,8,23,'#9f3847');rect(santaX-7,PLAYER_Y-31-lift+shift,4,4,'#20314d');rect(santaX+5,PLAYER_Y-31-lift+shift,4,4,'#20314d');rect(santaX-3,PLAYER_Y-19-lift+shift,12,6,'#fff5df');
    }
  }

  function draw() {
    drawBackground();
    const inFront=hazard=>hazard.kind==='arch'||hazard.y>PLAYER_Y+10;
    for(const hazard of hazards)if(!inFront(hazard))drawHazard(hazard);
    drawSanta();
    for(const hazard of hazards)if(inFront(hazard))drawHazard(hazard);
    if(state==='ready'){
      ctx.fillStyle='rgba(11,21,42,.72)';ctx.fillRect(136,176,688,200);ctx.strokeStyle='#ffc96d';ctx.lineWidth=2;ctx.strokeRect(137,177,686,198);
      ctx.textAlign='center';ctx.fillStyle='#fff5df';ctx.font='bold 30px Trebuchet MS,Arial';ctx.fillText(t('sprint.start1'),W/2,222);
      // One rule per line: jump · duck · dodge.
      ctx.fillStyle='#d5e5ee';ctx.font='18px Trebuchet MS,Arial';
      t('sprint.start2').split(' · ').forEach((line,i)=>ctx.fillText(line,W/2,258+i*28));
      ctx.fillStyle='#ffc96d';ctx.font='bold 16px Trebuchet MS,Arial';ctx.fillText(t('sprint.start3'),W/2,354);
    }
  }

  function showTime() {
    timeLabel.textContent=t('sprint.hud.time',{t:elapsed.toFixed(1)});
  }

  function submitRecord() {
    const status=document.getElementById('sprint-score-status');
    const newBest=document.querySelector('[data-new-best]');
    newBest.hidden=true;
    if(!getNickname()){
      setText(status,'score.addName');
      return;
    }
    setText(status,null);status.textContent='…';
    saveBestScore('snowstorm-sprint',elapsed).then(saved=>{
      setText(status,saved==='saved'||saved==='unchanged'?null:'score.notSaved');
      newBest.hidden=saved!=='saved';
    });
  }

  function endRun() {
    if(state!=='playing')return;
    state='ended';
    showTime();
    setText(document.getElementById('sprint-result-title'),'sprint.wipeout');
    document.getElementById('sprint-result-copy').textContent=`${elapsed.toFixed(1)} s`;
    result.hidden=false;
    message.textContent='';
    submitRecord();
    if(window.ArcadeAudio)window.ArcadeAudio.play('storm');
  }

  const COLORS=['#f07828','#12699b'];
  function makeHazard(lane,kind,span=1){
    return {lane,kind,span,y:SPAWN_Y,color:COLORS[Math.floor(Math.random()*COLORS.length)]};
  }

  // Start the next obstacle pattern; returns how long it lasts (seconds).
  function spawnPattern() {
    const pattern=pickPattern(elapsed,Math.random);
    let longest=0;
    for(const step of pattern){
      if(step.delay>0)pending.push({at:elapsed+step.delay,hazard:makeHazard(step.lane,step.kind,step.span)});
      else hazards.push(makeHazard(step.lane,step.kind,step.span));
      longest=Math.max(longest,step.delay);
    }
    return longest;
  }

  function start() {
    if(state!=='ready')return;
    state='playing';startedAt=performance.now();lastTime=startedAt;elapsed=0;spawnIn=1.8;message.textContent='';
    requestAnimationFrame(loop);
  }

  function act(action) {
    if(state==='ready')start();
    if(state!=='playing')return;
    if(action==='left')lane=Math.max(0,lane-1);
    else if(action==='right')lane=Math.min(2,lane+1);
    else if(action==='jump'&&jumpLeft<=0)jumpLeft=JUMP_SECONDS;
    else if(action==='duck'&&duckLeft<=0)duckLeft=DUCK_SECONDS;
  }

  function loop(now) {
    if(state!=='playing')return;
    const raw=lastTime?(now-lastTime)/1000:0;
    lastTime=now;
    // Run clock grows only by capped frame steps, so time away from the tab never counts.
    const before=elapsed;elapsed=advanceClock(elapsed,raw);const dt=elapsed-before;
    const speed=speedAt(elapsed);
    roadOffset=(roadOffset+speed*dt)%88;
    jumpLeft=Math.max(0,jumpLeft-dt);
    duckLeft=Math.max(0,duckLeft-dt);
    spawnIn-=dt;
    if(spawnIn<=0){const longest=spawnPattern();spawnIn=spawnGapAt(elapsed)+longest+Math.random()*.15;}
    while(pending.length&&pending[0].at<=elapsed)hazards.push(pending.shift().hazard);
    for(const hazard of hazards)hazard.y+=speed*dt*(hazard.kind==='snowball'?1.04:.96);
    hazards=hazards.filter(hazard=>hazard.y<H+40);
    for(const hazard of hazards){
      const inCollisionZone=hazard.y>=PLAYER_Y-29&&hazard.y<=PLAYER_Y+20;
      const jumpedOver=JUMPABLE.includes(hazard.kind)&&jumpHeight()>42;
      const duckedUnder=hazard.kind==='arch'&&duckLeft>0&&jumpLeft<=0; // trees can never be jumped or ducked
      const inLane=lane>=hazard.lane&&lane<hazard.lane+hazard.span; // wide arches cover several lanes
      if(inLane&&inCollisionZone&&!jumpedOver&&!duckedUnder){endRun();break;}
    }
    showTime();draw();
    if(state==='playing')requestAnimationFrame(loop);
  }

  function reset() {
    state='ready';lane=1;santaX=480;hazards=[];elapsed=0;jumpLeft=0;duckLeft=0;roadOffset=0;spawnIn=1.8;pending=[];
    result.hidden=true;message.textContent='';showTime();draw();
  }

  window.addEventListener('keydown',event=>{
    if(event.target instanceof Element&&event.target.closest('button,a,input,textarea,select,[contenteditable="true"]'))return;
    if(event.repeat)return;
    if(laneKeys[event.key]){event.preventDefault();act(laneKeys[event.key]<0?'left':'right');return;}
    if(['ArrowUp','w',' ','Spacebar'].includes(event.key)){event.preventDefault();act('jump');return;}
    if(['ArrowDown','s'].includes(event.key)){event.preventDefault();act('duck');}
  });
  canvas.addEventListener('pointerdown',()=>{if(state==='ready')start();});
  document.querySelectorAll('[data-sprint-action]').forEach(button=>{
    button.addEventListener('pointerdown',event=>{event.preventDefault();act(button.dataset.sprintAction);});
  });
  document.getElementById('sprint-restart').addEventListener('click',reset);
  // Language switch: refresh HUD and the canvas start screen.
  window.addEventListener('arcade:langchange',()=>{showTime();if(state!=='playing')draw();});
  showTime();draw();
})();
