// v133: salvataggi nel cloud (account e copia dei posti), con DOM finto, localStorage finto e un client Supabase finto in memoria (richiede ./build.sh).
// Controlla: cloud non disponibile senza libreria, accesso con link (email non valida, limite di invio, link scaduto), elenco vuoto, salvataggio nei posti con la partita
// che torna identica, aggiornamento della stessa riga, conflitto (si chiede e si può rifiutare), salvataggio automatico (solo se la partita avanza, fermo in caso di conflitto,
// riparte dopo aver caricato dal cloud), salvataggi di una versione più recente (mai toccati), caricamento, eliminazione, uscita dall'account e tasti nella casella dell'email.
const mk=()=>new Proxy(function(){},{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>0;if(k==='length')return 0;if(k==='then')return undefined;return mk();},apply:()=>mk(),construct:()=>mk(),set:()=>true});
global.THREE=new Proxy({},{get:(t,k)=>mk()});
const els={};
function mkEl(id){const e={id,hidden:false,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{s:'1'},h:{},appendChild(){},addEventListener(t,f){(e.h[t]=e.h[t]||[]).push(f);},querySelector:()=>null,querySelectorAll:()=>[],getAttribute:()=>null,setAttribute(){},removeAttribute(){},hasAttribute:()=>false,closest:()=>null,contains:()=>false,setPointerCapture(){},focus(){},innerHTML:'',textContent:'',value:'',disabled:false,clientWidth:900,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:900,height:600}),lastChild:{textContent:''},getContext:()=>mk()};return e;}
const el=(id)=>els[id]||(els[id]=mkEl(id));
global.document={getElementById:el,createElement:()=>mkEl('x'+Math.random()),querySelectorAll:()=>[el('b1')],readyState:'loading'};
global.window={innerWidth:900,devicePixelRatio:1,matchMedia:()=>({matches:false})};
global.matchMedia=()=>({matches:false});
global.document.body={classList:{contains(){return false},add(){},remove(){},toggle(){}},appendChild(){},removeChild(){}};
const handlers={};global.addEventListener=(t,f)=>{(handlers[t]=handlers[t]||[]).push(f);};
let frames=0;
global.requestAnimationFrame=(f)=>{if(frames++<2000)setTimeout(()=>f(performance.now()+frames*16),0);};
global.performance=require('perf_hooks').performance;
global.ResizeObserver=class{observe(){}};
const store=new Map();
global.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{store.set(k,String(v));},removeItem:k=>{store.delete(k);}};
const sess=new Map();
global.sessionStorage={getItem:k=>sess.has(k)?sess.get(k):null,setItem:(k,v)=>{sess.set(k,String(v));},removeItem:k=>{sess.delete(k);}};
const asked=[];let cloudAns=true,googleAns=true;
global.confirm=m=>{asked.push(m);if(/Google/.test(m))return googleAns;return /cloud/i.test(m)&&/diversa/.test(m)?cloudAns:true;};
const errs=[];console.error=(...a)=>{errs.push(a.map(x=>x&&x.stack||(x&&typeof x==='object'?JSON.stringify(x):String(x))).join(' '));};
process.on('uncaughtException',e=>{console.log('ERRORE',e.stack);process.exit(1)});
process.on('unhandledRejection',e=>{console.log('ERRORE',e&&e.stack||e);process.exit(1)});

