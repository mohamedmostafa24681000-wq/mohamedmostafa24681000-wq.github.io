(function(){
  var d=document.documentElement;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function each(l,f){Array.prototype.forEach.call(l,f);}

  /* ---------- language ---------- */
  each(document.querySelectorAll('[data-en]'),function(el){el.setAttribute('data-ar',el.textContent);});
  each(document.querySelectorAll('[data-en-alt]'),function(el){el.setAttribute('data-ar-alt',el.getAttribute('alt')||'');});
  var langTxt=document.getElementById('langTxt');
  function applyLang(l){
    d.setAttribute('data-lang',l); d.lang=l; d.dir=(l==='ar')?'rtl':'ltr';
    each(document.querySelectorAll('[data-en]'),function(el){
      var v=(l==='en')?el.getAttribute('data-en'):el.getAttribute('data-ar');
      if(v!==null) el.textContent=v;
    });
    each(document.querySelectorAll('[data-en-alt]'),function(el){
      var v=(l==='en')?el.getAttribute('data-en-alt'):el.getAttribute('data-ar-alt');
      if(v!==null) el.setAttribute('alt',v);
    });
    if(langTxt) langTxt.textContent=(l==='ar')?'EN':'ع';
    try{localStorage.setItem('me-lang',l);}catch(e){}
  }
  document.getElementById('langBtn').addEventListener('click',function(){
    applyLang(d.getAttribute('data-lang')==='ar'?'en':'ar');
  });
  applyLang(d.getAttribute('data-lang')||'ar');

  /* ---------- theme ---------- */
  function applyTheme(t){
    d.setAttribute('data-theme',t);
    var m=document.querySelector('meta[name="theme-color"]');
    if(m) m.setAttribute('content',t==='light'?'#F5F1EA':'#090909');
    try{localStorage.setItem('me-theme',t);}catch(e){}
  }
  document.getElementById('themeBtn').addEventListener('click',function(){
    applyTheme(d.getAttribute('data-theme')==='light'?'dark':'light');
  });

  /* ---------- intro ---------- */
  var intro=document.getElementById('intro');
  function endIntro(){
    if(!intro||intro.getAttribute('data-done')==='true') return;
    intro.setAttribute('data-done','true');
    var n=document.getElementById('heroName');
    if(n) n.classList.add('in');
    setTimeout(function(){ if(intro&&intro.parentNode) intro.parentNode.removeChild(intro); },900);
  }
  if(intro){
    setTimeout(endIntro, reduce?200:1900);
    var sk=document.getElementById('introSkip');
    if(sk) sk.addEventListener('click',endIntro);
    document.addEventListener('keydown',function(e){if(e.key==='Escape') endIntro();});
    intro.addEventListener('click',endIntro);
  }

  /* ---------- reveal ---------- */
  var rv=document.querySelectorAll('.rv');
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
    },{rootMargin:'0px 0px -8% 0px',threshold:.08});
    each(rv,function(el){io.observe(el);});
  } else { each(rv,function(el){el.classList.add('in');}); }

  /* ---------- nav active ---------- */
  var navLinks=document.querySelectorAll('.nav-links a');
  var secs=['home','about','services','projects','skills'].map(function(id){return document.getElementById(id);}).filter(Boolean);
  if('IntersectionObserver' in window){
    var nio=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(e.isIntersecting){
          each(navLinks,function(a){a.setAttribute('data-on', a.getAttribute('href')==='#'+e.target.id ? 'true':'false');});
          each(document.querySelectorAll('.code-side a'),function(a){a.setAttribute('data-on', a.getAttribute('href')==='#'+e.target.id ? 'true':'false');});
        }
      });
    },{rootMargin:'-45% 0px -50% 0px'});
    secs.forEach(function(s){nio.observe(s);});
  }

  /* ---------- burger ---------- */
  var burger=document.getElementById('burger'), menu=document.getElementById('menu'), mc=document.getElementById('menuClose');
  if(burger&&menu){
    burger.addEventListener('click',function(){menu.setAttribute('data-open','true');burger.setAttribute('aria-expanded','true');});
    if(mc) mc.addEventListener('click',function(){menu.setAttribute('data-open','false');burger.setAttribute('aria-expanded','false');});
    each(menu.querySelectorAll('a'),function(a){a.addEventListener('click',function(){menu.setAttribute('data-open','false');});});
  }

  /* ---------- hero tilt ---------- */
  var hp=document.getElementById('heroPhoto');
  if(hp && !reduce && window.matchMedia('(hover:hover)').matches){
    var raf=null;
    hp.addEventListener('mousemove',function(e){
      var r=hp.getBoundingClientRect();
      var x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
      if(raf) cancelAnimationFrame(raf);
      raf=requestAnimationFrame(function(){
        hp.style.setProperty('--ry',(x*10).toFixed(2)+'deg');
        hp.style.setProperty('--rx',(-y*8).toFixed(2)+'deg');
      });
    });
    hp.addEventListener('mouseleave',function(){
      hp.style.setProperty('--ry','0deg'); hp.style.setProperty('--rx','0deg');
    });
  }

  /* ---------- systems: travelling dot + words ---------- */
  var path=document.getElementById('runPath'), dot=document.getElementById('runDot');
  if(path&&dot){
    var len=path.getTotalLength();
    var t0=performance.now();
    if(!reduce){
      (function loop(now){
        var p=((now-t0)/5200)%1;
        var pt=path.getPointAtLength(p*len);
        dot.setAttribute('cx',pt.x); dot.setAttribute('cy',pt.y);
        dot.setAttribute('opacity', p<.04||p>.96 ? String(Math.min(1,(p<.04?p/.04:(1-p)/.04))) : '1');
        requestAnimationFrame(loop);
      })(t0);
    } else {
      var mid=path.getPointAtLength(len*.5); dot.setAttribute('cx',mid.x); dot.setAttribute('cy',mid.y);
    }
  }
  var words=document.getElementById('sysWords'), outer=document.getElementById('sysOuter');
  if(words&&outer){
    var items=words.querySelectorAll('span'), wi=0, timer=null;
    var paint=function(){ each(items,function(s,i){ s.setAttribute('data-on', i===wi?'true':'false'); }); };
    var start=function(){ if(timer) return; timer=setInterval(function(){ wi=(wi+1)%items.length; paint(); },1500); };
    var stop=function(){ clearInterval(timer); timer=null; };
    paint();
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ es.forEach(function(e){ e.isIntersecting?start():stop(); }); },{threshold:.25}).observe(outer);
    } else { start(); }
    document.addEventListener('visibilitychange',function(){ document.hidden?stop():null; });
  }
})();
