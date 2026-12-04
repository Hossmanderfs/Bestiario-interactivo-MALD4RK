/* MALD4RK — pasillo: cada puerta se proyecta sobre su pared, con la perspectiva del dibujo.
   El dibujo del pasillo mide 1280 × 720: la pared izquierda va de (0,0)-(0,720) a (560,250)-(560,410). */
(function(){
  "use strict";
  var capa = document.querySelector('.pasillo .layer');
  var marco = document.querySelector('.dos-puertas');
  if(!capa || !marco) return;
  var puertas = marco.querySelectorAll('a.arco');
  if(puertas.length !== 2) return;

  var CERCA = 262, LEJOS = 340, ALTO = .6;        // entre el primer y el segundo farol
  function suelo(x){ return 720 - x * 310 / 560 - 4; }
  function techo(x){ return suelo(x) - ALTO * (720 - x); }

  // lleva el rectángulo de la puerta (200 × 304) a un cuadrilátero cualquiera
  function proyeccion(q){
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    var a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    var W = 200, H = 304;
    return 'matrix3d(' + [a / W, d / W, 0, g / W, b / H, e / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1].map(function(n){ return +n.toFixed(6); }).join(',') + ')';
  }

  function colocar(){
    // medidas sin transformar: valen aunque la escena esté en pleno zoom
    var s = Math.max(capa.offsetWidth / 1280, capa.offsetHeight / 720);
    var ox = capa.offsetLeft + (capa.offsetWidth - 1280 * s) / 2, oy = capa.offsetTop + (capa.offsetHeight - 720 * s) / 2;
    var izq = -ox / s;                                           // borde izquierdo visible, en coordenadas del dibujo
    if(izq > CERCA - 12){ marco.classList.remove('pared'); return; }   // móvil vertical: no se ven las paredes
    marco.classList.add('pared');
    function P(x, y, espejo){ return [ox + (espejo ? 1280 - x : x) * s, oy + y * s]; }
    [false, true].forEach(function(espejo, i){
      var a = puertas[i], svg = a.querySelector('svg');
      var n = CERCA, f = LEJOS;
      // izquierda: el borde cercano es el izquierdo de la puerta; derecha: al revés
      var q = espejo
        ? [P(f, techo(f), true), P(n, techo(n), true), P(n, suelo(n), true), P(f, suelo(f), true)]
        : [P(n, techo(n)), P(f, techo(f)), P(f, suelo(f)), P(n, suelo(n))];
      svg.style.transform = proyeccion(q);
      var pie = a.querySelector('.pie-puerta');
      var cx = (q[2][0] + q[3][0]) / 2, cy = Math.max(q[2][1], q[3][1]);
      pie.style.left = cx + 'px';
      pie.style.top = cy + 'px';
      pie.style.setProperty('--ancho', Math.abs(q[2][0] - q[3][0]) * 2.6 + 'px');
    });
  }
  // el nombre y la cuenta van juntos en el suelo, delante de la puerta
  puertas.forEach(function(a){
    var pie = document.createElement('span');
    pie.className = 'pie-puerta';
    pie.innerHTML = '<span class="reflejo" aria-hidden="true"></span>';
    a.querySelectorAll('.nombre, .cuenta').forEach(function(e){ pie.appendChild(e); });
    a.appendChild(pie);
  });
  colocar();
  addEventListener('resize', colocar);
  addEventListener('pageshow', colocar);
})();