// ---- client Supabase finto: una tabella `saves` in memoria con le stesse regole (una riga per utente e posto, ognuno vede solo le sue)
const fake={table:[],uid:'u1',writes:0,reads:0,otp:[],otpErr:null,oauth:[],oauthErr:null,fail:null,cb:null,url:null,key:null,opts:null,signOuts:0};
function pick(r,cols){if(!cols||cols==='*')return Object.assign({},r);const o={};for(const c of String(cols).split(',').map(s=>s.trim()))o[c]=r[c];return o;}
function query(){
  const q={op:null,f:[],p:null,ret:false,single:false,cols:null};
  const api={
    select(c){if(q.op===null){q.op='select';q.cols=c;}else{q.ret=true;q.rcols=c;}return api;},
    insert(r){q.op='insert';q.p=r;return api;},
    update(o){q.op='update';q.p=o;return api;},
    delete(){q.op='delete';return api;},
    eq(c,v){q.f.push(r=>r[c]===v);return api;},
    lte(c,v){q.f.push(r=>r[c]<=v);return api;},
    maybeSingle(){q.single=true;return api;},
    then(res,rej){return Promise.resolve().then(run).then(res,rej);}
  };
  function run(){
    if(fake.fail==='throw')throw new Error('rete assente');
    if(fake.fail==='denied')return {data:null,error:{code:'42501',details:null,hint:'Grant the required privileges',message:'permission denied for table saves'}};
    if(fake.fail)return {data:null,error:{message:'guasto',code:'XX000'}};
    const match=r=>r.user_id===fake.uid&&q.f.every(f=>f(r));
    if(q.op==='select'){fake.reads++;const rows=fake.table.filter(match).map(r=>pick(r,q.cols));return {data:q.single?(rows[0]||null):rows,error:null};}
    if(q.op==='insert'){
      if(q.p.user_id!==fake.uid)return {data:null,error:{code:'42501',message:'regola di accesso'}};
      if(fake.table.some(x=>x.user_id===q.p.user_id&&x.slot===q.p.slot))return {data:null,error:{code:'23505',message:'chiave duplicata'}};
      fake.table.push(JSON.parse(JSON.stringify(q.p)));fake.writes++;return {data:null,error:null};
    }
    if(q.op==='update'){const rows=fake.table.filter(match);for(const r of rows)Object.assign(r,JSON.parse(JSON.stringify(q.p)));if(rows.length)fake.writes++;return {data:q.ret?rows.map(r=>pick(r,q.rcols)):null,error:null};}
    if(q.op==='delete'){for(let i=fake.table.length-1;i>=0;i--)if(match(fake.table[i]))fake.table.splice(i,1);fake.writes++;return {data:null,error:null};}
    return {data:null,error:{message:'operazione sconosciuta'}};
  }
  return api;
}
const client={from:()=>query(),auth:{
  onAuthStateChange(cb){fake.cb=cb;return {data:{subscription:{unsubscribe(){}}}};},
  async signInWithOtp(a){fake.otp.push(a);return {error:fake.otpErr};},
  async signInWithOAuth(a){fake.oauth.push(a);return {data:{url:'https://accounts.google.com/'},error:fake.oauthErr};},
  async signOut(){fake.signOuts++;fake.cb&&fake.cb('SIGNED_OUT',null);return {error:null};}}};

const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../dist/all.js','utf8');
eval(src.replace('requestAnimationFrame(frame);\n})();','global.__begin=begin;global.__t={readSlot,makeSave,saveTo,autoSave,applySave,renderCloud,renderSaves,cloudInit,cloudSignIn,cloudPull,cloudDel,cloudDelAll,cloudRefresh,cloudUnpack,cloudPack,cloudGoogle,cloudResume,setStarted:v=>{started=v;},cloud:()=>({user:cloudUser,hold:cloudHold,rows:cloudRows,seen:k=>cloudSeen(k)}),ui:()=>({started})};requestAnimationFrame(frame);\n})();')+';global.Sim=Sim;');
let fails=0;const ok=(c,m)=>{console.log((c?'  ok ':'  ERRORE ')+m);if(!c)fails++;};
const T=global.__t,S=Sim.S,sleep=ms=>new Promise(r=>setTimeout(r,ms));
// storico degli avvisi: un avviso arrivato subito dopo (per esempio quello del seme della valle) non deve nascondere quello che si controlla
const toasts=[];{const t=el('toast');let v='';Object.defineProperty(t,'textContent',{get:()=>v,set:x=>{v=String(x);toasts.push(v);}});}
const SEED_TOAST=/^Valle n\. \d+/;   // avviso del seme della valle: arriva dopo begin() e non riguarda il cloud
const toastTxt=()=>{for(let i=toasts.length-1;i>=0;i--)if(!SEED_TOAST.test(toasts[i]))return toasts[i];return '';};
const toastSince=(n,re)=>toasts.slice(n).some(x=>re.test(x));
const row=k=>fake.table.find(r=>r.user_id==='u1'&&r.slot===k);
const run=t=>{for(let i=0;i<t;i+=0.05)Sim.step(0.05);};
const snap=()=>{const s=Sim.stats();return JSON.stringify({pop:s.pop,houses:s.houses,day:s.day,b:Sim.buildings().size,wood:Math.round(S.stock.wood),t:Math.round(S.t)});};

