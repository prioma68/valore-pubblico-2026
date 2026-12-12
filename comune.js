/* Comportamenti comuni a tutte le pagine (accessibilità e cellulare) */
(function(){
 /* Avviso per i lettori di schermo sui collegamenti che si aprono in una nuova finestra (raccomandazione AgID) */
 var AVVISO = " (si apre in una nuova finestra)";
 function segnala(radice){
  var link = (radice.querySelectorAll ? radice : document).querySelectorAll('a[target="_blank"]');
  for (var i = 0; i < link.length; i++){
   var a = link[i];
   if (a.dataset.nuovaFinestra) continue;
   a.dataset.nuovaFinestra = "1";
   if (a.hasAttribute("aria-label")) a.setAttribute("aria-label", a.getAttribute("aria-label") + AVVISO);
   else { var s = document.createElement("span"); s.className = "sr-only"; s.textContent = AVVISO; a.appendChild(s); }
  }
 }
 /* Tabelle come schede sul cellulare: ogni cella riceve il nome della sua colonna */
 function schede(radice){
  var tab = (radice.querySelectorAll ? radice : document).querySelectorAll("table");
  for (var t = 0; t < tab.length; t++){
   var T = tab[t]; if (T.dataset.schede || !T.tHead) continue;
   T.dataset.schede = "1"; T.classList.add("schede-mobili");
   var nomi = [].map.call(T.tHead.rows[0].cells, function(c){ return (c.querySelector("abbr") ? c.querySelector("abbr").title : c.textContent).trim(); });
   T.setAttribute("role","table");
   [].forEach.call(T.rows, function(r){ r.setAttribute("role","row"); [].forEach.call(r.cells, function(c, i){
     c.setAttribute("role", c.tagName === "TH" ? "columnheader" : "cell");
     if (c.tagName === "TD" && nomi[i]) c.dataset.etichetta = nomi[i];
   }); });
   [].forEach.call(T.querySelectorAll("thead,tbody"), function(g){ g.setAttribute("role","rowgroup"); });
  }
 }
 function tutto(radice){ segnala(radice); schede(radice); }
 tutto(document);
 /* contenuti aggiunti dopo il caricamento (risposte della Bussola, schede delle aree) */
 new MutationObserver(function(m){ for (var i = 0; i < m.length; i++) for (var j = 0; j < m[i].addedNodes.length; j++){ var n = m[i].addedNodes[j]; if (n.nodeType === 1) tutto(n.parentNode || n); } })
  .observe(document.body, {childList:true, subtree:true});

 /* Pulsante «Torna su» nelle pagine lunghe, dopo aver scorso più di uno schermo */
 var su = document.createElement("button");
 su.type = "button"; su.className = "torna-su"; su.hidden = true;
 su.innerHTML = '↑ <span>Su</span>'; su.setAttribute("aria-label","Torna all’inizio della pagina");
 su.addEventListener("click", function(){
  window.scrollTo(0,0);
  var meta = document.querySelector(".top a") || document.querySelector("h1");
  if (meta){ if (meta.tagName === "H1") meta.setAttribute("tabindex","-1"); meta.focus({preventScroll:true}); }
 });
 document.body.appendChild(su);
 /* non copre mai un modulo (es. la casella «Chiedi alla Bussola» e il tasto Invia) */
 var moduliVisibili = 0;
 if ("IntersectionObserver" in window){
  var io = new IntersectionObserver(function(v){ v.forEach(function(e){ moduliVisibili += e.isIntersecting ? 1 : (e.target._visto ? -1 : 0); e.target._visto = e.isIntersecting; }); aggiorna(); });
  [].forEach.call(document.querySelectorAll("form"), function(f){ io.observe(f); });
 }
 var aggiorna = function(){ su.hidden = !(document.documentElement.scrollHeight > innerHeight * 3 && scrollY > innerHeight && moduliVisibili <= 0); };
 addEventListener("scroll", aggiorna, {passive:true}); addEventListener("resize", aggiorna); aggiorna();

 /* Sul cellulare la testata fissa si nasconde scorrendo verso il basso e ricompare risalendo */
 var testata = document.querySelector(".top"), ultimo = scrollY;
 if (testata){
  addEventListener("scroll", function(){
   var y = scrollY, fissa = getComputedStyle(testata).position === "sticky" && innerWidth <= 704;
   var giu = y > ultimo + 4, su_ = y < ultimo - 4;
   if (!fissa || y < 120 || testata.contains(document.activeElement)) testata.classList.remove("nascosta");
   else if (giu) testata.classList.add("nascosta");
   else if (su_) testata.classList.remove("nascosta");
   ultimo = y;
  }, {passive:true});
  testata.addEventListener("focusin", function(){ testata.classList.remove("nascosta"); });
 }
})();
