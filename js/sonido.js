/* MALD4RK — sonido sintetizado en el navegador: música ambiental, trueno y un sonido por criatura.
   No usa archivos de audio. Los navegadores solo permiten sonar tras un clic o una tecla,
   así que la música empieza con la primera interacción de cada página. */
(function(){
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var CLAVE = 'maldark-sonido';
  function apagado(){ try{ return localStorage.getItem(CLAVE) === 'no'; }catch(e){ return false; } }

  var ctx = null, maestro = null, musica = null, eco = null, temporizador = null;

  // ---------- piezas básicas ----------
  function ruido(c, seg){
    var b = c.createBuffer(1, Math.floor(c.sampleRate * seg), c.sampleRate), d = b.getChannelData(0);
    for(var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function reverb(c, seg){
    var largo = Math.floor(c.sampleRate * seg), b = c.createBuffer(2, largo, c.sampleRate);
    for(var k = 0; k < 2; k++){ var d = b.getChannelData(k); for(var i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3); }
    var v = c.createConvolver(); v.buffer = b; return v;
  }
  function ganancia(c, v){ var g = c.createGain(); g.gain.value = v; return g; }
  function filtro(c, tipo, f, q){ var b = c.createBiquadFilter(); b.type = tipo; b.frequency.value = f; if(q) b.Q.value = q; return b; }
  function curva(g, t, pico, ataque, caida){
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + ataque + caida);
  }
  function fuenteRuido(c, seg){ var s = c.createBufferSource(); s.buffer = ruido(c, seg); return s; }
  function oscilador(c, tipo, f){ var o = c.createOscillator(); o.type = tipo; o.frequency.value = f; return o; }
  function paneo(c, p){ if(!c.createStereoPanner) return ganancia(c, 1); var s = c.createStereoPanner(); s.pan.value = p; return s; }

  // ---------- efectos (c: contexto, sal: salida seca, hum: envío a reverberación, t: inicio) ----------
  var EFECTOS = {
    trueno: function(c, sal, hum, t){
      var dur = 3.4, b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0), u = 0;
      for(var i = 0; i < d.length; i++){ u = (u + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3.6; }     // ruido marrón
      var s = c.createBufferSource(); s.buffer = b;
      var f = filtro(c, 'lowpass', 1600); f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(140, t + 1.3);
      var g = ganancia(c, 0);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, t + .03); g.gain.exponentialRampToValueAtTime(.35, t + .4);
      for(var k = 1; k < 7; k++) g.gain.setTargetAtTime(.12 + Math.random() * .3, t + .4 + k * .32, .12);
      g.gain.setTargetAtTime(.0001, t + 2.3, .35);
      s.connect(f); f.connect(g); g.connect(sal); g.connect(hum);
      s.start(t); s.stop(t + dur);
      return dur;
    },
    // lamento lejano: dos "ay" que suben y caen, casi todo reverberación
    llorona: function(c, sal, hum, t){
      [[0, 1, -.5], [1.9, .82, .4]].forEach(function(v){
        var t0 = t + v[0], o = oscilador(c, 'sawtooth', 500 * v[1]), vib = oscilador(c, 'sine', 5.2), pv = ganancia(c, 11);
        vib.connect(pv); pv.connect(o.frequency);
        o.frequency.setValueAtTime(470 * v[1], t0);
        o.frequency.linearRampToValueAtTime(720 * v[1], t0 + .55);
        o.frequency.linearRampToValueAtTime(610 * v[1], t0 + 1.2);
        o.frequency.exponentialRampToValueAtTime(330 * v[1], t0 + 2.4);
        var f1 = filtro(c, 'bandpass', 820, 5), f2 = filtro(c, 'bandpass', 1250, 6), lejos = filtro(c, 'lowpass', 1900);
        var g = ganancia(c, 0); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.32, t0 + .45); g.gain.setTargetAtTime(.0001, t0 + 1.7, .35);
        var p = paneo(c, v[2]);
        o.connect(f1); o.connect(f2); f1.connect(lejos); f2.connect(lejos); lejos.connect(g); g.connect(p);
        p.connect(ganancia(c, .25)).connect(sal); p.connect(hum);
        o.start(t0); vib.start(t0); o.stop(t0 + 3); vib.stop(t0 + 3);
      });
      return 5.2;
    },
    // rugido de monstruo gigante: grave, áspero y largo
    godzilla: function(c, sal, hum, t){
      var dur = 3.2, o1 = oscilador(c, 'sawtooth', 170), o2 = oscilador(c, 'sawtooth', 173), sub = oscilador(c, 'sine', 55);
      [[o1, 1], [o2, 1.02]].forEach(function(x){
        var f = x[0].frequency; f.setValueAtTime(150 * x[1], t); f.linearRampToValueAtTime(260 * x[1], t + .7); f.linearRampToValueAtTime(230 * x[1], t + 2.1); f.exponentialRampToValueAtTime(110 * x[1], t + dur);
      });
      var jit = oscilador(c, 'square', 31), pj = ganancia(c, 14); jit.connect(pj); pj.connect(o1.frequency); pj.connect(o2.frequency);
      var dist = c.createWaveShaper(), cv = new Float32Array(1024);
      for(var i = 0; i < 1024; i++){ var x = i / 512 - 1; cv[i] = Math.tanh(x * 4); }
      dist.curve = cv;
      var form = filtro(c, 'bandpass', 600, 2.5); form.frequency.setValueAtTime(450, t); form.frequency.linearRampToValueAtTime(1150, t + .8); form.frequency.exponentialRampToValueAtTime(380, t + dur);
      var raspa = fuenteRuido(c, dur), fr = filtro(c, 'bandpass', 1400, 1.2), gr = ganancia(c, .35);
      var g = ganancia(c, 0); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .45); g.gain.setValueAtTime(.5, t + 2.1); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      var gs = ganancia(c, 0); curva(gs, t, .35, .4, dur - .4);
      o1.connect(dist); o2.connect(dist); dist.connect(form); form.connect(g);
      raspa.connect(fr); fr.connect(gr); gr.connect(g);
      sub.connect(gs); gs.connect(sal);
      g.connect(sal); g.connect(hum);
      [o1, o2, sub, jit, raspa].forEach(function(n){ n.start(t); n.stop(t + dur + .1); });
      return dur + 1.5;
    },
    // tres golpes en la pared y un susurro
    bell: function(c, sal, hum, t){
      [0, .38, .76].forEach(function(d, i){
        var o = oscilador(c, 'sine', 95 - i * 6), g = ganancia(c, 0); o.frequency.exponentialRampToValueAtTime(55, t + d + .18); curva(g, t + d, .55, .005, .25);
        var n = fuenteRuido(c, .2), f = filtro(c, 'lowpass', 420), gn = ganancia(c, 0); curva(gn, t + d, .4, .003, .12);
        o.connect(g); n.connect(f); f.connect(gn); g.connect(sal); gn.connect(sal); g.connect(hum);
        o.start(t + d); o.stop(t + d + .4); n.start(t + d); n.stop(t + d + .2);
      });
      var s = fuenteRuido(c, 1.6), f = filtro(c, 'bandpass', 2600, 3), g = ganancia(c, 0), ts = t + 1.5;
      g.gain.setValueAtTime(.0001, ts);
      for(var k = 0; k < 6; k++){ g.gain.linearRampToValueAtTime(.06 + Math.random() * .08, ts + .08 + k * .22); g.gain.linearRampToValueAtTime(.01, ts + .19 + k * .22); }
      g.gain.linearRampToValueAtTime(.0001, ts + 1.5);
      var p = paneo(c, .6); s.connect(f); f.connect(g); g.connect(p); p.connect(sal); p.connect(hum);
      s.start(ts); s.stop(ts + 1.6);
      return 3.6;
    },
    // chillido de zorro y cascabeles
    kitsune: function(c, sal, hum, t){
      [0, .55].forEach(function(d){
        var o = oscilador(c, 'sawtooth', 900), f = filtro(c, 'bandpass', 1900, 3), g = ganancia(c, 0), t0 = t + d;
        o.frequency.setValueAtTime(950, t0); o.frequency.linearRampToValueAtTime(1500, t0 + .12); o.frequency.exponentialRampToValueAtTime(700, t0 + .42);
        curva(g, t0, .22, .03, .4); o.connect(f); f.connect(g); g.connect(sal); g.connect(hum);
        o.start(t0); o.stop(t0 + .5);
      });
      for(var i = 0; i < 6; i++){
        var t1 = t + 1.2 + i * .11 + Math.random() * .04;
        [2350, 3540].forEach(function(fq){ var o = oscilador(c, 'sine', fq * (1 + Math.random() * .01)), g = ganancia(c, 0); curva(g, t1, .05, .003, .5); o.connect(g); g.connect(sal); g.connect(hum); o.start(t1); o.stop(t1 + .6); });
      }
      return 3;
    },
    // siseo grave y burbujas de agua
    moo: function(c, sal, hum, t){
      var s = fuenteRuido(c, 1.6), f = filtro(c, 'highpass', 2800), g = ganancia(c, 0);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5);
      s.connect(f); f.connect(g); g.connect(sal); g.connect(hum); s.start(t); s.stop(t + 1.6);
      for(var i = 0; i < 9; i++){
        var t0 = t + 1.1 + i * .16 + Math.random() * .1, o = oscilador(c, 'sine', 250), gg = ganancia(c, 0);
        o.frequency.setValueAtTime(220 + Math.random() * 120, t0); o.frequency.exponentialRampToValueAtTime(900 + Math.random() * 500, t0 + .07);
        curva(gg, t0, .16, .005, .09); o.connect(gg); gg.connect(sal); gg.connect(hum); o.start(t0); o.stop(t0 + .12);
      }
      return 3.4;
    },
    // coro etéreo de una sola voz
    telesa: function(c, sal, hum, t){
      [440, 523.25, 659.25, 880].forEach(function(fq, i){
        var o = oscilador(c, i === 3 ? 'triangle' : 'sine', fq), vib = oscilador(c, 'sine', 4.6 + i * .3), pv = ganancia(c, fq * .006), g = ganancia(c, 0), t0 = t + i * .35;
        vib.connect(pv); pv.connect(o.frequency);
        g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.07, t0 + .9); g.gain.setTargetAtTime(.0001, t + 2.8, .5);
        o.connect(g); g.connect(ganancia(c, .4)).connect(sal); g.connect(hum);
        o.start(t0); vib.start(t0); o.stop(t + 5); vib.stop(t + 5);
      });
      return 5.5;
    },
    // aleteo de alas y un chillido agudo
    popobawa: function(c, sal, hum, t){
      for(var i = 0; i < 7; i++){
        var t0 = t + i * .14, s = fuenteRuido(c, .2), f = filtro(c, 'lowpass', 700), g = ganancia(c, 0);
        curva(g, t0, .5 - i * .05, .02, .1); var p = paneo(c, -.6 + i * .2);
        s.connect(f); f.connect(g); g.connect(p); p.connect(sal); p.connect(hum); s.start(t0); s.stop(t0 + .2);
      }
      var o = oscilador(c, 'sawtooth', 2200), fb = filtro(c, 'bandpass', 2700, 4), gg = ganancia(c, 0), ts = t + 1.15;
      o.frequency.setValueAtTime(2100, ts); o.frequency.linearRampToValueAtTime(3100, ts + .1); o.frequency.exponentialRampToValueAtTime(1900, ts + .32);
      curva(gg, ts, .16, .02, .32); o.connect(fb); fb.connect(gg); gg.connect(sal); gg.connect(hum); o.start(ts); o.stop(ts + .4);
      return 2.6;
    },
    // gotas de agua y un arpegio de campanillas
    mamiwata: function(c, sal, hum, t){
      for(var i = 0; i < 6; i++){
        var t0 = t + i * .23 + Math.random() * .08, o = oscilador(c, 'sine', 1500), g = ganancia(c, 0);
        o.frequency.setValueAtTime(1300 + Math.random() * 900, t0); o.frequency.exponentialRampToValueAtTime(500, t0 + .08);
        curva(g, t0, .16, .003, .1); o.connect(g); g.connect(sal); g.connect(hum); o.start(t0); o.stop(t0 + .12);
      }
      [1046.5, 1318.5, 1568, 2093].forEach(function(fq, k){
        var t1 = t + 1.5 + k * .2, o = oscilador(c, 'triangle', fq), g = ganancia(c, 0);
        curva(g, t1, .07, .005, 1.6); o.connect(g); g.connect(sal); g.connect(hum); o.start(t1); o.stop(t1 + 1.7);
      });
      return 4.2;
    },
    // chispazos eléctricos y un gemido grave
    frankenstein: function(c, sal, hum, t){
      var s = fuenteRuido(c, 1.1), f = filtro(c, 'highpass', 1600), g = ganancia(c, 0);
      g.gain.setValueAtTime(.0001, t);
      for(var i = 0; i < 14; i++){ var ti = t + i * .07 + Math.random() * .03; g.gain.setValueAtTime(.05 + Math.random() * .3, ti); g.gain.setValueAtTime(.0001, ti + .02 + Math.random() * .03); }
      var zumbido = oscilador(c, 'sawtooth', 120), gz = ganancia(c, 0); curva(gz, t, .05, .05, 1);
      s.connect(f); f.connect(g); g.connect(sal); g.connect(hum); zumbido.connect(gz); gz.connect(sal);
      s.start(t); s.stop(t + 1.1); zumbido.start(t); zumbido.stop(t + 1.1);
      var o = oscilador(c, 'sawtooth', 72), form = filtro(c, 'bandpass', 420, 3), gg = ganancia(c, 0), t1 = t + 1.2;
      o.frequency.setValueAtTime(78, t1); o.frequency.linearRampToValueAtTime(64, t1 + 1.6);
      gg.gain.setValueAtTime(.0001, t1); gg.gain.exponentialRampToValueAtTime(.4, t1 + .5); gg.gain.exponentialRampToValueAtTime(.0001, t1 + 1.8);
      o.connect(form); form.connect(gg); gg.connect(sal); gg.connect(hum); o.start(t1); o.stop(t1 + 1.9);
      return 3.6;
    },
    // siseos de serpiente y piedra que cruje
    medusa: function(c, sal, hum, t){
      [[0, -.7], [.35, .7], [.7, 0]].forEach(function(v){
        var t0 = t + v[0], s = fuenteRuido(c, .9), f = filtro(c, 'highpass', 4200), g = ganancia(c, 0), p = paneo(c, v[1]);
        g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.2, t0 + .08); g.gain.exponentialRampToValueAtTime(.0001, t0 + .8);
        s.connect(f); f.connect(g); g.connect(p); p.connect(sal); p.connect(hum); s.start(t0); s.stop(t0 + .9);
      });
      var r = fuenteRuido(c, 1.4), fr = filtro(c, 'lowpass', 260), gr = ganancia(c, 0), am = oscilador(c, 'square', 24), pa = ganancia(c, .12), t1 = t + 1.5;
      gr.gain.setValueAtTime(.0001, t1); gr.gain.linearRampToValueAtTime(.3, t1 + .2); gr.gain.linearRampToValueAtTime(.0001, t1 + 1.3);
      am.connect(pa); pa.connect(gr.gain);
      r.connect(fr); fr.connect(gr); gr.connect(sal); r.start(t1); am.start(t1); r.stop(t1 + 1.4); am.stop(t1 + 1.4);
      return 3.2;
    }
  };

  // ---------- música ambiental ----------
  var NOTAS = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];      // la menor pentatónica
  function empezarMusica(){
    var c = ctx, t = c.currentTime;
    musica = ganancia(c, 0); musica.connect(maestro);
    musica.gain.setValueAtTime(.0001, t); musica.gain.exponentialRampToValueAtTime(1, t + 3);
    // bordón grave
    var bajo = filtro(c, 'lowpass', 240), gb = ganancia(c, .09), lfo = oscilador(c, 'sine', .05), pl = ganancia(c, 110);
    lfo.connect(pl); pl.connect(bajo.frequency);
    [55, 55.3, 82.4].forEach(function(f, i){ var o = oscilador(c, i === 2 ? 'triangle' : 'sawtooth', f); o.connect(bajo); o.start(); });
    bajo.connect(gb); gb.connect(musica); lfo.start();
    // viento
    var v = c.createBufferSource(); v.buffer = ruido(c, 4); v.loop = true;
    var fv = filtro(c, 'bandpass', 500, .9), gv = ganancia(c, .035), lv = oscilador(c, 'sine', .07), pv = ganancia(c, 320);
    lv.connect(pv); pv.connect(fv.frequency); v.connect(fv); fv.connect(gv); gv.connect(musica); v.start(); lv.start();
    // notas sueltas de caja de música, con mucho eco
    function nota(){
      if(!ctx) return;
      var tt = ctx.currentTime + .05, f = NOTAS[Math.floor(Math.random() * NOTAS.length)] * 2;
      var o = oscilador(ctx, 'sine', f), o2 = oscilador(ctx, 'triangle', f * 2), g = ganancia(ctx, 0);
      curva(g, tt, .045, .006, 2.6); o.connect(g); o2.connect(ganancia(ctx, .25)).connect(g);
      g.connect(musica); g.connect(eco);
      o.start(tt); o2.start(tt); o.stop(tt + 2.8); o2.stop(tt + 2.8);
      temporizador = setTimeout(nota, 2600 + Math.random() * 4200);
    }
    temporizador = setTimeout(nota, 1500);
  }

  function iniciar(){
    if(ctx || !AC) return !!ctx;
    try{ ctx = new AC(); }catch(e){ return false; }
    maestro = ganancia(ctx, apagado() ? 0 : .8); maestro.connect(ctx.destination);
    eco = reverb(ctx, 3.2); var ge = ganancia(ctx, .5); eco.connect(ge); ge.connect(maestro);
    empezarMusica();
    return true;
  }
  function despertar(){
    if(!iniciar()) return;
    if(ctx.state === 'suspended') ctx.resume();
  }
  // primera interacción de la página: arranca la música
  ['pointerdown', 'keydown', 'touchstart'].forEach(function(ev){
    addEventListener(ev, despertar, {passive:true, capture:true});
  });

  // volumen relativo de cada efecto, medido para que ninguno destaque demasiado
  var VOLUMEN = {godzilla:.78, bell:.6, frankenstein:.72, moo:.85, kitsune:1.5, popobawa:2.4, mamiwata:1.5, llorona:1.2};
  function tocar(nombre){
    if(!AC || !EFECTOS[nombre]) return 0;
    despertar();
    if(!ctx) return 0;
    var t = ctx.currentTime + .05, g = ganancia(ctx, VOLUMEN[nombre] || 1); g.connect(maestro);
    var dur = EFECTOS[nombre](ctx, g, eco, t);
    // la música se aparta mientras suena el efecto
    if(musica){ musica.gain.setTargetAtTime(.35, t, .2); musica.gain.setTargetAtTime(1, t + dur, 1.2); }
    return dur;
  }

  // ---------- botón de silencio ----------
  var boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-sonido';
  function pintar(){
    var off = apagado();
    boton.setAttribute('aria-pressed', off ? 'true' : 'false');
    boton.setAttribute('aria-label', off ? 'Activar el sonido' : 'Silenciar el sonido');
    boton.title = off ? 'Sonido desactivado' : 'Sonido activado';
    boton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>' +
      (off ? '<path d="M16 9l5 6M21 9l-5 6" class="trazo"/>' : '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" class="trazo"/>') + '</svg>';
  }
  boton.addEventListener('click', function(){
    var off = !apagado();
    try{ localStorage.setItem(CLAVE, off ? 'no' : 'si'); }catch(e){}
    despertar();
    if(maestro) maestro.gain.setTargetAtTime(off ? 0 : .8, ctx.currentTime, .1);
    pintar();
  });
  pintar();
  document.body.appendChild(boton);

  // al salir de la página, la música se desvanece en lugar de cortarse
  new MutationObserver(function(){
    if(ctx && maestro && document.body.classList.contains('saliendo')) maestro.gain.setTargetAtTime(.0001, ctx.currentTime, .08);
  }).observe(document.body, {attributes:true, attributeFilter:['class']});
  addEventListener('pageshow', function(e){ if(e.persisted && ctx && maestro && !apagado()) maestro.gain.setTargetAtTime(.8, ctx.currentTime, .2); });

  window.Sonido = {
    trueno: function(){ return tocar('trueno'); },
    criatura: function(id){ return tocar(id); },
    // para medir volúmenes sin altavoces
    _efectos: EFECTOS, _reverb: reverb
  };
})();