(async()=>{
console.log('0) senza la libreria del cloud');
T.renderSaves();
ok(/non è disponibile/.test(el('svAccTxt').textContent)&&el('svAccForm').hidden===true&&el('svAccOn').hidden===true,'il pannello dice che il cloud non è disponibile e non mostra l\'accesso');
ok(T.cloud().user===null,'nessun utente');

console.log('1) chiave e impostazioni del client');
const code=fs.readFileSync(__dirname+'/../src/render.js','utf8');
ok(/CLOUD_KEY='sb_publishable_[A-Za-z0-9_-]+'/.test(code)&&!/service_role|sb_secret_/.test(code),'nel gioco c\'è solo la chiave pubblica, nessuna chiave segreta');
global.supabase={createClient:(u,k,o)=>{fake.url=u;fake.key=k;fake.opts=o;return client;}};

console.log('2) link scaduto e link valido');
global.location={hash:'#error=access_denied&error_code=otp_expired&error_description=scaduto',search:''};
T.cloudInit();
ok(/scaduto/.test(toastTxt()),'link scaduto: "'+toastTxt().slice(0,50)+'…"');
ok(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(fake.url)&&/^sb_publishable_/.test(fake.key)&&fake.opts.auth.persistSession===true&&fake.opts.auth.autoRefreshToken===true,'client creato con indirizzo e chiave pubblica, sessione ricordata');
global.location={hash:'#access_token=abc&refresh_token=def&type=magiclink',search:''};
T.cloudInit();
fake.cb('INITIAL_SESSION',null);await sleep(10);
ok(el('svAccForm').hidden===false&&el('svAccOn').hidden===true&&/Irlanda/.test(el('svAccTxt').innerHTML),'senza accesso: casella dell\'email e avviso sul server in Irlanda');

console.log('3) invio del link');
el('svEmail').value='non-una-email';await T.cloudSignIn();
ok(fake.otp.length===0&&/email valido/.test(toastTxt()),'email non valida: nessuna richiesta ("'+toastTxt()+'")');
el('svEmail').value='  giacomo@esempio.it ';await T.cloudSignIn();
ok(fake.otp.length===1&&fake.otp[0].email==='giacomo@esempio.it'&&fake.otp[0].options.emailRedirectTo==='https://grelde.github.io/borgo-vivo/','link chiesto per l\'email ripulita, con ritorno al gioco');
ok(/giacomo@esempio\.it/.test(el('svAccTxt').innerHTML),'il pannello dice a quale email è stato scritto');
fake.otpErr={status:429,code:'over_email_send_rate_limit',message:'limite'};await T.cloudSignIn();fake.otpErr=null;
ok(/Troppe richieste/.test(toastTxt()),'limite di invio: messaggio chiaro');
let sp=0,n0=fake.otp.length;el('svEmail').h.keydown[0]({key:'a',stopPropagation(){sp++;}});
el('svEmail').h.keyup[0]({key:'a',stopPropagation(){sp++;}});
ok(sp===2,'i tasti nella casella dell\'email non arrivano ai comandi del gioco');
el('svEmail').h.keydown[0]({key:'Enter',stopPropagation(){sp++;}});await sleep(10);
ok(fake.otp.length===n0+1,'Invio nella casella manda il link');

console.log('4) accesso eseguito');
fake.cb('SIGNED_IN',{user:{id:'u1',email:'giacomo@esempio.it'}});await sleep(40);
ok(T.cloud().user&&T.cloud().user.id==='u1','utente riconosciuto');
ok(el('saves').hidden===false&&/Accesso eseguito/.test(toastTxt()),'tornando dal link si apre il pannello Salvataggi');
ok(el('svAccOn').hidden===false&&el('svAccForm').hidden===true&&/giacomo@esempio\.it/.test(el('svAccTxt').innerHTML),'compaiono i comandi dell\'account');
ok(Array.isArray(T.cloud().rows)&&T.cloud().rows.length===0&&(el('svCloudList').innerHTML.match(/Vuoto/g)||[]).length===4,'il cloud è vuoto: quattro posti vuoti');

console.log('5) salvare nel cloud');
__begin('river');
const put=(type,cx,cy,r)=>{S.stock.wood=Math.max(S.stock.wood,60);S.stock.stone=Math.max(S.stock.stone,60);for(let d=0;d<=r;d++)for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++)for(let rr=0;rr<4;rr++)if(Sim.canPlace(type,cx+dx,cy+dy,rr)===''&&Sim.place(type,cx+dx,cy+dy,rr).ok)return true;return false;};
Sim.paintDistrict(78,78,111,108,1);Sim.paintDistrict(114,84,135,114,2);Sim.paintDistrict(81,114,102,126,3);Sim.paintDistrict(72,36,102,60,4);
put('wood',72,78,24);put('quarry',132,90,24);put('well',99,87,18);put('church',120,120,30);
run(300);
const nT5=toasts.length;T.saveTo('1');await sleep(200);
const r1=row('1'),at1=r1.at_ms,loc1=T.readSlot('1');
ok(!!r1&&r1.at_ms===loc1.at&&r1.fmt===Sim.SAVE_FMT&&r1.map_size===Sim.MT&&r1.meta.pop===loc1.meta.pop,'il posto 1 è nel cloud con data, formato, mappa e anteprima');
const back=await T.cloudUnpack(r1.data);
ok(JSON.stringify(back)===JSON.stringify(loc1),'decompresso è identico al salvataggio locale ('+Math.round(r1.data.length/1024)+' KB nel cloud, '+Math.round(JSON.stringify(loc1).length/1024)+' KB in chiaro)');
ok(T.cloud().seen('1')===loc1.at&&toastSince(nT5,/salvata anche nel cloud/i),'il dispositivo ricorda quale versione ha scritto e lo dice');
ok((el('svCloudList').innerHTML.match(/data-cl="load"/g)||[]).length===1,'l\'elenco del cloud mostra il posto 1 con Carica');
const w1=fake.writes;await sleep(5);
T.saveTo('1');await sleep(200);
ok(fake.table.filter(r=>r.slot==='1').length===1&&row('1').at_ms>at1&&fake.writes===w1+1,'un secondo salvataggio aggiorna la stessa riga');

console.log('6) conflitto con un altro dispositivo');
row('1').at_ms+=777;const tampered=row('1').at_ms;const dataBefore=row('1').data;
cloudAns=false;asked.length=0;await sleep(5);
T.saveTo('1');await sleep(200);
ok(row('1').at_ms===tampered&&row('1').data===dataBefore,'se rifiuti, la riga del cloud non cambia');
ok(asked.some(m=>/diversa/.test(m)&&/abitanti/.test(m)),'il giocatore ha visto le due partite: "'+(asked.find(m=>/diversa/.test(m))||'').replace(/\n/g,' | ').slice(0,110)+'…"');
ok(/non è stato toccato/.test(toastTxt()),'avviso: "'+toastTxt().slice(0,60)+'…"');
cloudAns=true;await sleep(5);
const B=snap();T.saveTo('1');await sleep(200);
ok(row('1').at_ms===T.readSlot('1').at&&row('1').at_ms!==tampered,'se confermi, la partita del cloud viene sostituita');

console.log('7) salvataggio automatico');
const wA=fake.writes;
for(const f of handlers.pagehide)f();await sleep(200);
ok(!!row('auto')&&fake.writes===wA+1,'alla chiusura della scheda il salvataggio automatico va nel cloud');
for(const f of handlers.pagehide)f();await sleep(100);
ok(fake.writes===wA+1,'se la partita non è avanzata non si riscrive nulla');
run(5);const atA=row('auto').at_ms;await sleep(5);
for(const f of handlers.pagehide)f();await sleep(200);
ok(fake.writes===wA+2&&row('auto').at_ms>atA,'dopo qualche istante di gioco la stessa riga si aggiorna');

console.log('8) conflitto sul salvataggio automatico');
row('auto').at_ms+=5;const tA=row('auto').at_ms,wC=fake.writes;
run(5);await sleep(5);
for(const f of handlers.pagehide)f();await sleep(200);
ok(T.cloud().hold===true&&row('auto').at_ms===tA&&fake.writes===wC,'il cloud non viene sovrascritto di nascosto');
ok(/partita diversa/.test(toastTxt()),'avviso: "'+toastTxt().slice(0,60)+'…"');
run(5);for(const f of handlers.pagehide)f();await sleep(100);
ok(fake.writes===wC,'finché non scegli, il salvataggio automatico nel cloud resta fermo');
T.renderSaves();ok(/Attenzione/.test(el('svAccTxt').innerHTML),'il pannello spiega che è fermo');
await T.cloudPull('auto');
ok(T.cloud().hold===false&&T.cloud().seen('auto')===tA,'caricando la partita del cloud il salvataggio riparte');
run(5);await sleep(5);for(const f of handlers.pagehide)f();await sleep(200);
ok(fake.writes===wC+1&&row('auto').at_ms!==tA,'e aggiorna di nuovo la riga');

console.log('9) salvataggi di una versione più recente del gioco');
fake.table.push({user_id:'u1',slot:'2',at_ms:123,ver:'999',fmt:99,map_size:Sim.MT,meta:{date:'Anno 9',pop:1,lvl:1},data:'xx',updated_at:'2026-01-01T00:00:00Z'});
await T.cloudRefresh();
ok(/disabled/.test(el('svCloudList').innerHTML)&&/versione più recente/.test(el('svCloudList').innerHTML),'nell\'elenco ha Carica spento e la scritta "versione più recente"');
const keep=snap();T.saveTo('2');await sleep(200);
ok(row('2').data==='xx'&&row('2').fmt===99,'salvando nel posto 2 il file più nuovo non viene toccato');
ok(/versione più recente/.test(toastTxt()),'avviso: "'+toastTxt().slice(0,60)+'…"');
await T.cloudPull('2');
ok(snap()===keep&&/versione più recente/.test(toastTxt()),'caricarlo è rifiutato e la partita resta intatta');

console.log('10) caricare dal cloud');
run(40);ok(snap()!==B,'la partita è andata avanti');
asked.length=0;await T.cloudPull('1');
ok(snap()===B,'dopo il caricamento la partita è quella salvata ('+snap()+')');
ok(asked.some(m=>/Caricare questo salvataggio dal cloud/.test(m)),'chiesta conferma prima di sostituire la partita in corso');
ok(T.cloud().seen('1')===row('1').at_ms,'il dispositivo ricorda la versione caricata');
fake.table.push({user_id:'u1',slot:'3',at_ms:5,ver:'1',fmt:Sim.SAVE_FMT,map_size:Sim.MT,meta:{},data:'non-base64-@@',updated_at:'x'});
const k3=snap();await T.cloudPull('3');
ok(snap()===k3&&/rovinato/.test(toastTxt()),'un salvataggio rovinato nel cloud è rifiutato: "'+toastTxt()+'"');
fake.table.splice(fake.table.findIndex(r=>r.slot==='3'),1);

console.log('11) errori di rete');
fake.fail='throw';const wN=fake.writes;await sleep(5);
T.saveTo('3');await sleep(200);
ok(/Cloud non raggiungibile/.test(toastTxt())&&!!T.readSlot('3'),'senza rete la partita resta salvata sul dispositivo e c\'è l\'avviso');
await T.cloudPull('1');ok(/non raggiungibile/.test(toastTxt()),'anche il caricamento avvisa');
fake.fail=null;
// v172.3: permessi negati dal database (42501) non è «rete assente»
fake.fail='denied';await T.cloudRefresh();
ok(/rifiutato/.test(el('svCloudList').innerHTML)&&!/non raggiungibile/.test(el('svCloudList').innerHTML),'permessi negati: l\'elenco lo dice ("'+el('svCloudList').innerHTML.replace(/<[^>]+>/g,'').slice(0,70)+'…")');
const nTd=toasts.length;await sleep(5);T.saveTo('3');await sleep(200);
ok(toastSince(nTd,/rifiutato.*salvata su questo dispositivo/)&&!!T.readSlot('3'),'salvando: avviso «rifiutato», la partita resta sul dispositivo');
await T.cloudPull('1');ok(/rifiutato/.test(toastTxt()),'caricando: stesso avviso');
fake.fail=null;await T.cloudRefresh();
ok(Array.isArray(T.cloud().rows)&&!/rifiutato/.test(el('svCloudList').innerHTML),'con i permessi di nuovo a posto l\'elenco torna normale');
fake.table=fake.table.filter(r=>r.slot!=='3');for(const k of ['1','2','3','auto'])store.delete('borgovivo.cloud.u1.'+k);

console.log('12) eliminare');
asked.length=0;await T.cloudDel('1');await sleep(20);
ok(!row('1')&&asked.some(m=>/Eliminare dal cloud/.test(m)),'il posto 1 non c\'è più nel cloud, dopo conferma');
ok(T.cloud().seen('1')===null,'dimenticata anche la versione vista');
ok(/Vuoto/.test(el('svCloudList').innerHTML),'l\'elenco lo mostra vuoto');
await T.cloudDelAll();await sleep(20);
ok(fake.table.filter(r=>r.user_id==='u1').length===0,'«Elimina i miei salvataggi dal cloud» svuota tutto');
ok(!!T.readSlot('auto'),'i salvataggi sul dispositivo restano');

console.log('13) uscire dall\'account');
el('svOut').h.click[0]();await sleep(40);
ok(fake.signOuts===1&&T.cloud().user===null&&el('svAccForm').hidden===false,'uscito: torna la casella dell\'email');
const wO=fake.writes;T.saveTo('3');run(5);for(const f of handlers.pagehide)f();await sleep(150);
ok(fake.writes===wO,'da uscito, salvare e chiudere non scrive nel cloud');

console.log('13b) accesso con Google');
T.renderSaves();
ok(el('svAccG').hidden===false&&el('svOr').hidden===false&&el('svAccForm').hidden===false&&/entra con Google/.test(el('svAccTxt').innerHTML),'da uscito compaiono «Entra con Google» e il link via email');
googleAns=false;asked.length=0;const autoBefore=T.readSlot('auto').at;await sleep(5);
await T.cloudGoogle();
ok(asked.some(m=>/Google/.test(m)&&/riprende/.test(m))&&fake.oauth.length===0&&T.readSlot('auto').at===autoBefore,'durante una partita chiede conferma; se rifiuti non parte nulla e non si salva');
googleAns=true;run(5);await sleep(5);
await T.cloudGoogle();
const savedA=snap(),autoAt=T.readSlot('auto').at;
ok(fake.oauth.length===1&&fake.oauth[0].provider==='google'&&fake.oauth[0].options.redirectTo==='https://grelde.github.io/borgo-vivo/','accesso chiesto a Google con ritorno al gioco');
ok(autoAt>autoBefore&&sess.get('bv_cloud_resume')===String(autoAt),'prima di partire la partita è salvata nel posto automatico e segnata per la ripresa');
ok(el('svGoogle').disabled===true,'il pulsante resta spento mentre la pagina va da Google');
fake.oauthErr={message:'oauth guasto'};el('svGoogle').disabled=false;
await T.cloudGoogle();fake.oauthErr=null;
ok(/Google non riuscito/.test(toastTxt())&&!sess.has('bv_cloud_resume')&&el('svGoogle').disabled===false,'errore: avviso, pulsante di nuovo attivo, nessuna ripresa pendente');
// ritorno da Google: pagina nuova (partita non avviata) con il segno di ripresa
sess.set('bv_cloud_resume',String(T.readSlot('auto').at));
run(30);ok(snap()!==savedA,'(la partita in memoria è andata avanti: si simula la pagina ricaricata)');
T.setStarted(false);
global.location={hash:'#access_token=abc&refresh_token=def&provider_token=x',search:''};
const nT13=toasts.length;T.cloudInit();fake.cb('SIGNED_IN',{user:{id:'u1',email:'giacomo@esempio.it'}});await sleep(60);
ok(T.ui().started===true&&snap()===savedA,'al ritorno la partita riprende da sola da dove era stata lasciata');
ok(toastSince(nT13,/ripresa/)&&el('saves').hidden===false&&!sess.has('bv_cloud_resume'),'avviso di ripresa, pannello aperto, segno cancellato');
ok(T.cloud().user&&T.cloud().user.id==='u1','utente di nuovo dentro');
sess.set('bv_cloud_resume','12345');T.setStarted(false);
ok(T.cloudResume()===false&&!sess.has('bv_cloud_resume'),'un segno che non corrisponde al salvataggio non carica nulla');
T.setStarted(true);
sess.set('bv_cloud_resume',String(T.readSlot('auto').at));
ok(T.cloudResume()===false,'se si sta già giocando non si sostituisce la partita');
global.location={hash:'#error=access_denied&error_code=bad_oauth_callback&error_description=Accesso+annullato',search:''};
T.cloudInit();
ok(/Accesso non riuscito: Accesso annullato/.test(toastTxt())&&!sess.has('bv_cloud_resume'),'Google rifiutato o annullato: "'+toastTxt().slice(0,60)+'"');

console.log('14) nessun errore imprevisto');
await sleep(300);
const real=errs.filter(e=>!/permission denied|guasto|rete assente|over_email_send_rate_limit|chiave duplicata|regola di accesso|XX000|base64|InvalidCharacterError|The string to be decoded/.test(e));
ok(real.length===0,'nessun errore ('+real.length+')'+(real[0]?'\n'+real[0].slice(0,400):''));
console.log(fails?'\nFALLITI: '+fails:'\nCLOUD_RENDER_OK');process.exit(fails?1:0);
})();
