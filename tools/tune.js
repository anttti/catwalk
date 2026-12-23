const fs=require('fs');const D=require('path').join(__dirname,'../js/');require(D+'engine.js');require(D+'levels.js');require(D+'data.js');
const N=+process.argv[2]||60;
// a casual player: usually finds one of the better moves, not always the best
function pickMove(b){const L=b.legal().map(m=>[b.worth(m[0],m[1]),m]).sort((x,y)=>y[0]-x[0]);if(!L.length)return null;const r=Math.random();const k=r<.6?0:r<.8?1:r<.9?2:Math.floor(Math.random()*L.length);return L[Math.min(k,L.length-1)][1];}
globalThis.playLevel=function(def,mods,lim,onTurn){const d={...def,moves:lim};const b=new Board(d,mods);let used=0;while(!b.won()&&b.moves>0){if(onTurn){onTurn(b);if(b.won())break;}const m=pickMove(b);if(!m)break;b.swap(...m);used++;if(b.n!==b.g.filter((p,i)=>p||b.hole[i]).length&&!b.won()){globalThis.gaps=(globalThis.gaps||0)+1}}return{win:b.won(),used,left:b.moves,b}};
globalThis.kitted=function(def,lim,l){const c=[...Data.CHARMS].sort(()=>Math.random()-.5).slice(0,[0,2,5,7,9,11][l]).map(x=>x.id);let chg=0,last=0;const m=Data.mods({},c,def);return playLevel(def,m,lim,b=>{chg+=(b.gems-last)*(c.includes('storm')?1.3:1);last=b.gems;if(chg>=34&&!b.won()){chg=0;const q=[];b.g.forEach((p,i)=>p&&p.t==='gem'&&q.push(i));b.trick('pounce',q[Math.random()*q.length|0]);last=b.gems}})};
if(require.main===module){
const target=[.9,.74,.62,.52,.43,.36];const moves=[],hp=[];const t0=Date.now();
for(let n=1;n<=150;n++){const def=World.levelDef(n),l=def.land;const q=target[l]-(def.hard?.06:0);
 if(def.boss){const dm=[];for(let k=0;k<N*3;k++){const r=kitted({...def,boss:{...def.boss,hp:9999}},def.moves,l);dm.push(9999-r.b.boss.hp);}dm.sort((a,b)=>a-b);const Q=[.85,.68,.56,.47,.4,.34][l];hp.push(Math.round(dm[Math.floor(dm.length*(1-Q))]/5)*5);moves.push(def.moves);continue;}
 let m,z=1,D2=def;for(let t=0;t<9;t++){World.SIZE[n]=z;World.clear(n);D2=World.levelDef(n);const u=[];for(let k=0;k<N;k++)u.push(90-kitted(D2,90,l).left);u.sort((a,b)=>a-b);m=u[Math.floor(N*q)]+(l===0?2:0);const lo=l?14:12;if(m<lo&&z>=1&&z<3.6)z+=.25;else if(m>33&&z<=1&&z>.4)z-=.15;else break;}
 if(z===1)delete World.SIZE[n];else World.SIZE[n]=+z.toFixed(2);moves.push(Math.max(10,m));}
console.log('sec',(Date.now()-t0)/1000,'gaps',globalThis.gaps);
for(let l=0;l<6;l++)console.log(l,moves.slice(l*25,l*25+25).join(' '),'hp',hp[l]);
for(let n=1;n<=150;n++)if(moves[n-1]>38)console.log('long',n,World.levelDef(n).kind,World.levelDef(n).shape,JSON.stringify(World.levelDef(n).goals),moves[n-1]);
if(process.argv[3]){const f=D+'levels.js';let s=fs.readFileSync(f,'utf8');s=s.replace(/\/\*TUNED\*\/.*\/\*END\*\//,`/*TUNED*/const MOVES = [${moves}], BOSS_HP = [${hp}], SIZE = ${JSON.stringify(World.SIZE)};/*END*/`);fs.writeFileSync(f,s);}
}
