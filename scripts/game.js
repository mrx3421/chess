const BOARDS=[["چوبی",0,"#f0d9b5","#b58863"],["اقیانوس",20,"#dee3e6","#6f93ad"],["یخی",25,"#eef8ff","#8fc1e3"],["گل‌رز",30,"#fde4ec","#d6819c"],["بنفش",35,"#e9e1f5","#8a6cb5"],["شنی",40,"#fbefcf","#cfa55b"],["مرمر",50,"#e8e8e8","#8b8f94"],["آتشین",60,"#ffe0c2","#c4512d"],["شب",75,"#8a94a8","#444c5e"]];
const SETS=[["کلاسیک",0,"#fff","#333","#111"],["عاج",20,"#fff3d6","#5a3420","#2b1708"],["سرخ و آبی",30,"#ff6b6b","#2f5fd0","#101030"],["طلا و نقره",40,"#ffd23f","#aeb7c2","#4a3600"],["جنگل",45,"#c7f0a8","#1f6b45","#0b2a1a"],["نئون",60,"#39f6ff","#ff3fd0","#12002b"],["یاقوت",70,"#ffd0dc","#9b1035","#3d0010"],["سلطنتی",90,"#ffe680","#4b2491","#1a0840"]];
const GLYPH={p:"♟",n:"♞",b:"♝",r:"♜",q:"♛",k:"♚"},VAL={p:100,n:320,b:330,r:500,q:900,k:0};
const LEVEL=[["آسان",400],["متوسط",800],["سخت",1200],["حرفه‌ای",1800],["استاک‌فیش حداکثر",3000]];
const SOUNDS=[["کلاسیک",0,"sine",440],["چوبی",20,"triangle",220],["رترو",30,"square",330],["فضایی",45,"sawtooth",520],["زنگ",60,"sine",880]];
const $=s=>document.querySelector(s);
let db={players:{},me:"بازیکن"};
try{db=JSON.parse(localStorage.getItem("chess"))||db}catch(e){}
const save=()=>{try{localStorage.setItem("chess",JSON.stringify(db))}catch(e){}};
const me=()=>db.players[db.me]??={sounds:[0],sound:0,points:50,rating:800,w:0,d:0,l:0,boards:[0],sets:[0],board:0,set:0};
const rank=r=>r>=1600?"👑 استاد بزرگ":r>=1400?"💎 استاد":r>=1200?"🥇 طلایی":r>=1000?"🥈 نقره‌ای":r>=800?"🥉 برنزی":"🌱 تازه‌کار";
let queued=null;
const settingDefs=[['premove','پیش‌حرکت (Premove)','ثبت حرکت هنگام نوبت حریف؛ فقط اگر پس از پاسخ او قانونی باشد اجرا می‌شود.'],['moves','نشانگر حرکت‌های ممکن','نقطه روی مقصدهای قانونی مهره انتخاب‌شده.'],['threat','مهره‌های زیر ضرب','حاشیه قرمز دور مهره‌های شما که حریف به آن‌ها حمله می‌کند.'],['legal','نمایش خانه‌های مجاز','حاشیه روی خانه‌های مقصد مجاز؛ مستقل از نقطه‌ها.'],['last','آخرین حرکت','رنگی کردن مبدا و مقصد آخرین حرکت.'],['capture','مشخص کردن گرفتن مهره','حلقه قرمز روی مقصدهای قابل گرفتن.'],['check','نمایش کیش','مشخص کردن شاه در وضعیت کیش.']];
const settings=()=>{const u=me();u.gameSettings??={premove:true,moves:true,threat:true,legal:false,last:true,capture:true,check:true};return u.gameSettings};
function settingsView(v){add(v,'h3','⚙️ تنظیمات بازی');const st=settings();for(const [k,t,d] of settingDefs){const label=add(v,'label');label.style.cssText='display:block;padding:10px;border-bottom:1px solid var(--line)';const c=add(label,'input');c.type='checkbox';c.checked=st[k];c.onchange=()=>{st[k]=c.checked;if(k==='premove'&&!c.checked){queued=null;sel=null}save();render()};label.append(' '+t);add(label,'small',d)}btn(newRow(v),'بازگردانی پیش‌فرض',()=>{delete me().gameSettings;queued=null;save();render()});}
function sideGame(color){const f=game.fen().split(' ');f[1]=color;f[3]='-';return new Chess(f.join(' '))}
function selectMoves(){if(!sel)return [];if(game.turn()===human||mode>4)return game.moves({square:sel,verbose:true});return settings().premove?sideGame(human).moves({square:sel,verbose:true}):[]}
function attacked(sq,by){const x='abcdefgh'.indexOf(sq[0]),y=+sq[1];for(let i=0;i<64;i++){const a=i%8,b=8-Math.floor(i/8),p=game.get('abcdefgh'[a]+b);if(!p||p.color!==by)continue;const dx=x-a,dy=y-b,ax=Math.abs(dx),ay=Math.abs(dy);if(p.type==='p'&&ax===1&&dy===(by==='w'?1:-1))return true;if(p.type==='n'&&ax*ay===2)return true;if(p.type==='k'&&Math.max(ax,ay)===1)return true;const diag=ax===ay&&ax>0,straight=(dx===0)!==(dy===0);if(!((diag&&'bq'.includes(p.type))||(straight&&'rq'.includes(p.type))))continue;let clear=true;for(let j=1;j<Math.max(ax,ay);j++)if(game.get('abcdefgh'[a+j*Math.sign(dx)]+(b+j*Math.sign(dy)))){clear=false;break}if(clear)return true}return false}
let game=new Chess(),mode=1,human="w",sel=null,over="",last=null,tab="play",timer,sf=null,ac;
const NOTES={check:[1,1.5],mate:[1.5,1.2,.75],win:[1,1.25,1.5,2],fork:[2,1,2]};
function play(events,set=me().sound){
  try{
    ac??=new AudioContext();ac.resume();
    const [,,type,base]=SOUNDS[set];
    events.flatMap(e=>NOTES[e]).forEach((x,i)=>{
      const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.14;
      o.type=type;o.frequency.value=base*x;g.gain.setValueAtTime(.12*vol().fx/80+.0001,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);
      o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.14);
    });
  }catch(e){}
}
const vol=()=>db.vol??={music:30,move:70,fx:80};
function audio(){ac??=new AudioContext();if(ac.state==="suspended")ac.resume();return ac}
function tone(type,pts,dur,gain,at=0,attack=.01,wobble=0){
  const a=audio(),t=a.currentTime+at,o=a.createOscillator(),g=a.createGain();o.type=type;
  o.frequency.setValueAtTime(pts[0],t);
  pts.slice(1).forEach((f,i)=>o.frequency.linearRampToValueAtTime(f,t+dur*(i+1)/(pts.length-1)));
  if(wobble){const l=a.createOscillator(),lg=a.createGain();l.frequency.value=11;lg.gain.value=wobble;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+dur)}
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain+.0001,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur);
}
function noise(dur,freq,gain,at=0){
  const a=audio(),t=a.currentTime+at,buf=a.createBuffer(1,a.sampleRate*dur,a.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**2;
  const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();n.buffer=buf;f.type="lowpass";f.frequency.value=freq;g.gain.value=gain;
  n.connect(f).connect(g).connect(a.destination);n.start(t);
}
function moveSound(captured){
  try{
    const v=vol().move/100;if(!v)return;
    const a=audio(),t=a.currentTime;
    const b=a.createBuffer(1,Math.floor(a.sampleRate*.045),a.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(a.sampleRate*.004));
    const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
    n.buffer=b;f.type="bandpass";f.frequency.value=captured?1500:2100;f.Q.value=.7;g.gain.value=.65*v;
    n.connect(f).connect(g).connect(a.destination);n.start(t);
    [captured?175:220,440,790].forEach((hz,i)=>{
      const o=a.createOscillator(),h=a.createGain();o.type="sine";o.frequency.value=hz;
      h.gain.setValueAtTime(v*(.23/(i+1)),t);h.gain.exponentialRampToValueAtTime(.0001,t+.055+i*.009);
      o.connect(h).connect(a.destination);o.start(t);o.stop(t+.08);
    });
  }catch(e){}
}
function promoSound(p){
  const v=vol().fx/100;if(!v)return;
  if(p==="q"){noise(.18,9000,v);noise(2,300,v,.15);noise(1.2,180,v,.6)}
  if(p==="r"){tone("sine",[110,30],.7,v);noise(.9,500,v)}
  if(p==="b"){tone("sawtooth",[300,620,580,640,420],1.3,.25*v,0,.12,25);tone("square",[302,615,575,630,415],1.3,.08*v,0,.12,25)}
  if(p==="n"){tone("sawtooth",[900,1400,1100,800,500,300],1.4,.22*v,0,.05,120);noise(.1,700,v,1.45);noise(.1,700,v,1.65)}
}
let beat=0,musicOn=false;
function music(){
  if(musicOn)return;musicOn=true;audio();
  const chords=[[220,262,330],[175,220,262],[196,247,294],[165,196,247]];
  setInterval(()=>{
    const v=vol().music/100;if(!v||document.hidden)return;
    const c=chords[Math.floor(beat/4)%4];
    if(beat%4===0)c.forEach(f=>tone("sine",[f,f],4.4,.06*v,0,1.2));
    tone("triangle",[c[beat%3]*2,c[beat%3]*2],1.4,.05*v,0,.05);beat++;
  },1100);
}
addEventListener("pointerdown",()=>{try{music()}catch(e){}},{once:true});
function welcome(){
  (db.inbox??=[]).unshift({date:new Date().toLocaleDateString("fa-IR"),text:`${db.account.id} عزیز، از ثبت‌نامت سپاسگزاریم! 🎉 به جمع شطرنج‌بازها خوش آمدی. امیدواریم از بازی لذت ببری و پله‌پله تا رنک استاد بزرگ بالا بروی. ♟`});
  save();
}
function profileView(v,u){
  add(v,"h3","📥 صندوق ورودی");
  if(!db.inbox?.length)add(v,"p","پیامی نداری. با ساخت حساب در بخش برترین‌ها اولین پیامت می‌رسد.");
  for(const m of db.inbox||[]){const x=add(v,"p",`${m.text}\n${m.date}`);x.style.cssText="white-space:pre-line;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px"}
  add(v,"h3","📊 آمار");add(v,"p",`برد ${u.w} | تساوی ${u.d} | باخت ${u.l}`);
  add(v,"h3","🔊 تنظیم صدا");
  for(const [k,label] of [["music","موسیقی زمینه"],["move","حرکت مهره‌ها"],["fx","کیش، برد و ترفیع"]]){
    add(v,"label",label);const r=add(v,"input");r.type="range";r.min=0;r.max=100;r.value=vol()[k];
    r.oninput=()=>{vol()[k]=+r.value;save()};r.onchange=()=>{if(k==="move")moveSound();if(k==="fx")play(["check"])};
  }
}
function isFork(m){
  const f=game.fen().split(" ");f[1]=m.color;f[3]="-";
  const hit=new Chess(f.join(" ")).moves({square:m.to,verbose:true})
    .filter(x=>x.captured&&(x.captured==="k"||VAL[x.captured]>VAL[x.piece])).map(x=>x.to);
  return new Set(hit).size>1;
}
function stockfish(){
  const fail=()=>{sf=null;mode=2;botMove();alert("استاک‌فیش بارگذاری نشد؛ سطح شوالیه فعال شد.")};
  try{
    if(!sf){
      sf=new Worker(URL.createObjectURL(new Blob(['importScripts("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js")'],{type:"text/javascript"})));
      sf.onerror=fail;
      sf.onmessage=e=>{
        const m=String(e.data).match(/^bestmove (\w\d)(\w\d)(\w)?/);
        if(m&&!over&&game.turn()!==human)apply({from:m[1],to:m[2],promotion:m[3]});
      };
    }
    sf.postMessage("setoption name Skill Level value "+(mode===3?8:20));
    sf.postMessage("position fen "+game.fen());
    sf.postMessage("go movetime "+(mode===3?500:clock?Math.min(3000,Math.max(100,clock[game.turn()]*30)):3000));
  }catch(e){fail()}
}

const SHAPES={
p:'<path d="M31 80C34 70 43 64 43 50H36Q35 45 41 43C33 35 36 18 50 18S67 35 59 43Q65 45 64 50H57C57 64 66 70 69 80Z"/>',
r:'<path d="M30 80L34 70 37 43 29 37V17H39V25H45V17H55V25H61V17H71V37L63 43 66 70 70 80Z"/>',
n:'<path d="M28 80C29 62 42 58 48 47C40 50 33 49 29 57L17 48C20 38 29 31 34 23L36 9L47 17C68 17 79 36 75 58L72 80Z"/><circle class="d" cx="41" cy="30" r="3.5"/><path class="l" d="M55 24Q70 36 66 62"/>',
b:'<path d="M31 80C38 73 41 67 41 60C29 48 33 33 50 18C67 33 71 48 59 60C59 67 62 73 69 80Z"/><circle cx="50" cy="12" r="6"/><path class="l" d="M58 33L45 48M39 62H61"/>',
q:'<path d="M30 80L16 30L34 52L39 19L50 49L61 19L66 52L84 30L70 80Z"/><circle cx="15" cy="26" r="6"/><circle cx="39" cy="15" r="6"/><circle cx="61" cy="15" r="6"/><circle cx="85" cy="26" r="6"/><path class="l" d="M31 68Q50 61 69 68"/>',
k:'<path d="M45 6H55V14H64V23H55V36H45V23H36V14H45Z"/><path d="M30 80L19 49C18 34 39 30 50 43C61 30 82 34 81 49L70 80Z"/><path class="l" d="M31 68Q50 60 69 68"/>'};
function piece(type,color){
  const [,,white,black,line]=SETS[me().set],c=color==="w"?white:black,id="g"+color;
  const inner=color==="w"?line:"#ffffffaa";
  return `<svg viewBox="0 0 100 100"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" style="stop-color:color-mix(in srgb,${c} 55%,#fff)"/><stop offset=".5" style="stop-color:${c}"/><stop offset="1" style="stop-color:color-mix(in srgb,${c} 70%,#000)"/></linearGradient></defs>
<g fill="url(#${id})" stroke="${line}" stroke-width="3.5" stroke-linejoin="round">${SHAPES[type].replace(/class="l"/g,`style="fill:none;stroke:${inner};stroke-width:3.5"`).replace('class="d"',`style="fill:${inner};stroke:none"`)}
<rect x="23" y="79" width="54" height="9" rx="4"/><rect x="17" y="87" width="66" height="9" rx="4"/></g>
<path d="M27 83H73" stroke="#e8b83a" stroke-width="2.5"/></svg>`;
}
let worker=null,animate=false;
const active=()=>!over&&game.history().length>0&&mode<5;
function keep(){if(demo)return;db.cur=over?null:{pgn:game.pgn(),mode,human,lv,tc,clock};save()}
function think(){
  if(mode===0){botMove();return}
  const fallback=()=>{worker=null;botMove()};
  try{
    const code=`importScripts("https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js");
const VAL=${JSON.stringify(VAL)};let game;
${evaluate}
${search}
onmessage=e=>{game=new Chess(e.data.fen);let best=-1e9,pick;
for(const m of game.moves({verbose:true}).sort(()=>Math.random()-.5)){game.move(m);const s=-search(e.data.depth,-1e9,-best);game.undo();if(s>best){best=s;pick=m}}
postMessage({from:pick.from,to:pick.to,promotion:pick.promotion})}`;
    worker?.terminate();
    worker=new Worker(URL.createObjectURL(new Blob([code],{type:"text/javascript"})));
    worker.onerror=e=>{e.preventDefault();fallback()};
    worker.onmessage=e=>{if(!over&&game.turn()!==human)apply(e.data)};
    worker.postMessage({fen:game.fen(),depth:mode});
  }catch(e){fallback()}
}
function ask(go,cancel){
  if(demo||!active()){go();return}
  const box=$("#promo");box.innerHTML="";
  add(box,"button","تسلیم (باخت ثبت می‌شود)").onclick=()=>{end(human==="w"?"b":"w");go()};
  add(box,"button","ادامه بازی").onclick=cancel||render;
}
const TIERS=[["سرباز صفر",200,"p"],["سرباز دوم",300,"p"],["سرباز یکم",400,"p"],["سرجوخه",500,"p"],["گروهبان",600,"p"],["دژبان آهنین (رخ)",800,"r"],["شوالیه تاریکی (اسب)",1200,"n"],["فیل رزم‌آور",1800,"b"],["وزیر جهانگشا",3000,"q"]];
const MODE=[0,0,0,0,0,1,2,3,4];
const TIMES=[["🚀 برق‌آسا",[[60,0],[60,1],[120,1]]],["⚡ سریع",[[180,0],[180,2],[300,0]]],["⏱ معمولی",[[600,0],[600,5],[900,10]]]];
let demo=true,demoGame=new Chess(),demoTimer=null;
let lv=db.lv??2,tc=db.tc??null,clock=null,tick=Date.now(),toastTimer;
const tname=t=>t?(t[1]?`${t[0]/60} + ${t[1]}`:`${t[0]/60} دقیقه`):"بدون زمان";
const fmt=n=>`${Math.floor(Math.max(n,0)/60)}:${String(Math.floor(Math.max(n,0)%60)).padStart(2,"0")}`;
const TAUNT=["تمام قدرتت همین بود؟ حالا منتظر ضربه واقعی باش.","یک سرباز کمتر، یک قدم نزدیک‌تر به تاجت.","زانو بزن؛ شاید رحم کنم.","این تازه پیش‌درآمد سقوط توست.","سپاهت مثل برگ پاییزی می‌ریزد.","من جنگ‌ها دیده‌ام؛ تو فقط تماشا کن.","غنیمت خوبی بود. بعدی را کی تقدیم می‌کنی؟","قلعه‌ات از شن ساخته شده، جوان.","هر خطای تو، فرمان پیروزی من است.","نقشه‌ات را از ماه‌ها پیش خوانده بودم.","شمشیر من هنوز گرم هم نشده.","یارانت تنهایت می‌گذارند، یکی‌یکی.","تاریخ نام فاتحان را می‌نویسد، نه نام تو را.","عقب بنشین و آبرویت را حفظ کن.","تخت من استوار است؛ تخت تو می‌لرزد.","این ضربه را به خاطر بسپار."];
const ANGRY=["تو داری صبر مرا به چالش می‌کشی!","چطور جرئت کردی به سپاه من دست بزنی؟","خون‌بهای این سرباز را خواهی داد!","گستاخ! این آخرین خنده‌ات بود.","آتش خشم مرا روشن کردی.","فکر کردی با این ضربه می‌لرزم؟","نگهبانان! این بی‌ادب را محاصره کنید!","یک پیروزی کوچک، مغرورت نکند.","تاوان این جسارت سنگین است!","دیگر خبری از مدارا نیست.","یارم را گرفتی؛ تاجت را می‌گیرم.","به تخت من سوگند، پشیمانت می‌کنم!","بخت با تو بود، نه مهارت!","حالا روی واقعی مرا می‌بینی.","سکوت! از این لحظه جنگ تمام‌عیار است.","هر قدمت را زیر نظر دارم، دشمن."];
function king(angry){
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="${angry?"#7d1f1f":"#3b2a63"}"/>
<circle cx="47" cy="55" r="23" fill="#f1c7a0"/><path d="M24 58Q30 96 47 94Q66 96 70 58Q60 74 47 68Q34 74 24 58Z" fill="#ddd"/>
<path d="M23 38L20 12L35 24L47 8L59 24L74 12L71 38Z" fill="#f5c542" stroke="#8a6200" stroke-width="2"/><circle cx="47" cy="29" r="4" fill="#d22"/>
<g stroke="#4a2a10" stroke-width="3.5" fill="none" stroke-linecap="round"><path d="${angry?"M33 43L44 50M61 43L50 50":"M33 46Q38 43 44 46M50 46Q56 43 61 46"}"/><path d="${angry?"M39 72Q47 65 55 72":"M39 68Q49 74 56 65"}"/></g>
<circle cx="39" cy="53" r="2.5"/><circle cx="55" cy="53" r="2.5"/>
${angry?"":'<path d="M82 14L87 24V68H77V24Z" fill="#dfe6ee" stroke="#555"/><path d="M71 68H93V74H71ZM79 74H85V88H79Z" fill="#e8b83a"/>'}</svg>`;
}
function say(botHit,m){
  const names={p:'سرباز',n:'اسب',b:'فیل',r:'رخ',q:'وزیر'};
  const name=names[m.captured]||'مهره';
  const lines=botHit?[`حریف، ${name} تو را گرفت. از اینجا با دقت ادامه بده.`,`با گرفتن ${name} تو، حریف فشار را بیشتر کرد.`]:[`با گرفتن ${name} حریف، ابتکار را به دست بگیر.`,`یک ${name} از سپاه حریف کم شد؛ مراقب پاسخ او باش.`];
  const t=$("#toast");t.innerHTML=king(botHit);add(t,'div',lines[Math.floor(Math.random()*lines.length)]);
  t.hidden=false;t.onclick=()=>t.hidden=true;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,4500);
}
const ADVICE=["برد واقعی را پادشاهانی کردند که به نیکی یاد شدند.|پیروزی با فروتنی، دو بار پیروزی است.|به حریف شکست‌خورده احترام بگذار؛ او به تو فرصت درخشیدن داد.|تاج امروز، ضمانت فردا نیست.|قدرت بی‌انصاف دوام ندارد.|بزرگی پادشاه به بخشش اوست.|برنده‌ی خردمند از برد خود هم درس می‌گیرد.|غرور، اولین رخنه در دیوار قلعه است.|پیروزی‌ات را جشن بگیر، ولی تمرینت را رها نکن.|دست حریف را بفشار؛ جنگ تمام شده است.|شاهِ دانا بعد از فتح، به فکر مردمش است.|امروز بردی؛ فردا از خودت بهتر باش.|هر پیروزی، مسئولیت تازه‌ای می‌آورد.|نام نیک از هر غنیمتی ماندگارتر است.|آن که خشمش را مهار کند، فاتح‌تر است.|قوی‌ترین فاتح کسی است که دل‌ها را به دست آورد.|موفقیت را آرام بپذیر تا شکست را هم آرام بپذیری.|صبرت نتیجه داد؛ آن را فراموش نکن.|بردی که با شرافت باشد، شیرین‌تر است.|هیچ‌کس تنها پیروز نمی‌شود؛ قدر یارانت را بدان.|امروز را جشن بگیر و فردا را بساز.|بلندی مقام را با بلندی اخلاق نگه دار.|فاتح خوب، آموزگار خوبی هم هست.|اشتباه‌های این برد را هم مرور کن.|پیروزی مقصد نیست، ایستگاهی در راه است.|شمشیر خشم را در غلاف نگه دار و مهربان باش.|کسی که فروتن بماند، دیرتر سقوط می‌کند.|از قله که نگاه می‌کنی، راه آمده را از یاد نبر.|دانایی از زور کارسازتر است؛ امروز نشانش دادی.|تخت پادشاهی بر پایه‌ی عدالت استوار می‌ماند.|برد را با لبخند نگه دار، نه با فخر.|حریف قوی‌تر پیدا کن تا رشد کنی.|کامیابی، پاداش حوصله است.|مردم فتح را فراموش می‌کنند، رفتار را نه.|پیروز باش، اما دشمن‌تراش نباش.|یک برد خوب از تمرین‌های بی‌صدا ساخته می‌شود.|به ضعیف‌تر از خودت راه را نشان بده.|آرامشت امروز بهترین سپاهت بود.|شادی‌ات را با دیگران تقسیم کن.|فاتحی که گوش می‌دهد، دوباره فتح می‌کند.|قدرت امانت است، نه دارایی.|هر چه بالاتر می‌روی، آهسته‌تر داوری کن.|امروز شایسته بودی؛ شایسته بمان.|شکست دیروز بود که پیروزی امروز را ساخت.|بزرگ‌ترین غنیمت، تجربه است.|پادشاهِ سپاسگزار، تنها نمی‌ماند.|خوش‌رفتاری، تاجی است که کسی نمی‌رباید.|پیروزی زودگذر است؛ منش ماندگار.|به خودت ببال، بی آنکه دیگری را کوچک کنی.|آفرین! حالا با همان دقت ادامه بده.","شکست پایان راه نیست، آغاز شناخت است.|درختی که خم می‌شود، دیرتر می‌شکند.|هر استادی روزی بارها باخته است.|خشم را کنار بگذار و حرکت اشتباه را پیدا کن.|باختن شرم ندارد؛ نیاموختن حیف است.|امروز تاجت افتاد؛ اراده‌ات را نگه دار.|صبر، سلاح کسی است که دوباره برمی‌خیزد.|دشمن قوی، بهترین آموزگار است.|پیش از حمله، از شاهت مراقبت کن.|عجله، مهره‌ها را به باد می‌دهد.|از خودت ناامید نشو؛ مهارت آرام ساخته می‌شود.|قلعه‌ی ویران را می‌توان محکم‌تر ساخت.|هر باخت یک چراغ در راه تو روشن می‌کند.|نفسی تازه کن؛ ذهن آرام بهتر می‌بیند.|بپذیر، بیاموز و برگرد.|آنکه اشتباهش را می‌بیند، نیمی از راه را رفته است.|شب هر قدر بلند باشد، صبح می‌رسد.|مغلوبِ امروز می‌تواند فاتح فردا باشد.|نقشه عوض کن، هدف را نه.|به تهدید حریف پیش از نقشه‌ی خود نگاه کن.|زمین خوردن بخشی از راه رفتن است.|با خودِ دیروزت رقابت کن.|یک اشتباه، ارزش تو را تعیین نمی‌کند.|کوه را با قدم‌های کوچک فتح می‌کنند.|گاهی عقب‌نشینی، مقدمه‌ی پیشروی است.|مهره‌ی بی‌پشتیبان، دعوت‌نامه‌ای برای حریف است.|تمرینِ کمِ همیشگی از شتاب زیاد بهتر است.|شکستِ شرافتمندانه، احترام می‌آورد.|به برنده تبریک بگو؛ این هم قدرت است.|دانه در تاریکی ریشه می‌دواند.|پیش از هر حرکت، یک بار دیگر بپرس: امن است؟|تجربه بهایی دارد و امروز بخشی از آن را پرداختی.|پادشاه بزرگ از شکست کینه نمی‌سازد.|رود با پایداری از دل سنگ راه باز می‌کند.|گلایه را رها کن، چاره را بجو.|دفعه‌ی بعد مرکز صفحه را از یاد نبر.|کسی که دوباره می‌چیند، هنوز نباخته است.|بردباری، زره دل است.|اشتباه تازه بهتر از تکرار اشتباه قدیمی است.|سختی امروز، توان فرداست.|لازم نیست بی‌نقص باشی؛ کافی است بهتر شوی.|آتشِ شتاب را با آبِ اندیشه خاموش کن.|از بازی لذت ببر؛ برد هم خواهد آمد.|هر پایان، چیدمان تازه‌ای در پی دارد.|حریف را دست‌کم نگیر.|خستگی دشمن پنهان است؛ کمی استراحت کن.|وزیر تنها جنگ را نمی‌برد؛ همه را به میدان بیاور.|شکست، استاد سخت‌گیر ولی صادقی است.|امیدت را از دست نده.|برخیز؛ میدان منتظر توست.","گاهی صلح از هر پیروزی ارزشمندتر است.|وقتی دو طرف استوارند، احترام سزاوار هر دوست.|تساوی یعنی هنوز جا برای بهتر شدن هست.|ترازوی برابر، نشانه‌ی نبردی سخت است.|پادشاه خردمند هر جنگی را تا ویرانی ادامه نمی‌دهد.|نبردی که بازنده ندارد، درس‌های زیادی دارد.|نیم قدم مانده بود؛ آن را پیدا کن.|پایداری‌ات تو را از شکست نجات داد.|برتری را آرام و دقیق به برد تبدیل کن.|در سختی هم راهی برای ماندن هست.|هم‌وزن حریف بودن، دستاورد کمی نیست.|صلح شرافتمندانه، ننگ نیست.|مراقب پات باش؛ راه فرار شاه حریف را ببین.|آخربازی را تمرین کن تا فرصت‌ها نروند.|امید تا آخرین حرکت زنده است.|گاهی نباختن، خود هنر است.|دو کوه هرگز هم را از جا نمی‌کنند.|امروز برابر، فردا برتر.|حریفت را بشناس تا راه غلبه را بیابی.|تکرار بی‌فکر، فرصت را می‌سوزاند.|خویشتن‌داری‌ات ستودنی بود.|هر دو سپاه سربلند به خانه برمی‌گردند.|برابری، آینه‌ای برای دیدن کاستی‌هاست.|یک سرباز می‌توانست سرنوشت را عوض کند.|عجله‌ی آخر کار، زحمت اول را هدر می‌دهد.|آشتی، دری است که همیشه باز بماند بهتر است.|تعادل را حفظ کردی؛ حالا ابتکار را به دست بگیر.|میانه‌روی گاهی راه نجات است.|نبرد بی‌فاتح هم خاطره‌ای ماندگار می‌سازد.|دقت کردی و دوام آوردی.|هر مهره‌ی باقی‌مانده ارزشی دارد.|شاه را در آخربازی به میدان بیاور.|فرصت بعدی را با چشم بازتر بگیر.|بزرگ‌منشی یعنی قدرِ حریف برابر را دانستن.|گره‌ای که امروز باز نشد، فردا باز می‌شود.|از دست نرفتن، مقدمه‌ی به دست آوردن است.|صبورِ هوشیار دیر یا زود راه را می‌یابد.|جنگ برابر، پهلوان‌ها را می‌سازد.|نقشه‌ات خوب بود؛ پایانش را بهتر کن.|گاهی ایستادن، عاقلانه‌تر از تاختن است.|دست دوستی بده و دوباره بازی کن.|مساوی امروز، پله‌ی برد فرداست.|پیشی گرفتن از دقت بیشتر آغاز می‌شود.|دیوار دفاعت محکم بود.|حالا حمله‌ات را هم به همان محکمی بساز.|هیچ تلاشی بی‌ثمر نیست.|انصاف این است که هر دو خوب جنگیدید.|خرد یعنی دانستن زمان دست کشیدن.|آرام باش؛ پیشرفت همیشه پر سر و صدا نیست.|این نبرد ناتمام، ادامه‌ای شیرین می‌خواهد."].map(x=>x.split("|"));
const lastAdvice=[];
function advise(k){
  let i;do{i=Math.floor(Math.random()*ADVICE[k].length)}while(i===lastAdvice[k]);lastAdvice[k]=i;
  $("#advice")?.remove();
  const m=add(document.body,"div");m.id="advice";const box=add(m,"div");box.className="sheet";box.style.textAlign="center";
  box.innerHTML=king(false);box.firstElementChild.style.width="90px";
  add(box,"h3",["🏆 پیروز شدی!","💪 این بار باختی","🤝 بازی مساوی شد"][k]);add(box,"p",ADVICE[k][i]);
  add(box,"button","ادامه").onclick=()=>m.remove();
}
function openNew(){
  const m=add(document.body,"div");m.id="modal";const box=add(m,"div");box.className="sheet";
  let t=tc,l=lv,color="random";
  const draw=()=>{
    box.innerHTML="";add(box,"h3","⚔️ بازی جدید");
    for(const [title,list] of [...TIMES,["♾ آزاد",[null]]]){
      add(box,"h4",title);const row=add(box,"div");row.className="row";
      for(const x of list){const b=add(row,"button",tname(x));if(String(x)===String(t))b.className="on";b.onclick=()=>{t=x;const y=box.scrollTop;draw();box.scrollTop=y}}
    }
    add(box,"h4","رنگ مهره‌های شما");const colors=add(box,"div");colors.className="row";
    for(const [val,label] of [["w","⚪ سفید"],["b","⚫ مشکی"],["random","🎲 تصادفی"]]){const b=add(colors,"button",label);if(color===val)b.className="on";b.onclick=()=>{color=val;draw()}}
    add(box,"h4","سطح ربات");const who=add(box,"div");who.className="lvl";
    const show=()=>who.innerHTML=piece(TIERS[l][2],"b")+TIERS[l][0];show();
    const r=add(box,"input");r.type="range";r.min=0;r.max=8;r.value=l;r.oninput=()=>{l=+r.value;show()};
    const start=two=>{lv=l;tc=t;db.lv=l;db.tc=t;mode=two?5:MODE[l];m.remove();tab="play";newGame(color)};
    const row=add(box,"div");row.className="row";
    add(row,"button","شروع با ربات").onclick=()=>start(false);
    add(row,"button","دو نفره").onclick=()=>start(true);
    add(row,"button","انصراف").onclick=()=>m.remove();
  };
  draw();
}
function bar(v,color){
  const d=add(v,"div");d.className="bar";
  add(d,"span",mode>4?(color==="w"?"سفید":"سیاه"):color===human?`👤 ${db.me}`:`🤖 ${TIERS[lv][0]}`);
  const c=add(d,"span",clock?fmt(clock[color]):"∞");c.className="clock"+(!over&&game.turn()===color?" run":"");c.id="c"+color;
}
setInterval(()=>{
  const now=Date.now(),dt=(now-tick)/1000;tick=now;
  if(!clock||over||!game.history().length)return;
  const c=game.turn();clock[c]-=dt;
  const el=$("#c"+c);if(el)el.textContent=fmt(clock[c]);
  if(clock[c]<=0){worker?.terminate();worker=null;sf?.terminate();sf=null;clearTimeout(timer);end(c==="w"?"b":"w");over="⏰ زمان تمام شد | "+over;keep();render()}
},250);
addEventListener("pagehide",keep);
function evaluate(){
  let s=0;
  game.board().forEach((row,r)=>row.forEach((p,f)=>{
    if(!p)return;
    const c="pnb".includes(p.type)?14-2*Math.floor(Math.abs(f-3.5)+Math.abs(r-3.5)):0;
    s+=(p.color===game.turn()?1:-1)*(VAL[p.type]+c);
  }));
  return s;
}
function search(d,a,b){
  if(game.in_checkmate())return -100000-d;
  if(game.insufficient_material()||game.in_stalemate())return 0;
  if(!d)return evaluate();
  for(const m of game.moves({verbose:true}).sort((x,y)=>!!y.captured-!!x.captured)){
    game.move(m);const s=-search(d-1,-b,-a);game.undo();
    if(s>=b)return b;
    if(s>a)a=s;
  }
  return a;
}
function botMove(){
  if(mode>2){stockfish();return}
  const moves=game.moves({verbose:true}).sort(()=>Math.random()-.5);
  let pick=moves[0],best=-1e9;
  const depth=mode===0&&Math.random()<lv*.2?1:mode;
  if(depth>0)for(const m of moves){
    game.move(m);const s=-search(depth,-1e9,-best);game.undo();
    if(s>best){best=s;pick=m}
  }
  if(pick)apply(pick);
}
function apply(m){
  if(!m)return;
  last=game.move(m);if(!last)return;
  sel=null;animate=true;
  if(clock&&tc&&game.history().length>1)clock[last.color]+=tc[1];
  tick=Date.now();
  if(mode<5){
    window.kingGap=(window.kingGap||0)+1;
    if(last.captured && window.kingGap>=4){say(last.color!==human,last);window.kingGap=0;}
  }
  const ev=[];
  if(game.in_checkmate()){ev.push("mate");if(mode>4||last.color===human)ev.push("win")}
  else{if(game.in_check())ev.push("check");if(isFork(last))ev.push("fork")}
  moveSound(last.captured);
  if(last.promotion)promoSound(last.promotion);
  if(ev.length)setTimeout(()=>play(ev),last.promotion?1800:120);
  if(game.game_over()){
    const winner=game.in_checkmate()?(game.turn()==="w"?"b":"w"):null;
    end(winner);
  }
  if(!over&&mode<5&&game.turn()===human&&queued){const q=queued;queued=null;const m=game.moves({square:q.from,verbose:true}).find(m=>m.to===q.to&&(!m.promotion||m.promotion===q.promotion));if(m){apply(m);return}}
  if(over)queued=null;
  keep();render();
  if(!over&&mode<5&&game.turn()!==human)timer=setTimeout(think,300);
}
function end(winner){
  over=winner?(winner==="w"?"سفید برد":"سیاه برد"):"تساوی";
  if(mode>4){advise(winner?0:2);return}
  advise(winner?(winner===human?0:1):2);
  const u=me(),s=winner?+(winner===human):.5;
  const gain=s===1?3:s===.5?1:0;
  u.rating=Math.round(u.rating+32*(s-1/(1+10**((TIERS[lv][1]-u.rating)/400))));
  u.points+=gain;u[s===1?"w":s?"d":"l"]++;
  over+=` (+${gain} امتیاز)`;save();
}
function newGame(color="random"){
  queued=null;demo=false;clearInterval(demoTimer);
  window.kingGap=3+Math.floor(Math.random()*5);
  clearTimeout(timer);$("#toast").hidden=true;clock=tc?{w:tc[0],b:tc[0]}:null;worker?.terminate();worker=null;sf?.terminate();sf=null;game=new Chess();sel=last=null;over="";
  human=mode>4?"w":color==="random"?(Math.random()<.5?"w":"b"):color;
  keep();
  render();
  if(game.turn()!==human&&mode<5)timer=setTimeout(think,300);
}
function tap(sq){
  if(over)return;
  if(mode<5&&game.turn()!==human){
    if(!settings().premove)return;
    if(sel){const m=selectMoves().find(m=>m.to===sq);if(m){queued={from:sel,to:sq,promotion:m.promotion||'q'};sel=null;render();return}}
    if(game.get(sq)?.color===human){sel=sq;queued=null}else{sel=null;queued=null}render();return;
  }
  const moves=sel?game.moves({square:sel,verbose:true}).filter(m=>m.to===sq):[];
  if(moves.length){
    if(moves[0].promotion){promo(sel,sq);return}
    apply(moves[0]);return;
  }
  sel=game.get(sq)?.color===game.turn()?sq:null;render();
}
function promo(from,to){
  const box=$("#promo");box.innerHTML="";box.className="row choose";
  for(const p of "qrbn"){const b=add(box,"button");b.innerHTML=piece(p,game.turn());b.onclick=()=>apply({from,to,promotion:p})}
}
function add(parent,tag,text){const e=document.createElement(tag);e.textContent=text||"";parent.append(e);return e}

function demoView(v){
  const row=add(v,"div");row.className="row";
  add(row,"button","⚔️ انتخاب بازی و سطح ربات").onclick=openNew;
  if(db.cur)add(row,"button","ادامه بازی ذخیره‌شده").onclick=resumeGame;
  add(v,"p","🤖 نمایش زنده: ربات با ربات");
  const board=add(v,"div");board.id="board";
  const [,,light,dark]=BOARDS[me().board];
  for(let i=0;i<64;i++){const f=i%8,r=Math.floor(i/8),sq="abcdefgh"[f]+(8-r),p=demoGame.get(sq),c=add(board,"button");c.style.backgroundColor=(f+r)%2?dark:light;if(p)c.innerHTML=piece(p.type,p.color);c.disabled=true;}
}
function demoStep(){
  if(!demo||tab!=="play"||document.hidden||$("#modal"))return;
  if(demoGame.game_over())demoGame=new Chess();
  const moves=demoGame.moves({verbose:true});if(!moves.length)return;
  const captures=moves.filter(m=>m.captured),pool=captures.length&&Math.random()<.65?captures:moves;
  demoGame.move(pool[Math.floor(Math.random()*pool.length)]);render();
}
// Keep the viewport stable while the board is rebuilt (including bot replies).
function render(){
  const y=window.scrollY, v=document.querySelector('#view');
  const old=v.style.minHeight;v.style.minHeight=v.offsetHeight+'px';
  try{renderInner()}finally{v.style.minHeight=old;window.scrollTo({top:y,behavior:'instant'})}
}
function renderInner(){
  if(!me().start){me().points=Math.max(me().points,50);me().start=1;save()}
  me().sounds??=[0];me().sound??=0;
  const u=me(),v=$("#view");v.dataset.tab=tab;v.innerHTML="";$("#tabs").innerHTML="";
  for(const [k,t] of [["play","بازی"],["settings","⚙️ تنظیمات"],["shop","فروشگاه"],["top","برترین‌ها"],["academy","🎓 آموزش"],["me",db.inbox?.length?`پروفایل 📩${db.inbox.length}`:"پروفایل"]]){
    const b=add($("#tabs"),"button",t);b.dataset.key=k;b.setAttribute("aria-current",tab===k?"page":"false");b.className=tab===k?"on":"";b.onclick=()=>{tab=k;render()};
  }
  if(demo&&tab==="play"){demoView(v);return}
  add(v,"p",`${db.me} | ${rank(u.rating)} | ریتینگ ${u.rating} | امتیاز ${u.points}`);
  if(tab==="play")playView(v,u);else if(tab==="settings")settingsView(v);else if(tab==="shop"){shopView(v,u);extraShop(v,u)}else if(tab==="top")topView(v);else if(tab==="academy")academyView(v);else profileView(v,u);
}
function playView(v,u){
  const row=add(v,"div");row.className="row";
  add(row,"button",`⚔️ بازی جدید (${tname(tc)})`).onclick=()=>ask(openNew);
  bar(v,human==="w"?"b":"w");
  const board=add(v,"div");board.id="board";
  const [,,light,dark]=BOARDS[u.board];
  const st=settings(), options=selectMoves(), targets=options.map(m=>m.to);
  if(queued)btn(newRow(v),"لغو پیش‌حرکت "+queued.from+" → "+queued.to,()=>{queued=null;sel=null;render()});
  for(let i=0;i<64;i++){
    const n=human==="w"?i:63-i,f=n%8,r=Math.floor(n/8),sq="abcdefgh"[f]+(8-r),p=game.get(sq);
    const c=add(board,"button");if(p)c.innerHTML=piece(p.type,p.color);
    c.setAttribute("aria-label",sq);
    c.style.backgroundColor=(f+r)%2?dark:light;
    if(sq===sel)c.className="sel";else if(st.last&&last&&(sq===last.from||sq===last.to))c.className="last";
    if(targets.includes(sq)){if(st.moves)c.classList.add("move");if(st.legal)c.style.outline="3px solid #32a96a";if(st.capture&&options.some(m=>m.to===sq&&m.captured))c.classList.add("capture")}
    if(queued&&(sq===queued.from||sq===queued.to))c.classList.add("queued");
    if(st.threat&&p&&p.color===human&&attacked(sq,human==='w'?'b':'w'))c.classList.add("threat");
    if(st.check&&p&&p.type==="k"&&p.color===game.turn()&&game.in_check())c.classList.add("check");
    c.onclick=()=>tap(sq);
  }
  if(animate&&last){
    const to=board.querySelector(`[aria-label="${last.to}"]`),from=board.querySelector(`[aria-label="${last.from}"]`);
    const a=from.getBoundingClientRect(),z=to.getBoundingClientRect();
    to.firstElementChild?.animate([{transform:`translate(${a.left-z.left}px,${a.top-z.top}px)`},{transform:"none"}],{duration:220,easing:"ease-out"});
    animate=false;
  }
  bar(v,human);
  const pr=add(v,"div");pr.id="promo";pr.className="row";
  const history=game.history({verbose:true});
  const log=add(v,"details");log.open=true;log.className="move-log";
  add(log,"summary","📜 تاریخچه حرکات");
  const scroll=add(log,"div");scroll.className="move-scroll";scroll.dir="ltr";
  const table=add(scroll,"table");const head=add(table,"tr");["#","White","Black"].forEach(t=>add(head,"th",t));
  for(let i=0;i<history.length;i+=2){const tr=add(table,"tr");[String(i/2+1),history[i]?.san||"",history[i+1]?.san||""].forEach(t=>add(tr,"td",t));}
  if(!history.length)add(scroll,"p","هنوز حرکتی ثبت نشده است.");
  scroll.scrollTop=scroll.scrollHeight;
  add(v,"p",over||(game.turn()==="w"?"نوبت سفید":"نوبت سیاه")+(mode<5?` | تو ${human==="w"?"سفیدی":"سیاهی"}`:" | بازی دونفره امتیاز ندارد"));
}
function shopView(v,u){
  for(const [items,owned,cur,title] of [[BOARDS,"boards","board","صفحه‌ها"],[SETS,"sets","set","مهره‌ها"]]){
    add(v,"h3",title);const row=add(v,"div");row.className="row";
    items.forEach((it,i)=>{
      const have=u[owned].includes(i);
      const b=add(row,"button",`${it[0]} ${u[cur]===i?"✅":have?"":"("+it[1]+")"}`);
      b.style.borderBottom=`8px solid ${it[3]}`;b.style.flexBasis="30%";
      b.disabled=!have&&u.points<it[1];b.style.opacity=b.disabled?.5:1;
      b.onclick=()=>{if(!have){u.points-=it[1];u[owned].push(i)}u[cur]=i;save();render()};
    });
  }
}
function extraShop(v,u){
  add(v,"h3","صداها (با زدن، پخش می‌شود)");
  const row=add(v,"div");row.className="row";
  SOUNDS.forEach((it,i)=>{
    const have=u.sounds.includes(i);
    const b=add(row,"button",`${it[0]} ${u.sound===i?"✅":have?"":"("+it[1]+")"}`);
    b.disabled=!have&&u.points<it[1];b.style.opacity=b.disabled?.5:1;
    b.onclick=()=>{if(!have){u.points-=it[1];u.sounds.push(i)}u.sound=i;save();play(["check","fork","win"],i);render()};
  });
  add(v,"h3","خرید امتیاز با استارز");
  const t=add(v,"table");
  for(let n=1;n<=10;n++){const tr=add(t,"tr");add(tr,"td",`${n*100} امتیاز`);add(tr,"td",`${9*n+1} ⭐`);add(add(tr,"td"),"button","به‌زودی").disabled=true}
}
async function register(email,id,pass){
  if(!/^\S+@\S+\.\S+$/.test(email)||!/^\w{3,20}$/.test(id)||pass.length<6)
    return "ایمیل درست، آیدی ۳ تا ۲۰ حرف انگلیسی و رمز حداقل ۶ حرف وارد کن.";
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id+":"+pass));
  db.account={email,id,hash:[...new Uint8Array(bytes)].join(".")};
  db.players[id]=me();if(db.me!==id)delete db.players[db.me];
  db.me=id;welcome();tab="me";render();
}
function topView(v){
  if(!db.account){
    add(v,"h3","برای دیدن برترین‌ها حساب بساز");
    const [e,i,p]=[["email","ایمیل"],["text","آیدی (انگلیسی)"],["password","رمز"]].map(([type,ph])=>{
      const row=add(v,"div");row.className="row";const x=add(row,"input");x.type=type;x.placeholder=ph;x.dir="ltr";return x});
    const row=add(v,"div");row.className="row";const b=add(row,"button","ساخت حساب"),msg=add(v,"p");
    b.onclick=async()=>{msg.textContent=await register(e.value.trim(),i.value.trim(),p.value)||""};
    return;
  }
  const t=add(v,"table");
  Object.entries(db.players).sort((a,b)=>b[1].rating-a[1].rating).forEach(([n,p],i)=>{
    const tr=add(t,"tr");[i+1,n,p.rating,rank(p.rating),`${p.w} برد`].forEach(x=>add(tr,"td",x));
  });
}
demoTimer=setInterval(demoStep,1000);
if(db.account&&!db.inbox)welcome();
function resumeGame(){
  if(!db.cur||!game.load_pgn(db.cur.pgn))return;
  queued=null;demo=false;clearInterval(demoTimer);({mode,human}=db.cur);lv=db.cur.lv??2;tc=db.cur.tc??null;clock=db.cur.clock??null;tick=Date.now();last=game.history({verbose:true}).pop()||null;render();
  if(mode<5&&game.turn()!==human)timer=setTimeout(think,300);
}
render();
