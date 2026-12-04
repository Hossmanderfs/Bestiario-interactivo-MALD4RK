/* MALD4RK — humo, chispas y fuego sobre <canvas class="atmosfera">.
   El fuego aparece en cada elemento con la clase .brasero */
(function(){
  "use strict";
  var lienzo = document.querySelector('canvas.atmosfera');
  if(!lienzo) return;
  var ctx = lienzo.getContext('2d');
  var braseros = Array.prototype.slice.call(document.querySelectorAll('.brasero'));
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ancho = 0, alto = 0, humo = [], chispas = [], llamas = [], anterior = 0, pendientes = 0;

  function azar(a, b){ return a + Math.random() * (b - a); }

  // ruido suave por capas: da al humo hebras irregulares
  function ruido(semilla){
    function h(x, y){ var n = Math.sin(x * 127.1 + y * 311.7 + semilla) * 43758.5453; return n - Math.floor(n); }
    function v(x, y){
      var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      fx = fx*fx*(3 - 2*fx); fy = fy*fy*(3 - 2*fy);
      var a = h(ix,iy), b = h(ix+1,iy), c = h(ix,iy+1), d = h(ix+1,iy+1);
      return a + (b-a)*fx + (c-a)*fy + (a-b-c+d)*fx*fy;
    }
    return function(x, y){ return v(x,y)*.5 + v(x*2.1,y*2.1)*.27 + v(x*4.3,y*4.3)*.15 + v(x*8.7,y*8.7)*.08; };
  }
  // una bocanada, dibujada una sola vez y reutilizada
  function bocanada(r, g, b, semilla){
    var c = document.createElement('canvas'), w = c.width = 384, t = c.height = 160;
    var x = c.getContext('2d'), img = x.createImageData(w, t), f = ruido(semilla);
    for(var j = 0; j < t; j++) for(var i = 0; i < w; i++){
      var dx = (i - w/2) / (w/2), dy = (j - t/2) / (t/2);
      var borde = Math.max(0, 1 - (dx*dx + dy*dy));
      var onda = f(i/70 + 3, j/30) * 2.4;
      var hebra = 1 - Math.abs(2 * f(i/62 + onda, j/24 + onda) - 1);
      var p = (j*w + i) * 4;
      img.data[p] = r; img.data[p+1] = g; img.data[p+2] = b;
      var op = 150 * Math.pow(borde, 1.4) * Math.pow(hebra, 5) + 26 * borde * borde;
      img.data[p+3] = op < 9 ? 0 : op;          // las opacidades mínimas se redondean a verde
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  function punto(centro, medio){
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, centro); gr.addColorStop(.35, medio); gr.addColorStop(1, 'rgba(120,20,10,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return c;
  }
  // color del humo: data-humo="r,g,b" en el canvas
  var h = (lienzo.dataset.humo || '226,52,74').split(',').map(Number);
  function tono(f, b){ return h.map(function(v){ return Math.min(255, Math.round(v * f + b)); }); }
  var nubes = [[1,0,1],[.65,0,5],[.8,60,9]].map(function(n){ var t = tono(n[0], n[1]); return bocanada(t[0], t[1], t[2], n[2]); });
  var brasa = punto('rgba(255,230,190,1)', 'rgba(255,90,50,.55)');
  var fuego = punto('rgba(255,206,132,.85)', 'rgba(255,72,30,.45)');

  function medir(){
    // tamaño sin transformar: durante el paso entre puertas la escena está ampliada
    ancho = lienzo.width = lienzo.clientWidth;
    alto = lienzo.height = lienzo.clientHeight;
    var total = Math.min(34, Math.max(16, Math.round(ancho / 42)));
    humo = [];
    for(var i = 0; i < total; i++) humo.push({
      x: azar(-.1, 1.1) * ancho, y: alto * azar(.70, .98), t: azar(.34, .8) * Math.max(alto, 480),
      v: azar(5, 20) * (i % 2 ? 1 : -1), f: azar(0, 6.28), n: i % 3, a: azar(.35, .8)
    });
    chispas = [];
    for(var j = 0; j < Math.min(60, ancho / 18); j++) chispas.push({
      x: azar(0, ancho), y: azar(0, alto), v: azar(12, 42), t: azar(3, 9), f: azar(0, 6.28)
    });
  }

  function pintar(ms){
    var dt = Math.min(.05, (ms - anterior) / 1000 || .016), s = ms / 1000;
    anterior = ms;
    ctx.clearRect(0, 0, ancho, alto);
    ctx.globalCompositeOperation = 'lighter';

    var base = lienzo.getBoundingClientRect(), esc = base.width / ancho || 1;
    pendientes += dt * 42;                       // mismo fuego a 60 o 144 Hz
    var nuevas = Math.floor(pendientes); pendientes -= nuevas;
    braseros.forEach(function(b){
      var r = b.getBoundingClientRect();
      if(r.right < 0 || r.left > window.innerWidth) return;
      for(var k = 0; k < nuevas; k++) llamas.push({
        x: (r.left - base.left + r.width * azar(.25, .75)) / esc, y: (r.top - base.top + r.height * .3) / esc,
        vida: 1, t: r.width / esc * azar(.6, 1.05), v: r.width / esc * azar(1.5, 2.9), f: azar(0, 6.28)
      });
    });
    llamas = llamas.filter(function(l){ return (l.vida -= dt * 1.55) > 0; });
    llamas.forEach(function(l){
      l.y -= l.v * dt;
      var t = l.t * (.25 + l.vida * .9);
      ctx.globalAlpha = Math.min(1, l.vida * 1.2) * .5;
      ctx.drawImage(fuego, l.x + Math.sin(s * 7 + l.f) * l.t * .14 * (1 - l.vida) - t/2, l.y - t * .75, t, t * 1.5);
    });

    humo.forEach(function(h){
      h.x += h.v * dt;
      if(h.x < -h.t) h.x = ancho + h.t * .5;
      if(h.x > ancho + h.t) h.x = -h.t * .5;
      ctx.globalAlpha = h.a * (.7 + .3 * Math.sin(s * .5 + h.f));
      ctx.drawImage(nubes[h.n], h.x - h.t, h.y - h.t * .42 + Math.sin(s * .35 + h.f) * 10, h.t * 2, h.t * .84);
    });

    chispas.forEach(function(c){
      c.y -= c.v * dt; c.x += Math.sin(s + c.f) * 9 * dt;
      if(c.y < -10){ c.y = alto + 10; c.x = azar(0, ancho); }
      ctx.globalAlpha = .3 + .6 * Math.abs(Math.sin(s * 1.4 + c.f));
      ctx.drawImage(brasa, c.x, c.y, c.t, c.t);
    });
    ctx.globalAlpha = 1;
  }

  function ciclo(ms){ pintar(ms); requestAnimationFrame(ciclo); }

  medir();
  window.addEventListener('resize', function(){ medir(); if(quieto) fija(); });
  function fija(){ for(var i = 0; i < 40; i++) pintar(i * 16); }   // imagen quieta con el fuego ya formado
  if(quieto) fija(); else requestAnimationFrame(ciclo);
})();
