/* =========================================================
   MALD4RK — comportamiento compartido:
   - paralaje de cámara según el mouse / dedo
   - linterna que sigue el puntero en escenas oscuras
   - iluminado de puertas cercanas a la linterna
   ========================================================= */
(function(){
  "use strict";

  var pointerX = 0.5, pointerY = 0.5;
  var rafPending = false;

  var flashlightEl = document.getElementById('flashlight');
  var puertasWrap = document.getElementById('puertas');

  function update(){
    rafPending = false;
    var nx = (pointerX - 0.5) * 2;
    var ny = (pointerY - 0.5) * 2;

    document.querySelectorAll('.layer[data-depth]').forEach(function(layer){
      var depth = parseFloat(layer.getAttribute('data-depth')) || 0.3;
      var tx = -nx * depth * 22;
      var ty = -ny * depth * 12;
      // 'translate' se suma a 'transform', así no borra el zoom ni el centrado de cada capa
      layer.style.translate = tx + 'px ' + ty + 'px';
    });

    if(flashlightEl){
      flashlightEl.style.setProperty('--lx', (pointerX * window.innerWidth) + 'px');
      flashlightEl.style.setProperty('--ly', (pointerY * window.innerHeight) + 'px');
    }

    if(puertasWrap){
      var lx = pointerX * window.innerWidth, ly = pointerY * window.innerHeight;
      puertasWrap.querySelectorAll('.puerta').forEach(function(d){
        var r = d.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dist = Math.hypot(lx - cx, ly - cy);
        d.classList.toggle('lit', dist < 230);
      });
    }
  }

  function schedule(){
    if(!rafPending){ rafPending = true; requestAnimationFrame(update); }
  }

  window.addEventListener('mousemove', function(e){
    pointerX = e.clientX / window.innerWidth;
    pointerY = e.clientY / window.innerHeight;
    schedule();
  }, {passive:true});

  window.addEventListener('touchmove', function(e){
    if(e.touches && e.touches[0]){
      pointerX = e.touches[0].clientX / window.innerWidth;
      pointerY = e.touches[0].clientY / window.innerHeight;
      schedule();
    }
  }, {passive:true});

  window.addEventListener('resize', schedule);

  schedule();
})();
