require('./tune.js');const {SKILLS,TRICKS,CHARMS,mods,slots,chargeRate,reward}=Data;
const R=Math.random,pick=a=>a[Math.floor(R()*a.length)];
const pri=['heart','kindle','nose','paws','quick','bane','bag','heart','kindle','wind','tail2','streak','eye','ember','paws','ready','rest','bane','bag','paws','heart','kindle','swarm','home','ember','tail3','streak','spark','quick','haggle','master','wind','bane','ember','quick','nose','nose','ready'];
const camp=+process.argv[2]||12;const byRun=[];let wins=[],lev=[];
for(let C=0;C<camp;C++){const sk={},lit={},tr=['pounce'];let e=0,won=0;
 for(let run=1;run<=40&&!won;run++){let max=3+(sk.heart||0),h=max,ch=sk.bag?[pick(CHARMS).id]:[],coins=0,node=null,played=0,earned=0;
  const gain=()=>{const o=CHARMS.filter(c=>!ch.includes(c.id));if(!o.length)return;const id=pick(o).id;ch.push(id);if(id==='thermos'){max++;h++}};
  while(h>0){const opts=node?node.next.map(i=>World.NODES[i]):World.NODES.slice(0,3);if(!opts.length){won=run;break}
   const nn=pick(opts);if(nn.type==='camp'){h=Math.min(max,h+1+(sk.rest||0));node=nn;continue}
   if(nn.type==='shop'){for(let k=0,P;k<3&&coins>=(P=(60+ch.length*12)*(sk.haggle?.75:1));k++){coins-=P;gain()}node=nn;continue}if(nn.type==='shrine'){R()<.5?gain():h=Math.min(max,h+1);node=nn;continue}
   const def=World.levelDef(nn.level),m=mods(sk,ch,def),eq=tr.slice(-slots(sk));const chg=eq.map(()=>.35*(sk.ready||0));let last=0;
   const r=playLevel(def,m,def.moves,b=>{const g=b.gems-last;last=b.gems;eq.forEach((t,k)=>{const T=TRICKS.find(x=>x.id===t);chg[k]+=g*chargeRate(sk,ch)/T.need;if(chg[k]>=1&&!b.won()){chg[k]=0;const c=[];b.g.forEach((p,i)=>p&&p.t==='gem'&&c.push(i));b.trick(t,pick(c));last=b.gems}})});
   played++;if(!r.win){h--;continue}
   const w=reward(def,r.left,r.b.startMoves,!lit[nn.level],sk,ch,0);lit[nn.level]=1;coins+=w.coins;e+=w.embers;earned+=w.embers;node=nn;if(def.hard||def.boss)gain();
   if(def.boss){if(sk.home)h=max;const t=TRICKS.find(t=>t.from===def.land);if(!tr.includes(t.id))tr.push(t.id)}}
  (byRun[run]=byRun[run]||[]).push([won?6:node?node.land+node.row/11:0,earned,played]);
  for(let go=1;go;){go=0;for(const id of pri){const s=SKILLS.find(x=>x.id===id),k=sk[id]||0;const want=pri.filter(x=>x===id).length;if(k>=s.cost.length||(s.need&&!sk[s.need]))continue;if(e>=s.cost[k]){e-=s.cost[k];sk[id]=k+1;go=1;break}else break}if(!go){const o=SKILLS.filter(s=>(sk[s.id]||0)<s.cost.length&&(!s.need||sk[s.need])&&e>=s.cost[sk[s.id]||0]);if(o.length&&R()<.6){const s=pick(o);e-=s.cost[sk[s.id]||0];sk[s.id]=(sk[s.id]||0)+1;go=1}}}
 }wins.push(won||99);lev.push(Object.keys(lit).length)}
byRun.forEach((a,i)=>{const av=k=>(a.reduce((s,x)=>s+x[k],0)/a.length).toFixed(1);console.log('run',i,'n',a.length,'reach',av(0),'embers',av(1),'levels',av(2))});
console.log('first win on run',wins.sort((a,b)=>a-b).join(' '),'lit',lev.join(' '),'total cost',SKILLS.reduce((s,x)=>s+x.cost.reduce((a,b)=>a+b),0));
