// v202.5: ogni mestiere dell'albero dei Progetti del Re dichiara il suo vantaggio (Sim.PROJ_GAIN) e la scheda lo mostra.
// REGOLA: chi aggiunge un edificio all'albero (PROJ) o un'attività della chiesa (c_*) deve scrivere anche la sua riga in PROJ_GAIN,
// con la categoria in cui si vede il beneficio: borgo, commercio, fede, difesa; «filiera» solo per gli anelli di una catena.
const Sim=require('../src/sim.js');
let fails=0;
const chk=(c,m)=>{if(!c){fails++;console.log('  KO:',m);}else console.log('  ok:',m);};
const PROJ=Sim.PROJ,G=Sim.PROJ_GAIN,CATS=Sim.GAIN_CATS,BT=Sim.BT;

// 1) l'albero non ha voci doppie (v202.4 aveva due volte Ufficio delle tasse, Stazione di posta e Cinta muraria)
{const seen={},dup=[];for(const p of PROJ){if(seen[p.id])dup.push(p.id);seen[p.id]=1;}
 chk(dup.length===0,'ogni progetto compare una sola volta nell\'albero (doppi: '+dup.join(', ')+')');}

// 2) copertura: ogni edificio dell'albero e ogni attività della chiesa ha il suo vantaggio
const mestieri=PROJ.filter(p=>!p.ed&&(BT[p.id]||/^c_/.test(p.id)));
chk(mestieri.length>=100,'l\'albero ha almeno 100 mestieri da controllare ('+mestieri.length+')');
{const miss=mestieri.filter(p=>!G[p.id]).map(p=>p.id);
 chk(miss.length===0,'ogni mestiere dichiara il suo vantaggio in PROJ_GAIN (mancano: '+miss.join(', ')+')');}
{const unk=Object.keys(G).filter(k=>!PROJ.some(p=>p.id===k));
 chk(unk.length===0,'PROJ_GAIN non contiene progetti sconosciuti ('+unk.join(', ')+')');}

// 3) categorie e testi
chk(['borgo','commercio','fede','difesa','filiera'].every(k=>CATS[k]),'le categorie sono Borgo, Commercio, Fede, Difesa e Filiera');
{const badCat=Object.keys(G).filter(k=>!CATS[G[k][0]]);chk(badCat.length===0,'ogni vantaggio ha una categoria valida ('+badCat.join(', ')+')');
 const badTxt=Object.keys(G).filter(k=>typeof G[k][1]!=='string'||G[k][1].length<20||G[k][1].length>170);
 chk(badTxt.length===0,'ogni testo è una frase di 20-170 caratteri ('+badTxt.join(', ')+')');
 const bad2=Object.keys(G).filter(k=>/^[a-zà-ù]/.test(G[k][1])||!/[.)]$/.test(G[k][1]));
 chk(bad2.length===0,'i testi iniziano con maiuscola o cifra e finiscono con il punto ('+bad2.join(', ')+')');
 const cnt={};for(const k of Object.keys(G))cnt[G[k][0]]=(cnt[G[k][0]]||0)+1;
 console.log('  categorie:',JSON.stringify(cnt));
 chk(Object.keys(CATS).every(k=>cnt[k]>0),'ogni categoria ha almeno un mestiere');
 chk(cnt.filiera<=Math.round(Object.keys(G).length*0.2),'gli anelli di filiera sono una minoranza ('+cnt.filiera+' su '+Object.keys(G).length+')');}

// 4) i mestieri «Filiera» dicono a cosa servono: o sbloccano qualcosa nell'albero, o il testo spiega cosa ricavano/servono
{const fil=Object.keys(G).filter(k=>G[k][0]==='filiera');
 const vuoti=fil.filter(k=>!Sim.projUnlocks(k).length&&!/serv|ricav|per /.test(G[k][1]));
 chk(vuoti.length===0,'ogni mestiere «Filiera» sblocca qualcosa o spiega a cosa serve ('+vuoti.join(', ')+')');
 chk(Sim.projUnlocks('claypit').includes('brickworks')&&Sim.projUnlocks('claypit').includes('potter'),'la Cava d\'argilla sblocca fornace e vasaio');
 chk(Sim.projUnlocks('mill').includes('windmill'),'il Mulino sblocca il Mulino a vento');
 chk(Sim.projUnlocks('weaver').every(id=>!PROJ_ED(id)),'projUnlocks non elenca editti');}
function PROJ_ED(id){const p=PROJ.find(x=>x.id===id);return !!(p&&p.ed);}

// 5) il Cestaio: l'esempio che ha dato origine alla regola. Il vantaggio è scritto e coincide con la regola in gioco
{const [cat,txt]=G.basketmaker;
 chk(cat==='borgo'&&/ceste/.test(txt)&&/30%/.test(txt),'il Cestaio dichiara +1 pezzo a viaggio e frutta −30% di marcio ('+txt.slice(0,50)+'…)');
 const rot=+(require('fs').readFileSync(__dirname+'/../src/sim.js','utf8').match(/BASKET_ROT=([0-9.]+)/)||[])[1];
 chk(Math.abs(1-rot-0.3)<1e-9,'il 30% scritto coincide con la costante di gioco (BASKET_ROT='+rot+')');}

console.log(fails?'VANTAGGI_FALLITO':'VANTAGGI_OK');process.exit(fails?1:0);
