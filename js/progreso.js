/* MALD4RK — progreso guardado solo en este navegador.
   Guarda el nombre del visitante y las evidencias halladas. */
(function(){
  "use strict";
  var CLAVE = 'maldark', TOTAL = 10;

  function leer(){
    try{
      var d = JSON.parse(localStorage.getItem(CLAVE)) || {};
      return {nombre: typeof d.nombre === 'string' ? d.nombre : '', halladas: Array.isArray(d.halladas) ? d.halladas : []};
    }catch(e){ return {nombre:'', halladas:[]}; }
  }
  function guardar(d){ try{ localStorage.setItem(CLAVE, JSON.stringify(d)); }catch(e){ /* sin almacenamiento: se juega igual */ } }

  function pintar(){
    var d = leer();
    document.querySelectorAll('.abrir-mochila span').forEach(function(s){ s.textContent = d.halladas.length; });
    // contador de cada continente y marca de cada puerta
    document.querySelectorAll('[data-salas]').forEach(function(el){
      var ids = el.dataset.salas.split(' ');
      var n = ids.filter(function(i){ return d.halladas.indexOf(i) >= 0; }).length;
      el.textContent = ids.length > 1 ? n + ' de ' + ids.length + ' evidencias' : (n ? 'Evidencia hallada' : 'Sin explorar');
    });
    // nombres ocultos hasta hallar su evidencia
    document.querySelectorAll('[data-nombre]').forEach(function(el){
      var si = d.halladas.indexOf(el.dataset.sala) >= 0;
      el.textContent = si ? el.dataset.nombre : (el.dataset.oculto || '???');
      if(si){ el.removeAttribute('aria-label'); el.removeAttribute('role'); }
    });
    document.querySelectorAll('[data-final]').forEach(function(el){
      if(d.halladas.length >= TOTAL) el.textContent = el.dataset.final;
    });
  }

  window.Maldark = {
    leer: leer,
    hallar: function(id){
      var d = leer();
      var nueva = d.halladas.indexOf(id) < 0;
      if(nueva){ d.halladas.push(id); guardar(d); }
      pintar();
      var icono = document.querySelector('.abrir-mochila');
      if(nueva && icono){
        icono.classList.add('salta');
        icono.addEventListener('animationend', function(){ icono.classList.remove('salta'); }, {once:true});
      }
    },
    nombrar: function(n){ var d = leer(); d.nombre = n; guardar(d); },
    reiniciar: function(){ try{ localStorage.removeItem(CLAVE); localStorage.removeItem('maldark-vistas'); }catch(e){} pintar(); }
  };
  // recuerda la última página visitada para volver a ella al cerrar la mochila
  var aqui = location.pathname.split('/').pop() || 'index.html';
  if(aqui !== 'mochila.html'){ try{ sessionStorage.setItem('maldark-origen', aqui); }catch(e){} }

  pintar();
  window.addEventListener('pageshow', pintar);
})();
