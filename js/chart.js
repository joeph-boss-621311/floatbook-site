/* ============================================================
   chart.js — FBChart: smooth glowing area chart you can scrub.
   FBChart.mount(el, txns, {title, ranges:[7,30,90], def:7, height:150})
   Profit/day = sum of `charge`. Drag a finger across to read any day.
   ============================================================ */
(function(){
  var uid=0;
  function naira(n){ return '₦'+Math.round(Number(n)||0).toLocaleString('en-NG'); }
  function series(txns,n){
    var days=[],i,d; for(i=n-1;i>=0;i--){ d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-i); days.push({t:d.getTime(),p:0,n:0}); }
    var first=days[0].t, idx={}; days.forEach(function(x,k){ idx[x.t]=k; });
    (txns||[]).forEach(function(t){ var x=new Date(t.occurred_at); x.setHours(0,0,0,0); var k=idx[x.getTime()]; if(k!==undefined){ days[k].p+=Number(t.charge)||0; days[k].n++; } });
    return days;
  }
  function smooth(P,bot){ /* Catmull-Rom -> cubic bezier, y clamped so it never dips below the baseline */
    if(P.length<2) return 'M'+P[0].x+','+P[0].y;
    var d='M'+P[0].x.toFixed(1)+','+P[0].y.toFixed(1);
    for(var i=0;i<P.length-1;i++){ var p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2;
      var c1x=p1.x+(p2.x-p0.x)/6, c1y=Math.min(bot,p1.y+(p2.y-p0.y)/6), c2x=p2.x-(p3.x-p1.x)/6, c2y=Math.min(bot,p2.y-(p3.y-p1.y)/6);
      d+=' C'+c1x.toFixed(1)+','+c1y.toFixed(1)+' '+c2x.toFixed(1)+','+c2y.toFixed(1)+' '+p2.x.toFixed(1)+','+p2.y.toFixed(1); }
    return d;
  }
  function label(t,i,n){ var d=new Date(t); if(i===n-1) return 'Today'; return d.toLocaleDateString('en-NG',{weekday:'short',day:'numeric',month:'short'}); }
  function mount(el,txns,o){
    o=o||{}; var ranges=o.ranges||[7,30,90], cur=o.def||ranges[0], H=o.height||150, id='fbc'+(++uid);
    el.innerHTML='<div class="fbc"><div class="fbc-head"><div class="fbc-meta"><div class="fbc-k">'+(o.title||'Profit')+' · <span class="fbc-d"></span></div><div class="fbc-v"></div><div class="fbc-s"></div></div>'+
      '<div class="fbc-seg" style="--n:'+ranges.length+'"><i></i>'+ranges.map(function(r){return '<button type="button" data-r="'+r+'">'+r+'D</button>';}).join('')+'</div></div>'+
      '<div class="fbc-plot" style="height:'+H+'px"></div><div class="fbc-x"></div></div>';
    var root=el.firstChild, plot=root.querySelector('.fbc-plot'), xl=root.querySelector('.fbc-x'), seg=root.querySelector('.fbc-seg'),
        vEl=root.querySelector('.fbc-v'), dEl=root.querySelector('.fbc-d'), sEl=root.querySelector('.fbc-s');
    function draw(first){
      var S=series(txns,cur), W=plot.clientWidth||320, padX=6, top=14, bot=H-6, n=S.length;
      var max=Math.max.apply(null,S.map(function(d){return d.p;}).concat([1]))*1.12;
      var P=S.map(function(d,i){ return {x:padX+i*(W-2*padX)/(n-1), y:bot-(d.p/max)*(bot-top)}; });
      var line=smooth(P,bot), area=line+' L'+P[n-1].x.toFixed(1)+','+bot+' L'+P[0].x.toFixed(1)+','+bot+' Z';
      var avg=S.reduce(function(s,d){return s+d.p;},0)/n, ay=bot-(avg/max)*(bot-top);
      plot.innerHTML='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><defs>'+
        '<linearGradient id="'+id+'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35E7FF" stop-opacity=".5"/><stop offset=".6" stop-color="#7C5CFF" stop-opacity=".12"/><stop offset="1" stop-color="#7C5CFF" stop-opacity="0"/></linearGradient>'+
        '<linearGradient id="'+id+'l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7C5CFF"/><stop offset=".5" stop-color="#35E7FF"/><stop offset="1" stop-color="#34E5A8"/></linearGradient></defs>'+
        [0.25,0.5,0.75].map(function(f){ var y=(top+(bot-top)*f).toFixed(1); return '<line x1="0" x2="'+W+'" y1="'+y+'" y2="'+y+'" class="g"/>'; }).join('')+
        '<line x1="0" x2="'+W+'" y1="'+ay.toFixed(1)+'" y2="'+ay.toFixed(1)+'" class="avg"/>'+
        '<path d="'+area+'" fill="url(#'+id+'a)" class="area"/>'+
        '<path d="'+line+'" class="halo3" stroke="url(#'+id+'l)"/><path d="'+line+'" class="halo2" stroke="url(#'+id+'l)"/><path d="'+line+'" class="ln" stroke="url(#'+id+'l)"/>'+
        '<line class="guide" y1="'+top+'" y2="'+bot+'"/><circle class="dot-h" r="11"/><circle class="dot" r="5"/></svg><div class="fbc-tip"></div>';
      var svg=plot.firstChild, ln=svg.querySelector('.ln'), L=ln.getTotalLength?ln.getTotalLength():600;
      [].forEach.call(svg.querySelectorAll('.ln,.halo2,.halo3'),function(p){ p.style.strokeDasharray=L; p.style.strokeDashoffset=L; p.getBoundingClientRect(); p.style.transition='stroke-dashoffset 1.3s cubic-bezier(.16,1,.3,1)'; p.style.strokeDashoffset=0; });
      svg.querySelector('.area').style.animation='fbcfade 1.2s .2s both';
      var guide=svg.querySelector('.guide'), dot=svg.querySelector('.dot'), dh=svg.querySelector('.dot-h'), tip=plot.querySelector('.fbc-tip');
      function show(i,tipOn){ var p=P[i], d=S[i]; guide.setAttribute('x1',p.x);guide.setAttribute('x2',p.x); dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y); dh.setAttribute('cx',p.x);dh.setAttribute('cy',p.y);
        vEl.textContent=naira(d.p); dEl.textContent=label(d.t,i,n); sEl.textContent=d.n+' transaction'+(d.n===1?'':'s');
        if(tipOn){ tip.textContent=naira(d.p); tip.style.left=Math.max(30,Math.min(W-30,p.x))+'px'; tip.style.top=Math.max(0,p.y-40)+'px'; tip.classList.add('on'); } else tip.classList.remove('on'); }
      var last=n-1; show(last,false);
      function at(e){ var r=plot.getBoundingClientRect(); var x=(e.clientX-r.left)/r.width*W; var best=0,bd=1e9; P.forEach(function(p,i){ var dd=Math.abs(p.x-x); if(dd<bd){bd=dd;best=i;} }); return best; }
      plot.onpointerdown=function(e){ try{plot.setPointerCapture(e.pointerId);}catch(_){} show(at(e),true); };
      plot.onpointermove=function(e){ if(e.buttons||e.pointerType==='touch'||e.pointerType==='mouse') show(at(e),true); };
      plot.onpointerup=plot.onpointercancel=plot.onpointerleave=function(){ show(last,false); };
      var step=Math.max(1,Math.ceil(n/4)); xl.innerHTML=S.map(function(d,i){ return (i%step===0||i===n-1)?'<span style="left:'+(P[i].x/W*100).toFixed(1)+'%">'+(i===n-1?'Today':new Date(d.t).toLocaleDateString('en-NG',{day:'numeric',month:'short'}))+'</span>':''; }).join('');
    }
    function setRange(r){ cur=r; seg.style.setProperty('--i',ranges.indexOf(r)); [].forEach.call(seg.querySelectorAll('button'),function(b){ b.classList.toggle('on',+b.dataset.r===r); }); draw(); }
    seg.addEventListener('click',function(e){ var b=e.target.closest('button'); if(b) setRange(+b.dataset.r); });
    setRange(cur);
    var rt; window.addEventListener('resize',function(){ clearTimeout(rt); rt=setTimeout(draw,150); });
  }
  window.FBChart={mount:mount};
})();
