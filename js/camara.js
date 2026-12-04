/* MALD4RK — hallazgo con linterna en las cámaras */
(function(){
  "use strict";
  var boton = document.querySelector('.hallazgo');
  var texto = document.getElementById('textoHallazgo');
  if(!boton || !texto) return;

  function alumbrar(x, y){
    window.dispatchEvent(new MouseEvent('mousemove', {clientX:x, clientY:y}));
  }
  // con teclado, la linterna va al objeto; al tocar, va al dedo
  boton.addEventListener('focus', function(){
    var r = boton.getBoundingClientRect();
    alumbrar(r.left + r.width/2, r.top + r.height/2);
  });
  window.addEventListener('touchstart', function(e){
    alumbrar(e.touches[0].clientX, e.touches[0].clientY);
  }, {passive:true});

  // el objeto sale de la penumbra cuando la linterna se acerca
  window.addEventListener('mousemove', function(e){
    var r = boton.getBoundingClientRect();
    var d = Math.hypot(e.clientX - (r.left + r.width/2), e.clientY - (r.top + r.height/2));
    boton.classList.toggle('alumbrado', d < Math.max(140, r.width * 1.3));
  }, {passive:true});

  // ---------- relámpago y trueno ----------
  var escena = document.querySelector('.camara-escena');
  var destello = document.createElement('div');
  destello.className = 'relampago';
  document.body.appendChild(destello);
  var audio;
  function trueno(){
    try{
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if(audio.state === 'suspended') audio.resume();
      var t = audio.currentTime + .32, dur = 3.4, sr = audio.sampleRate;
      // ruido marrón: grave y con cuerpo
      var buf = audio.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0), last = 0;
      for(var i = 0; i < d.length; i++){ last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.6; }
      var ruido = audio.createBufferSource(); ruido.buffer = buf;
      var filtro = audio.createBiquadFilter(); filtro.type = 'lowpass';
      filtro.frequency.setValueAtTime(1600, t);
      filtro.frequency.exponentialRampToValueAtTime(140, t + 1.3);
      var vol = audio.createGain();
      vol.gain.setValueAtTime(.0001, t);
      vol.gain.exponentialRampToValueAtTime(.9, t + .03);          // el chasquido
      vol.gain.exponentialRampToValueAtTime(.35, t + .4);
      for(var k = 1; k < 7; k++) vol.gain.setTargetAtTime(.12 + Math.random() * .3, t + .4 + k * .32, .12);   // retumbos
      vol.gain.setTargetAtTime(.0001, t + 2.3, .35);
      var salida = audio.createGain(); salida.gain.value = .55;
      ruido.connect(filtro); filtro.connect(vol); vol.connect(salida); salida.connect(audio.destination);
      ruido.start(t); ruido.stop(t + dur);
    }catch(e){ /* sin audio: queda el relámpago */ }
  }
  function rayo(){
    if(!escena) return;
    var w = escena.clientWidth, h = escena.clientHeight, x = w * (.12 + Math.random() * .5), y = 0, p = 'M' + x + ' 0', ramas = '';
    while(y < h * .62){
      y += h * (.05 + Math.random() * .06); x += (Math.random() - .5) * w * .08; p += 'L' + x.toFixed(1) + ' ' + y.toFixed(1);
      if(Math.random() < .28){ var bx = x, by = y, q = 'M' + bx + ' ' + by; for(var j = 0; j < 3; j++){ bx += (Math.random() - .3) * w * .05; by += h * .05; q += 'L' + bx.toFixed(1) + ' ' + by.toFixed(1); } ramas += q; }
    }
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'rayo'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.innerHTML = '<path d="' + p + ramas + '" fill="none" stroke="#c9d8ff" stroke-width="14" stroke-opacity=".55" style="filter:blur(7px)"/>'
                  + '<path d="' + p + ramas + '" fill="none" stroke="#fff" stroke-width="3.4" stroke-linejoin="bevel"/>';
    escena.appendChild(svg);
    destello.style.setProperty('--rx', (x / w * 100).toFixed(0) + '%');
    requestAnimationFrame(function(){ svg.classList.add('activo'); });
    setTimeout(function(){ svg.remove(); }, 700);
  }
  function tormenta(){
    var suave = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    destello.classList.remove('activo'); void destello.offsetWidth; destello.classList.add('activo');
    if(!suave){
      rayo();
      if(escena) setTimeout(function(){ escena.classList.remove('temblor'); void escena.offsetWidth; escena.classList.add('temblor'); }, 330);
    }
    if(window.Sonido) Sonido.trueno(); else trueno();
  }
  if(escena) escena.addEventListener('animationend', function(e){ if(e.animationName === 'temblor') escena.classList.remove('temblor'); });

  // la rueda desplaza la ficha aunque el ratón esté sobre la criatura
  var ficha = document.querySelector('.ficha');
  if(ficha){
    window.addEventListener('wheel', function(e){
      if(e.ctrlKey || ficha.contains(e.target)) return;      // zoom, o la ficha ya se desplaza sola
      var paso = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? ficha.clientHeight : 1;
      ficha.scrollTop += e.deltaY * paso;
    }, {passive:true});
    // con teclado: flechas, Av Pág, Re Pág, Inicio y Fin desde que se entra
    ficha.tabIndex = 0;
    window.addEventListener('keydown', function(e){
      if(e.ctrlKey || e.altKey || e.metaKey || ficha.contains(e.target)) return;
      var alto = ficha.clientHeight * .85;
      var pasos = {ArrowDown:60, ArrowUp:-60, PageDown:alto, PageUp:-alto, Home:-1e6, End:1e6};
      if(!(e.key in pasos)) return;
      e.preventDefault();
      ficha.scrollTop += pasos[e.key];
    });
  }

  function mostrar(){
    document.body.classList.add('descubierta');
    texto.textContent = texto.dataset.hallado;
    var criatura = document.querySelector('.criatura[data-alt]');
    if(criatura) criatura.setAttribute('aria-label', criatura.dataset.alt);
    var titulo = document.querySelector('.ficha h1');
    if(titulo && titulo.dataset.nombre){
      titulo.textContent = titulo.dataset.nombre;
      document.title = 'MALD4RK — ' + titulo.dataset.nombre;
    }
  }
  // si la evidencia ya estaba guardada, la sala se muestra descubierta
  if(window.Maldark && Maldark.leer().halladas.indexOf(boton.dataset.id) >= 0) mostrar();

  boton.addEventListener('click', function(){
    if(!document.body.classList.contains('descubierta')){
      tormenta();
      // la criatura responde cuando el trueno empieza a apagarse
      if(window.Sonido) setTimeout(function(){ Sonido.criatura(boton.dataset.id); }, 1100);
    }
    mostrar();
    if(window.Maldark && boton.dataset.id) Maldark.hallar(boton.dataset.id);
    if(ficha) ficha.scrollTop = 0;
  });
})();
