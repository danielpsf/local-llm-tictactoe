// Plays every human move sequence vs each game's computer, plus restart-race checks. Usage (repo root): [GAMES_DIR=games/laptop] node tools/test.js [names...]
const {JSDOM}=require('jsdom'),fs=require('fs');
const DIR=process.env.GAMES_DIR||'games';
const W=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const win=b=>{for(const[a,c,d]of W)if(b[a]&&b[a]===b[c]&&b[a]===b[d])return b[a];return b.every(Boolean)?'D':null};
const cfgs={
  muse:{restart:'#restart',cpu:(d,w)=>{const s=d.getElementById('modeSel');s.value='ai';s.dispatchEvent(new w.Event('change'))},pvp:(d,w)=>{const s=d.getElementById('modeSel');s.value='two';s.dispatchEvent(new w.Event('change'))}},
  qwen:{restart:'#restartBtn',cpu:d=>d.getElementById('computerBtn').click(),pvp:d=>d.getElementById('twoPlayersBtn').click()},
  qwen4:{restart:'#restartBtn',cpu:d=>d.getElementById('modeAI').click(),pvp:d=>d.getElementById('mode2p').click()},
  mistral5:{restart:'#restartBtn',cpu:d=>d.querySelector('[data-mode=computer]').click(),pvp:d=>d.querySelector('[data-mode=pvp]').click()},
  inkling:{restart:'#newRoundBtn',cpu:d=>d.getElementById('modeCpu').click(),pvp:d=>d.getElementById('modePvp').click()},
};
// Any other game: find the controls by their visible text.
const pick=(d,re)=>[...d.querySelectorAll('button,option,[role=button],label')].find(e=>re.test(e.textContent)&&!/score/i.test(e.textContent));
const choose=(d,w,re)=>{const e=pick(d,re);if(!e)return;if(e.tagName==='OPTION'){e.parentElement.value=e.value;e.parentElement.dispatchEvent(new w.Event('change',{bubbles:true}))}else e.click()};
cfgs.__auto={restartEl:d=>pick(d,/restart|new round|new game|play again|reset board/i),
  cpu:(d,w)=>choose(d,w,/computer|\bcpu\b|\bai\b/i),pvp:(d,w)=>choose(d,w,/two|2 ?players|pvp|local|human/i)};
const boardCells=d=>{const known=[...d.querySelectorAll('#board > *, #grid > .cell')];if(known.length===9)return known;
  const isCell=c=>c.tagName==='BUTTON'||/cell|square/i.test(c.className);
  const p=[...d.querySelectorAll('*')].find(e=>[...e.children].filter(isCell).length===9);return p?[...p.children].filter(isCell):[]};
let SEED=0;
function load(n){
  let id=0;const q=new Map();
  const dom=new JSDOM(fs.readFileSync(`${DIR}/${n}.html`,'utf8'),{runScripts:'dangerously',pretendToBeVisual:true,
    beforeParse(w){if(SEED!==null){let x=SEED;w.Math.random=()=>((x=(x*1103515245+12345)%2147483648)/2147483648)}w.setTimeout=(fn,ms=0)=>{q.set(++id,{fn,ms});return id};w.clearTimeout=i=>q.delete(i);w.requestAnimationFrame=fn=>w.setTimeout(fn,0)}});
  const d=dom.window.document,cells=()=>boardCells(d);
  const flush=(max=1000)=>{for(let k=0;k<100;k++){const e=[...q].find(([,t])=>t.ms<=max);if(!e)return;q.delete(e[0]);e[1].fn()}};
  // timers longer than 1 s (confetti cleanup, auto-restart) belong to the finished game: run them at each restart
  const purge=()=>{for(const [k,t] of [...q])if(t.ms>1000){q.delete(k);try{t.fn()}catch(e){}}};
  return {d,w:dom.window,flush,purge,board:()=>cells().map(c=>c.textContent.trim()||c.dataset.mark||(c.querySelector('.mark.x')||c.classList.contains('is-x')||/[-:] X$/.test(c.getAttribute('aria-label')||'')?'X':c.querySelector('.mark.o')||c.classList.contains('is-o')||/[-:] O$/.test(c.getAttribute('aria-label')||'')?'O':'')),click:i=>cells()[i].click(),
    key:k=>d.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:k,bubbles:true}))};
}
const names=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync(DIR).filter(f=>f.endsWith('.html')).map(f=>f.slice(0,-5));
for(const n of names){
  const c=(DIR==='games'&&cfgs[n])||cfgs.__auto;
  const rs=d=>c.restartEl?c.restartEl(d):d.querySelector(c.restart);
  const g=load(n),restart=()=>{rs(g.d).click();g.flush()};
  c.cpu(g.d,g.w);g.flush();
  let games=0,losses=0,draws=0,cpuWins=0,stuck=0;
  const play=seq=>{restart();g.purge();for(const m of seq){g.click(m);g.flush()}return g.board()};
  const dfs=seq=>{if(seq.length>5){stuck++;return}const b=play(seq),r=win(b);if(r){games++;r==='X'?losses++:r==='O'?cpuWins++:draws++;return}
    if(seq.length&&b.filter(x=>x==='O').length!==seq.length){stuck++;return}
    b.forEach((v,i)=>{if(!v)dfs([...seq,i])})};
  dfs([]);
  restart();g.click(0);rs(g.d).click();g.flush(100000);
  const rb=g.board(),race1=rb.filter(Boolean).length?`BUG ${JSON.stringify(rb)}`:'ok';
  c.pvp(g.d,g.w);g.flush();restart();for(const m of [0,3,1,4,2])g.click(m);rs(g.d).click();g.flush();g.click(4);g.flush(100000);
  const race2=g.board()[4]==='X'?'ok':`BUG new game wiped ${JSON.stringify(g.board())}`;
  restart();g.key('5');g.flush();const kb=g.board()[4]?'works from page':'needs focus in board';
  SEED=null;const r=load(n);c.cpu(r.d,r.w);r.flush();let rl=0;for(let t=0;t<3000;t++){rs(r.d).click();r.purge();r.flush();for(let k=0;k<9;k++){const b=r.board();if(win(b))break;const e=b.map((v,i)=>v?-1:i).filter(i=>i>=0);r.click(e[Math.floor(Math.random()*e.length)]);r.flush()}if(win(r.board())==='X')rl++}SEED=0;
  console.log(n,JSON.stringify({random_trials_3000_cpu_losses:rl,games,cpu_losses:losses,draws,cpuWins,stuck,restart_during_cpu_turn:race1,restart_after_game_end:race2,key_1to9:kb}));
}
