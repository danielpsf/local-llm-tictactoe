// Plays every human move sequence vs each game's computer, plus restart-race checks. Usage (repo root): node tools/test.js [names...]
const {JSDOM}=require('jsdom'),fs=require('fs');
const W=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const win=b=>{for(const[a,c,d]of W)if(b[a]&&b[a]===b[c]&&b[a]===b[d])return b[a];return b.every(Boolean)?'D':null};
const cfgs={
  muse:{restart:'#restart',cpu:(d,w)=>{const s=d.getElementById('modeSel');s.value='ai';s.dispatchEvent(new w.Event('change'))},pvp:(d,w)=>{const s=d.getElementById('modeSel');s.value='two';s.dispatchEvent(new w.Event('change'))}},
  qwen:{restart:'#restartBtn',cpu:d=>d.getElementById('computerBtn').click(),pvp:d=>d.getElementById('twoPlayersBtn').click()},
  qwen4:{restart:'#restartBtn',cpu:d=>d.getElementById('modeAI').click(),pvp:d=>d.getElementById('mode2p').click()},
  mistral5:{restart:'#restartBtn',cpu:d=>d.querySelector('[data-mode=computer]').click(),pvp:d=>d.querySelector('[data-mode=pvp]').click()},
  inkling:{restart:'#newRoundBtn',cpu:d=>d.getElementById('modeCpu').click(),pvp:d=>d.getElementById('modePvp').click()},
};
let SEED=0;
function load(n){
  let id=0;const q=new Map();
  const dom=new JSDOM(fs.readFileSync(`games/${n}.html`,'utf8'),{runScripts:'dangerously',pretendToBeVisual:true,
    beforeParse(w){if(SEED!==null){let x=SEED;w.Math.random=()=>((x=(x*1103515245+12345)%2147483648)/2147483648)}w.setTimeout=(fn,ms=0)=>{q.set(++id,{fn,ms});return id};w.clearTimeout=i=>q.delete(i);w.requestAnimationFrame=fn=>w.setTimeout(fn,0)}});
  const d=dom.window.document,cells=()=>[...d.querySelectorAll('#board > *, #grid > .cell')];
  const flush=(max=1000)=>{for(let k=0;k<100;k++){const e=[...q].find(([,t])=>t.ms<=max);if(!e)return;q.delete(e[0]);e[1].fn()}};
  return {d,w:dom.window,flush,board:()=>cells().map(c=>c.textContent.trim()||c.dataset.mark||(c.querySelector('.mark.x')?'X':c.querySelector('.mark.o')?'O':'')),click:i=>cells()[i].click(),
    key:k=>d.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:k,bubbles:true}))};
}
const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(cfgs).filter(n=>fs.existsSync(`games/${n}.html`));
for(const n of names){
  const c=cfgs[n]||cfgs.__auto;if(!c){console.log(n,'no config');continue}
  const g=load(n),restart=()=>{g.d.querySelector(c.restart).click();g.flush()};
  c.cpu(g.d,g.w);g.flush();
  let games=0,losses=0,draws=0,cpuWins=0,stuck=0;
  const play=seq=>{restart();for(const m of seq){g.click(m);g.flush()}return g.board()};
  const dfs=seq=>{const b=play(seq),r=win(b);if(r){games++;r==='X'?losses++:r==='O'?cpuWins++:draws++;return}
    if(seq.length&&b.filter(x=>x==='O').length!==seq.length){stuck++;return}
    b.forEach((v,i)=>{if(!v)dfs([...seq,i])})};
  dfs([]);
  restart();g.click(0);g.d.querySelector(c.restart).click();g.flush(100000);
  const rb=g.board(),race1=rb.filter(Boolean).length?`BUG ${JSON.stringify(rb)}`:'ok';
  c.pvp(g.d,g.w);g.flush();restart();for(const m of [0,3,1,4,2])g.click(m);g.d.querySelector(c.restart).click();g.flush();g.click(4);g.flush(100000);
  const race2=g.board()[4]==='X'?'ok':`BUG new game wiped ${JSON.stringify(g.board())}`;
  restart();g.key('5');g.flush();const kb=g.board()[4]?'works from page':'needs focus in board';
  SEED=null;const r=load(n);c.cpu(r.d,r.w);r.flush();let rl=0;for(let t=0;t<3000;t++){r.d.querySelector(c.restart).click();r.flush();for(let k=0;k<9;k++){const b=r.board();if(win(b))break;const e=b.map((v,i)=>v?-1:i).filter(i=>i>=0);r.click(e[Math.floor(Math.random()*e.length)]);r.flush()}if(win(r.board())==='X')rl++}SEED=0;
  console.log(n,JSON.stringify({random_trials_3000_cpu_losses:rl,games,cpu_losses:losses,draws,cpuWins,stuck,restart_during_cpu_turn:race1,restart_after_game_end:race2,key_1to9:kb}));
}
