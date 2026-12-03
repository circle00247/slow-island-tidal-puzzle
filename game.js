(() => {
  'use strict';
  const N=0,E=1,S=2,W=3;
  const levels=[
    {title:'泉水的方向',chapter:'第一章 · 初见泉眼',plants:2,water:12,route:[[0,0,'source',[E]],[0,1,'straight',[E,W]],[0,2,'tee',[E,W,S]],[0,3,'straight',[E,W]],[0,4,'straight',[E,W]],[0,5,'elbow',[W,S]],[1,2,'straight',[N,S]],[1,5,'straight',[N,S]],[2,2,'elbow',[N,E]],[2,3,'plant',[W]],[2,5,'straight',[N,S]],[3,5,'straight',[N,S]],[4,5,'straight',[N,S]],[5,5,'plant',[N]]],gate:null,hint:'泉眼在左上角。先沿着顶边找出主河道，再留意中途向下分出的支流。'},
    {title:'月光下的分水岭',chapter:'第一章 · 潮汐初现',plants:3,water:16,route:[[0,0,'source',[E]],[0,1,'straight',[E,W]],[0,2,'tee',[E,W,S]],[0,3,'straight',[E,W]],[0,4,'elbow',[W,S]],[1,2,'straight',[N,S]],[1,4,'tee',[N,S,W]],[1,5,'plant',[W]],[2,2,'elbow',[N,E]],[2,3,'plant',[W]],[2,4,'straight',[N,S]],[3,2,'straight',[N,S]],[3,4,'elbow',[N,W]],[3,3,'plant',[E]],[4,2,'straight',[N,S]],[5,2,'elbow',[N,E]],[5,3,'straight',[E,W]],[5,4,'straight',[E,W]],[5,5,'plant',[W]]],gate:{r:1,c:4,closed:[N,S,W],open:[N,S,E],label:'潮'},hint:'这座岛有三株植物，还有一扇潮汐门。放水后门会转向，观察它的开口再规划下一次。'},
    {title:'双潮回环',chapter:'第二章 · 潮汐回环',plants:3,water:19,route:[[0,0,'source',[E]],[0,1,'straight',[E,W]],[0,2,'tee',[E,W,S]],[0,3,'straight',[E,W]],[0,4,'tee',[E,W,S]],[0,5,'elbow',[W,S]],[1,2,'straight',[N,S]],[1,4,'straight',[N,S]],[1,5,'straight',[N,S]],[2,2,'elbow',[N,E]],[2,3,'plant',[W]],[2,4,'elbow',[N,S]],[2,5,'tee',[N,S,W]],[3,5,'straight',[N,S]],[4,5,'elbow',[N,W]],[4,4,'straight',[E,W]],[4,3,'plant',[E]],[5,5,'elbow',[N,W]],[5,4,'straight',[E,W]],[5,3,'elbow',[N,E]],[5,2,'straight',[E,W]],[5,1,'plant',[E]]],gate:{r:2,c:4,closed:[N,S],open:[E,W],label:'潮'},hint:'两扇潮汐门改变水路方向。先让主路贯通，再利用下一次涨潮连接侧边的植物。'}
  ];
  const boardEl=document.querySelector('#board'), statusEl=document.querySelector('#status-message'), toastEl=document.querySelector('#toast');
  let levelIndex=0, rotations=new Map(), tide=0, waterUsed=0, waterAvailable=0, reached=new Set(), levelComplete=new Set(), sfx=true, toastTimer;
  const dirName=['北','东','南','西'];
  const key=(r,c)=>`${r},${c}`;
  const mod=(n,m)=>((n%m)+m)%m;
  function level(){return levels[levelIndex]}
  function currentConnectors(cell){
    if(cell.kind==='source'||cell.kind==='plant')return cell.base;
    if(cell.kind==='gate')return (tide%2===0?cell.closed:cell.open).map(d=>mod(d+(rotations.get(key(cell.r,cell.c))||0),4));
    return cell.base.map(d=>mod(d+(rotations.get(key(cell.r,cell.c))||0),4));
  }
  function cells(){return new Map(level().route.map(([r,c,kind,base])=>[key(r,c),{r,c,kind,base,...(level().gate&&level().gate.r===r&&level().gate.c===c?{closed:level().gate.closed,open:level().gate.open}: {})}]))}
  function svgFor(connectors){
    const center=50,outer=5;
    const ends=connectors.map(d=>{switch(d){case N:return [center,outer];case E:return [95,center];case S:return [center,95];default:return [outer,center]}});
    let path='';
    if(ends.length===2){const [a,b]=ends;const opposite=(a[0]+b[0]===100&&a[1]+b[1]===100);path=opposite?`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`:`M ${a[0]} ${a[1]} Q 50 50 ${b[0]} ${b[1]}`}
    else if(ends.length===3){path=ends.map(p=>`M 50 50 L ${p[0]} ${p[1]}`).join(' ')}
    else if(ends.length===1){const p=ends[0];path=`M 50 50 L ${p[0]} ${p[1]}`}
    return `<svg class="pipe-svg" viewBox="0 0 100 100" aria-hidden="true"><path class="pipe-path" d="${path}"/><path class="pipe-core" d="${path}"/></svg>`;
  }
  function render(){
    const L=level(), map=cells();
    document.querySelector('#chapter-label').textContent=L.chapter;document.querySelector('#level-title').textContent=L.title;document.querySelector('#objective-title').textContent=L.plants===2?'唤醒岛上的新芽':`唤醒 ${L.plants} 株岛屿植物`;document.querySelector('#objective-copy').textContent=`让泉水经过所有植物。需要 ${L.plants} 株都得到灌溉。`;
    boardEl.innerHTML='';
    for(let r=0;r<6;r++)for(let c=0;c<6;c++){
      const cell=map.get(key(r,c)),tile=document.createElement('button');tile.className='tile';tile.setAttribute('role','gridcell');tile.setAttribute('aria-label',cell?`${cell.kind==='source'?'泉眼':cell.kind==='plant'?'植物':'水道'}，${r+1}行${c+1}列`: `空地，${r+1}行${c+1}列`);
      if(!cell){tile.classList.add('empty');tile.disabled=true;tile.tabIndex=-1}
      else{
        tile.dataset.cell=key(r,c);const connectors=currentConnectors(cell);tile.innerHTML=cell.kind==='plant'?`<span class="plant-emoji">${reached.has(key(r,c))?'🌼':'🌱'}</span>`:svgFor(connectors);
        if(cell.kind==='source')tile.classList.add('source');else if(cell.kind==='plant'){tile.classList.add('plant');if(reached.has(key(r,c)))tile.classList.add('reached')}else{tile.classList.add('pipe');if(cell.kind==='gate'){tile.classList.add('gate');if(tide%2===1)tile.classList.add('open')}if(reached.has(key(r,c)))tile.classList.add('flowing');tile.addEventListener('click',()=>rotate(cell))}
        if(reached.has(key(r,c)))tile.classList.add('flowing');
        if(cell.kind==='gate')tile.setAttribute('aria-label',`潮汐门，${tide%2===0?'涨潮':'退潮'}，点击旋转`);
      }
      boardEl.appendChild(tile);
    }
    const plants=[...map.values()].filter(x=>x.kind==='plant');document.querySelector('#plant-progress').innerHTML=plants.map((p,i)=>`<span class="plant-chip ${reached.has(key(p.r,p.c))?'done':''}">${reached.has(key(p.r,p.c))?'🌼':'🌱'} 植物 ${i+1}</span>`).join('');
    document.querySelector('#water-left').textContent=Math.max(0,L.water-waterUsed);document.querySelector('#water-total').textContent=L.water;document.querySelector('#water-bar').style.width=`${Math.max(0,(L.water-waterUsed)/L.water*100)}%`;document.querySelector('#move-count').textContent=rotations.size?Array.from(rotations.values()).reduce((a,b)=>a+b,0):0;
    const isHigh=tide%2===0;document.querySelector('#tide-name').textContent=isHigh?'涨潮':'退潮';document.querySelector('#tide-icon').textContent=isHigh?'🌤️':'🌙';document.querySelector('#tide-description').textContent=level().gate?(isHigh?'潮汐门连接南北水道':'潮汐门连接东西水道'):'水道稳定，适合观察';document.querySelector('#tide-dots').innerHTML=Array.from({length:4},(_,i)=>`<i class="${i===tide%4?'active':''}"></i>`).join('');
    document.querySelector('#hint-text').textContent=L.hint;document.querySelector('#hint-button').onclick=showHint;document.querySelector('#release-button').disabled=levelComplete.has(levelIndex);
    document.querySelector('#level-buttons').innerHTML=levels.map((x,i)=>`<button class="level-button ${i===levelIndex?'active':''} ${i>0&&!levelComplete.has(i-1)?'locked':''}" ${i>0&&!levelComplete.has(i-1)?'disabled':''} aria-label="第${i+1}关${levelComplete.has(i)?'已完成':''}">${levelComplete.has(i)?'✓':String(i+1).padStart(2,'0')}</button>`).join('');
    [...document.querySelectorAll('.level-button')].forEach((b,i)=>b.addEventListener('click',()=>selectLevel(i)));
  }
  function rotate(cell){if(levelComplete.has(levelIndex))return;const k=key(cell.r,cell.c),next=mod((rotations.get(k)||0)+1,4);rotations.set(k,next);playTone(360+next*45,.035);render();statusEl.textContent=`${cell.kind==='gate'?'潮汐门':'水道'}已旋转。检查相邻开口是否对齐。`}
  function showHint(){const L=level();statusEl.textContent=L.hint;toast(L.hint)}
  function findFlow(){
    const map=cells(),source=[...map.values()].find(x=>x.kind==='source');if(!source)return {seen:new Set(),plants:[]};
    const seen=new Set([key(source.r,source.c)]),queue=[source];
    while(queue.length){const here=queue.shift(),dirs=currentConnectors(here);for(const d of dirs){const dr=[-1,0,1,0][d],dc=[0,1,0,-1][d],next=map.get(key(here.r+dr,here.c+dc));if(!next||seen.has(key(next.r,next.c)))continue;if(!currentConnectors(next).includes(mod(d+2,4)))continue;seen.add(key(next.r,next.c));queue.push(next)}}
    const plants=[...map.values()].filter(x=>x.kind==='plant'&&seen.has(key(x.r,x.c)));return {seen,plants};
  }
  function releaseWater(){if(levelComplete.has(levelIndex))return;const L=level(),flow=findFlow(),pipeCount=[...flow.seen].filter(k=>mapKind(k)==='pipe'||mapKind(k)==='gate').length;
    if(pipeCount>L.water-waterUsed){statusEl.textContent='水量暂时不够到达这么远。调整路线后再试试。';toast('这条路线超过了可用水量，试试更短的路径。');playTone(190,.08);return}
    waterUsed+=pipeCount;reached=new Set(flow.seen);tide++;render();
    if(flow.plants.length===L.plants){levelComplete.add(levelIndex);document.querySelector('#release-button').disabled=true;document.querySelector('#success-copy').textContent=`水流经过了全部 ${L.plants} 株植物，岛上的新叶正在舒展。`;document.querySelector('#star-result').textContent=waterUsed<=L.water*.65?'✦ ✦ ✦':waterUsed<=L.water*.85?'✦ ✦ ◇':'✦ ◇ ◇';document.querySelector('#next-level-button').textContent=levelIndex<levels.length-1?'去下一座岛 ↗':'再看一遍小岛 ↗';document.querySelector('#success-dialog').showModal();playTone(650,.13);setTimeout(()=>playTone(820,.17),130);statusEl.textContent='全部植物都喝到水了，小岛恢复了生机。'}else{const missing=L.plants-flow.plants.length;statusEl.textContent=flow.plants.length?`水流到了 ${flow.plants.length} 株植物，还有 ${missing} 株在等水。`:'水流没有找到植物。调整水道，下一次一定能接通。';toast(flow.plants.length?`还有 ${missing} 株植物没有接通。潮汐已经变化。`:'这次水没有接上植物，潮汐已经变化。');playTone(280,.07)}
  }
  function mapKind(k){const [r,c]=k.split(',').map(Number),cell=cells().get(key(r,c));return cell?.kind}
  function reset(){rotations=new Map();tide=0;waterUsed=0;reached=new Set();render();statusEl.textContent='棋盘已恢复。点击水道，重新规划路线。'}
  function selectLevel(i){if(i>0&&!levelComplete.has(i-1))return;levelIndex=i;rotations=new Map();tide=0;waterUsed=0;reached=new Set();render();statusEl.textContent='点击水道旋转它，规划一条通往植物的路线。'}
  function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2800)}
  function playTone(freq,duration){if(!sfx)return;try{const ctx=new(window.AudioContext||window.webkitAudioContext)(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.035,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);osc.onended=()=>ctx.close()}catch(_){}}
  document.querySelector('#release-button').addEventListener('click',releaseWater);document.querySelector('#reset-button').addEventListener('click',reset);document.querySelector('#help-button').addEventListener('click',()=>document.querySelector('#help-dialog').showModal());document.querySelector('#sound-toggle').addEventListener('click',e=>{sfx=!sfx;e.currentTarget.textContent=sfx?'♫':'♪';toast(sfx?'音效已开启':'音效已关闭')});document.querySelector('#next-level-button').addEventListener('click',e=>{e.preventDefault();document.querySelector('#success-dialog').close();if(levelIndex<levels.length-1)selectLevel(levelIndex+1);else toast('感谢你陪小岛走过这段旅程。')});document.querySelector('.modal-secondary').addEventListener('click',()=>document.querySelector('#success-dialog').close());
  render();
})();
