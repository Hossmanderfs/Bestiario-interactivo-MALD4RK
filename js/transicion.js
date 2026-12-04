/* MALD4RK — paso entre páginas.
   Al cruzar una puerta se abre y la cámara entra por ella; al volver, la cámara
   sale por esa misma puerta mientras se cierra. El resto es un fundido corto. */
(function(){
  "use strict";
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ORDEN = ['index', 'castillo', 'entrada', 'vestibulo', 'pasillo', 'sala'];
  var raiz = document.documentElement, cuerpo = document.body;
  var FUNDIDO = 190, CRUCE = 470, REGRESO = 900;

  function pagina(url){ return url.split('/').pop().split(/[?#]/)[0] || 'index.html'; }
  function nivel(p){ return ORDEN.indexOf(p.replace('.html', '').split('-')[0]); }   // -1: la mochila
  var aqui = pagina(location.pathname);
  function sentido(de, a){
    var x = nivel(de), y = nivel(a);
    return x < 0 || y < 0 || x === y ? 'plano' : y > x ? 'avance' : 'atras';
  }

  // puerta de esta página que lleva a otra: {marco, caja}
  function puertaHacia(p){
    var arco = document.querySelector('a.arco[href="' + p + '"]');
    if(arco) return {marco: arco, caja: arco.querySelector('svg').getBoundingClientRect()};
    var porton = document.getElementById('puertaGigante');
    if(porton && p === 'vestibulo.html') return {marco: porton, caja: porton.querySelector('.neon-arco').getBoundingClientRect()};
    if(aqui === 'castillo.html' && p === 'entrada.html'){
      var w = innerWidth, h = innerHeight;
      return {marco: null, caja: {left: w * .45, top: h * .54, width: w * .1, height: h * .2}};
    }
    return null;
  }
  function apuntar(caja){
    var x = caja.left + caja.width / 2, y = caja.top + caja.height * .56;
    raiz.style.setProperty('--ox', x + 'px');
    raiz.style.setProperty('--oy', y + 'px');
    raiz.style.setProperty('--zoom', Math.max(1.5, Math.min(2.6, innerHeight * 1.15 / caja.height)).toFixed(2));
  }

  // ---------- salir ----------
  var saliendo = false;
  function ir(url){
    if(saliendo) return;
    if(quieto.matches){ location.href = url; return; }
    saliendo = true;
    var destino = pagina(url), s = sentido(aqui, destino);
    var puerta = s === 'avance' && aqui !== 'castillo.html' ? puertaHacia(destino) : null;
    terminarLlegada();
    cuerpo.classList.add('saliendo');
    if(puerta){
      apuntar(puerta.caja);
      puerta.marco.classList.add('cruzada');
      cuerpo.classList.add('cruzando');
    }
    setTimeout(function(){ location.href = url; }, puerta ? CRUCE : FUNDIDO);
  }
  if(window.Maldark) window.Maldark.ir = ir;

  // ---------- llegar ----------
  var reloj;
  function terminarLlegada(){
    clearTimeout(reloj);
    raiz.classList.remove('llega-avance', 'llega-atras');
    document.querySelectorAll('.regresa').forEach(function(m){ m.classList.remove('regresa'); });
  }
  function llegar(){
    var de = '';
    try{ de = sessionStorage.getItem('maldark-de') || ''; }catch(e){}
    if(!de || de === aqui || quieto.matches) return;
    var s = sentido(de, aqui);
    if(s === 'plano') return;
    if(s === 'atras'){
      var puerta = puertaHacia(de);
      if(!puerta) return;                       // sin puerta: basta el fundido
      apuntar(puerta.caja);
      if(puerta.marco && puerta.marco.id === 'puertaGigante'){
        puerta.marco.classList.add('sin-trans', 'opening');
        void puerta.marco.offsetWidth;
        puerta.marco.classList.remove('sin-trans');
        setTimeout(function(){ puerta.marco.classList.remove('opening'); }, 160);
      } else if(puerta.marco) puerta.marco.classList.add('regresa');
    }
    raiz.classList.add('llega-' + s);
    reloj = setTimeout(terminarLlegada, REGRESO);
  }
  llegar();
  window.addEventListener('pagehide', function(){ try{ sessionStorage.setItem('maldark-de', aqui); }catch(e){} });

  // botón "atrás" con la página conservada en memoria: se repite la llegada
  window.addEventListener('pageshow', function(e){
    if(!e.persisted) return;
    saliendo = false;
    cuerpo.classList.remove('saliendo', 'cruzando', 'cerrando');
    document.querySelectorAll('.cruzada').forEach(function(m){ m.classList.remove('cruzada'); });
    terminarLlegada();
    void cuerpo.offsetWidth;
    llegar();
  });

  // ---------- enlaces ----------
  function interno(a){
    return a && !a.target && !a.hasAttribute('download') && /^[\w-]+\.html(#[\w-]+)?$/.test(a.getAttribute('href') || '');
  }
  document.addEventListener('click', function(e){
    if(e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if(!interno(a)) return;
    e.preventDefault();
    ir(a.getAttribute('href'));
  });

  // precarga de la siguiente página al acercarse a un enlace (solo publicada)
  if(/^http/.test(location.protocol)){
    var pedidas = {};
    var pedir = function(e){
      var a = e.target.closest && e.target.closest('a[href]');
      if(!interno(a)) return;
      var u = a.getAttribute('href').split('#')[0];
      if(pedidas[u]) return;
      pedidas[u] = true;
      var l = document.createElement('link');
      l.rel = 'prefetch'; l.href = u;
      document.head.appendChild(l);
    };
    document.addEventListener('pointerover', pedir, {passive:true});
    document.addEventListener('focusin', pedir);
  }
})();
