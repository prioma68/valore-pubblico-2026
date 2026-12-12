/* Bussola normativa – motore di ricerca delle domande e risposte (RAG estrattivo, tutto nel browser).
   Recupera le risposte già scritte e validate dalle strutture: non genera testo e non invia dati a servizi esterni.
   Tecniche: radici italiane, BM25 su più campi, sinonimi, tolleranza agli errori di battitura, copertura della domanda. */
(function(){
"use strict";

const VUOTE = new Set(("il lo la i gli le un una uno un di a da in con su per tra fra e o ed od ma se che chi come cosa cos quale quali qual quando dove perche perché " +
 "del dello della dei degli delle dell al allo alla ai agli alle all dal dallo dalla dai dagli dalle dall nel nello nella nei negli nelle nell " +
 "sul sullo sulla sui sugli sulle sull col coi mi ti ci si vi ne non no sì si ho hai ha abbiamo hanno sono sei siamo e è era sara essere stato stata " +
 "anche piu più molto poco puo può possono posso devo deve devono dovrebbe viene vengono questo questa questi queste quello quella quelli quelle " +
 "mio mia miei mie tuo tua suo sua loro nostro nostra io tu lui lei noi voi esso essa c qualcosa qualche ogni tutto tutti tutte altro altri " +
 "fa fanno fare serve servono vuol dire significa intende intendono previsto prevista previsti previste prevede prevedono esiste esistono " +
 "intelligenza artificiale ia ai l d s n art artt comma lett").split(/\s+/));

const SUFFISSI = ["abilita","ibilita","azioni","azione","uzioni","uzione","atrici","atrice","amenti","amento","imenti","imento","mente","atori","atore",
 "abili","abile","ibili","ibile","ismo","ismi","ista","isti","iste","anza","anze","enza","enze","aria","ario","arie","ari",
 "iche","ichi","ica","ico","ici","ità","ita","ivo","iva","ivi","ive","oso","osa","osi","ose","ale","ali","are","ere","ire",
 "ato","ata","ati","ate","ito","iti","ite","uto","uta","uti","ute"];

const norm = s => String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[’'`´]/g," ");

function radice(w){
 if(w.length<4 || /\d/.test(w)) return w;
 if(w.length===4) return /[aeiou]$/.test(w) ? w.slice(0,3) : w;
 for(const s of SUFFISSI){ if(w.endsWith(s) && w.length-s.length>=4){ w = w.slice(0,-s.length); break; } }
 if(w.length>4 && /[aeiou]$/.test(w)) w = w.slice(0,-1);
 if(w.length>4 && /h$/.test(w) && /[cg]h$/.test(w)) w = w.slice(0,-1);
 return w.slice(0,10);
}
const parole = s => norm(s).split(/[^a-z0-9]+/).filter(w=>w.length>1 && !VUOTE.has(w));
const radici = s => parole(s).map(radice);

/* Sinonimi: parole della lingua comune -> parole usate nei dataset. Scritte in chiaro, ridotte a radice all'avvio. */
const SINONIMI = {
 "privacy":"dati personali protezione", "riservatezza":"dati personali", "garante":"dati personali protezione",
 "multa":"sanzioni sanzione", "multe":"sanzioni sanzione", "pena":"sanzioni reato", "punito":"reato sanzioni",
 "proibito":"vietate divieto", "proibiti":"vietate divieto", "proibite":"vietate divieto", "vietato":"divieto", "permesso":"consentito",
 "rivenditore":"distributore", "venditore":"distributore", "produttore":"fornitore provider", "sviluppatore":"fornitore provider", "sviluppa":"fornitore provider",
 "utilizzatore":"deployer", "chi usa":"deployer",
 "log":"logging registrazione", "registri":"logging registrazione",
 "sandbox":"spazi sperimentazione", "sperimentazione":"sandbox",
 "startup":"start-up piccole imprese pmi", "start":"startup", "pmi":"piccole medie imprese",
 "azienda":"imprese impresa", "aziende":"imprese impresa", "ditta":"imprese",
 "ospedale":"sanitarie ospedaliere sanità", "ospedali":"sanitarie ospedaliere sanità", "medico":"sanità sanitaria", "medici":"sanità sanitaria", "salute":"sanità", "paziente":"sanità", "pazienti":"sanità",
 "giudice":"magistrato giurisdizione giudiziari", "giudici":"magistrato giurisdizione giudiziari", "tribunale":"giudiziari giustizia", "tribunali":"giudiziari giustizia", "processo":"giudiziari giustizia",
 "lavoratore":"lavoro", "lavoratori":"lavoro", "datore":"lavoro", "dipendenti":"lavoro lavoratori", "assunzione":"lavoro",
 "plusdotati":"alto potenziale cognitivo", "plusdotato":"alto potenziale cognitivo", "scuola":"studenti istruzione", "studente":"studenti",
 "disabili":"disabilità", "disabile":"disabilità", "handicap":"disabilità",
 "umano":"persona umana sorveglianza", "persona":"umano umana",
 "controlla":"vigilanza controllo", "controllo":"vigilanza", "vigila":"vigilanza",
 "deepfake":"falsificati contenuti", "falso":"falsificati", "falsi":"falsificati", "fake":"falsificati",
 "truffa":"frode", "aggiotaggio":"manipolazione mercato",
 "cyber":"cybersicurezza sicurezza", "hacker":"cybersicurezza", "attacchi":"cybersicurezza",
 "bambini":"minori", "figli":"minori", "ragazzi":"minori",
 "documenti":"documentazione", "info":"informazioni",
 "regione":"regionale", "calabria":"regionale", "stato":"statale", "europa":"europeo ue", "ue":"europeo", "europea":"ue",
 "chatbot":"trasparenza interazione", "robot":"sistemi",
 "danni":"risarcimento responsabilità", "danno":"risarcimento responsabilità",
 "opendata":"open data", "aperti":"open data"
};

const lev = (a,b,max) => { if(Math.abs(a.length-b.length)>max) return max+1;
 let p = Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){ const c=[i]; let m=i;
  for(let j=1;j<=b.length;j++){ c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); if(c[j]<m) m=c[j]; }
  if(m>max) return max+1; p=c; }
 return p[b.length]; };

function crea(docs){
 const CAMPI = {q:2.6, m:0.8, a:1.0}, k1=1.2, b=0.75;
 const sin = {}; for(const k in SINONIMI){ const kk = radici(k).join(" "); if(kk) sin[kk] = radici(SINONIMI[k]); }
 const D = docs.map(x=>{ const f = {q:radici(x.q), m:radici(x.meta||""), a:radici(x.testo||"")}; const tf={};
  for(const c in f){ tf[c]=new Map(); f[c].forEach(t=>tf[c].set(t,(tf[c].get(t)||0)+1)); }
  return {x, f, tf, qset:new Set(f.q)}; });
 const N = D.length, avg = {}, df = new Map();
 for(const c in CAMPI) avg[c] = D.reduce((s,d)=>s+d.f[c].length,0)/N || 1;
 D.forEach(d=>{ new Set([...d.f.q,...d.f.m,...d.f.a]).forEach(t=>df.set(t,(df.get(t)||0)+1)); });
 const idf = t => { const n = df.get(t)||0; return Math.log(1+(N-n+.5)/(n+.5)); };
 const vocab = [...df.keys()];

 /* Espande la domanda: termini originali (peso 1), sinonimi (0,6), prefissi e forme con errori (0,7). */
 function espandi(testo){
  const orig = radici(testo); const peso = new Map(); const gruppo = new Map();
  const add = (t,w,g) => { if(!df.has(t)) return; if((peso.get(t)||0)<w){ peso.set(t,w); gruppo.set(t,g); } };
  orig.forEach((t,i)=>{
   add(t,1,i);
   const s = sin[t]; if(s) s.forEach(u=>add(u,.6,i));
   if(!df.has(t) || (df.get(t)||0)<2){
    let n=0;
    if(t.length>=4) for(const v of vocab){ if(v!==t && v.startsWith(t)){ add(v,.75,i); if(++n>=6) break; } }
    if(t.length>=5){ const max = t.length>=8?2:1; for(const v of vocab){ if(n>=8) break; if(v[0]===t[0] && lev(t,v,max)<=max){ add(v,.7,i); n++; } } }
   }
  });
  for(let i=0;i<orig.length-1;i++){ const k = orig[i]+" "+orig[i+1]; if(sin[k]) sin[k].forEach(u=>add(u,.6,i)); }
  const pp = parole(testo);
  let uniti = 0;
  for(let i=0;i<pp.length-1;i++){ const u = radice(pp[i]+pp[i+1]); if(df.has(u)){ const g = orig.indexOf(radice(pp[i])); if(g>=0 && orig.indexOf(radice(pp[i+1]))>=0){ peso.set(u,1); gruppo.set(u,g); uniti++; } } }
  return {orig, peso, gruppo, uniti};
 }

 function cerca(testo, opz){
  opz = opz||{}; const E = espandi(testo); if(!E.peso.size) return {risultati:[], termini:E.orig, noti:0};
  const gruppiTot = Math.max(1, E.orig.length - E.uniti);
  const extra = opz.contesto ? radici(opz.contesto).filter(t=>df.has(t)) : [];
  extra.forEach(t=>{ if(!E.peso.has(t)) { E.peso.set(t,.3); E.gruppo.set(t,-1); } });
  const out = [];
  for(const d of D){
   if(opz.filtro && !opz.filtro(d.x)) continue;
   let s = 0; const visti = new Set();
   for(const [t,w] of E.peso){
    let parz = 0;
    for(const c in CAMPI){ const f = d.tf[c].get(t); if(!f) continue; const L = d.f[c].length;
     parz += CAMPI[c] * f*(k1+1)/(f + k1*(1-b+b*L/avg[c])); }
    if(parz){ s += w*idf(t)*parz; const g=E.gruppo.get(t); if(g>=0) visti.add(g); }
   }
   if(!s) continue;
   for(let i=0;i<E.orig.length-1;i++){ const a=E.orig[i], c=E.orig[i+1]; const j=d.f.q.indexOf(a); if(j>=0 && d.f.q[j+1]===c) s += .8*(idf(a)+idf(c)); }
   const cop = Math.min(1, visti.size/gruppiTot);
   s *= .35 + .65*cop;
   s *= d.x.peso || 1;
   out.push({x:d.x, p:s, cop, qset:d.qset});
  }
  out.sort((a,b)=>b.p-a.p);
  return {risultati:out, termini:E.orig, noti:gruppiTot};
 }

 /* Suggerimenti mentre si scrive: l'ultima parola vale come prefisso. */
 function suggerisci(testo, n, filtro){
  const w = parole(testo); if(!w.length) return [];
  const ult = radice(w[w.length-1]).slice(0, Math.max(3, w[w.length-1].length-1));
  const r = cerca(testo, {filtro}).risultati;
  const pref = vocab.filter(v=>v.startsWith(ult)).slice(0,10);
  const bonus = d => pref.some(v=>d.qset.has(v)) ? 1.3 : 1;
  return r.map(o=>({...o, p:o.p*bonus(o)})).sort((a,b)=>b.p-a.p).slice(0,n);
 }

 const simili = (a,b) => { let i=0; a.qset.forEach(t=>{ if(b.qset.has(t)) i++; }); return i/Math.max(1,Math.min(a.qset.size,b.qset.size)); };

 return {cerca, suggerisci, simili, radici};
}

window.MotoreBussola = {crea, radici, radice};
})();
