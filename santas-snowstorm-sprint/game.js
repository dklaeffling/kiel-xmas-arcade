import { getNickname, saveBestScore } from '../shared/leaderboards.js?v=20261208-2';

(() => {
  const canvas = document.getElementById('sprint-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const PLAYER_Y = 374, MAX_SECONDS = 180, JUMP_SECONDS = .72, DUCK_SECONDS = .7;
  const santa = new Image();
  santa.src = '../assets/santa-pixel.svg';
  const laneKeys = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
  const timeLabel = document.getElementById('sprint-time');
  const message = document.getElementById('sprint-message');
  const result = document.getElementById('sprint-result');
  let state = 'ready', lane = 1, santaX = 480, hazards = [];
  let elapsed = 0, startedAt = 0, lastTime = 0, jumpLeft = 0, duckLeft = 0, roadOffset = 0, spawnIn = 1;
  let previousLane = 1;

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
    ctx.strokeStyle='#7d969c';ctx.lineWidth=4;ctx.setLineDash([20,24]);ctx.lineDashOffset=-roadOffset;
    for(const lane of [0,1]){
      const topX=456+lane*48, bottomX=363+lane*117;
      ctx.beginPath();ctx.moveTo(topX,82);ctx.lineTo(bottomX,H);ctx.stroke();
    }
    ctx.setLineDash([]);
    // Garland and lights across the top edge of the playfield.
    rect(0,0,W,7,'#1f684f');
    for(let x=28;x<W;x+=68){rect(x,7,5,7,'#257451');rect(x-3,14,7,7,['#e75a58','#ffc96d','#50a77c'][Math.floor(x/68)%3]);}
    for(let i=0;i<18;i++){
      const x=(i*71-roadOffset*.7+W*3)%W, y=(i*47+17)%220;
      rect(x,y,3,3,'rgba(255,255,255,.72)');
    }
  }

  function drawSnowball(x, y) {
    ctx.fillStyle='#f8fbf8';ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.fill();
    rect(x-9,y-9,7,5,'#fff');rect(x+5,y+5,7,5,'#d0e2e7');rect(x-20,y+4,4,3,'#d0e2e7');
  }

  function drawCrate(x, y) {
    rect(x-23,y-21,46,42,'#9b5738');rect(x-19,y-17,38,34,'#c27a44');
    rect(x-4,y-17,8,34,'#f4cf67');rect(x-19,y-3,38,7,'#f4cf67');rect(x-24,y-25,48,7,'#75462f');
    rect(x-3,y-2,6,6,'#d7434f');
  }

  function drawBauble(x, y, color) {
    rect(x - 5, y - 22, 10, 7, '#c7d4d7');
    ctx.fillStyle = color;
    ctx.beginPath();ctx.arc(x, y, 20, 0, Math.PI * 2);ctx.fill();
    rect(x - 10, y - 7, 7, 5, 'rgba(255,255,255,.7)');
    rect(x + 5, y + 6, 8, 5, 'rgba(10,32,55,.24)');
    ctx.strokeStyle = '#fff2d6';ctx.lineWidth = 2;ctx.beginPath();ctx.arc(x, y, 16, -.9, .25);ctx.stroke();
  }

  function drawGarlandHazard(x, y) {
    rect(x - 38, y - 28, 76, 8, '#21674f');
    rect(x - 39, y - 24, 8, 8, '#e0782b');rect(x + 31, y - 24, 8, 8, '#17699b');
    for (let i = 0; i < 5; i++) {
      const lx = x - 28 + i * 14;
      rect(lx, y - 20, 3, 10 + (i % 2) * 4, '#2b7c58');
    }
    rect(x - 4, y - 34, 8, 8, '#ffc96d');
  }

  function drawHazard(hazard) {
    const x=laneX(hazard.lane,hazard.y);
    if(hazard.kind==='snowball')drawSnowball(x,hazard.y);
    else if(hazard.kind==='bauble')drawBauble(x,hazard.y,hazard.color);
    else if(hazard.kind==='garland')drawGarlandHazard(x,hazard.y);
    else drawCrate(x,hazard.y);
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
    for(const hazard of hazards)drawHazard(hazard);
    drawSanta();
    if(state==='ready'){
      ctx.fillStyle='rgba(11,21,42,.68)';ctx.fillRect(116,204,728,151);ctx.strokeStyle='#ffc96d';ctx.lineWidth=2;ctx.strokeRect(117,205,726,149);
      ctx.textAlign='center';ctx.fillStyle='#fff5df';ctx.font='bold 30px Trebuchet MS,Arial';ctx.fillText('Keep Santa moving!',W/2,258);
      ctx.fillStyle='#d5e5ee';ctx.font='18px Trebuchet MS,Arial';ctx.fillText('Switch lanes past crates. Jump baubles and snowballs; duck under garlands.',W/2,293);ctx.fillText('Press a key or tap a control to start.',W/2,324);
    }
  }

  function showTime() {
    timeLabel.textContent=`SURVIVAL ${elapsed.toFixed(1)} SEC`;
  }

  function submitRecord() {
    const status=document.getElementById('sprint-score-status');
    if(!getNickname()){
      status.textContent='Add a public nickname on the home page to save a best time.';
      return;
    }
    status.textContent='Saving your longest run…';
    saveBestScore('snowstorm-sprint',elapsed).then(saved=>{
      status.textContent=saved==='saved'?'Personal best saved to the shared board.':saved==='unchanged'?'Your longer personal best still stands.':'Could not reach the shared board. You can still run again.';
    });
  }

  function endRun(capped=false) {
    if(state!=='playing')return;
    state='ended';
    elapsed=capped?MAX_SECONDS:Math.min(MAX_SECONDS,(performance.now()-startedAt)/1000);
    showTime();
    document.getElementById('sprint-result-title').textContent=capped?'Santa made the Institute party!':'Snowy wipeout!';
    document.getElementById('sprint-result-copy').textContent=capped
      ? 'Three minutes on the snowy streets. Santa made it to the Institute just in time.'
      : `Santa stayed on his feet for ${elapsed.toFixed(1)} seconds before the snowstorm won this round.`;
    result.hidden=false;
    message.textContent=capped?'Run complete.':'The snowstorm got Santa this time.';
    submitRecord();
    if(window.ArcadeAudio)window.ArcadeAudio.play(capped?'bell':'storm');
  }

  function spawnHazard() {
    const lanes=[0,1,2].filter(value=>value!==previousLane);
    const nextLane=lanes[Math.floor(Math.random()*lanes.length)];
    previousLane=nextLane;
    const roll=Math.random();
    const kind=roll<.3?'bauble':roll<.55?'snowball':roll<.78?'garland':'crate';
    const colors=['#f07828','#12699b'];
    hazards.push({lane:nextLane,y:105,kind,color:colors[Math.floor(Math.random()*colors.length)]});
  }

  function start() {
    if(state!=='ready')return;
    state='playing';startedAt=performance.now();lastTime=startedAt;elapsed=0;spawnIn=1.8;message.textContent='Switch lanes, jump, and duck. The Institute is ahead.';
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
    const dt=lastTime?Math.min(.035,(now-lastTime)/1000):0;
    lastTime=now;elapsed=Math.min(MAX_SECONDS,(now-startedAt)/1000);
    const speed=220+elapsed*1.25;
    roadOffset=(roadOffset+speed*dt)%88;
    jumpLeft=Math.max(0,jumpLeft-dt);
    duckLeft=Math.max(0,duckLeft-dt);
    spawnIn-=dt;
    if(spawnIn<=0){spawnHazard();spawnIn=Math.max(.68,1.5-elapsed*.0045)+Math.random()*.15;}
    for(const hazard of hazards)hazard.y+=speed*dt*(hazard.kind==='snowball'?1.04:.96);
    hazards=hazards.filter(hazard=>hazard.y<H+40);
    for(const hazard of hazards){
      const inCollisionZone=hazard.y>=PLAYER_Y-29&&hazard.y<=PLAYER_Y+20;
      const jumpedOver=['snowball','bauble'].includes(hazard.kind)&&jumpHeight()>42;
      const duckedUnder=hazard.kind==='garland'&&duckLeft>0&&jumpLeft<=0;
      if(hazard.lane===lane&&inCollisionZone&&!jumpedOver&&!duckedUnder){endRun();break;}
    }
    if(state==='playing'&&elapsed>=MAX_SECONDS)endRun(true);
    showTime();draw();
    if(state==='playing')requestAnimationFrame(loop);
  }

  function reset() {
    state='ready';lane=1;santaX=480;hazards=[];elapsed=0;jumpLeft=0;duckLeft=0;roadOffset=0;spawnIn=1.8;previousLane=1;
    result.hidden=true;message.textContent='Press a key or tap a control to start.';showTime();draw();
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
  showTime();draw();
})();
