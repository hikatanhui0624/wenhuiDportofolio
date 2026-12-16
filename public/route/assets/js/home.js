/* Route and variable-type layout adapted from bycat works, MIT. */
(() => {
  const $ = s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const p=new URLSearchParams(location.search), rm=p.has('rm')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frozen=p.has('it'), speed=Math.max(.02,Number(p.get('ts'))||1);
  const title=$('h1'), hero=$('.hero'), start=$('.start'), side=$('.hero__cn'), plan=$('.route__plan'), walk=$('.route__walk'), marker=$('.walker');
  const root=document.documentElement;
  root.classList.add(rm?'no-anim':'motion');
  const map=p.has('nogl')?null:Terrain.mount($('canvas'),{reduce:rm||frozen,hi:'#c99a00',ink:'#1a1c14',alpha:.161,levels:10,seed:1.75,rise:rm?2:-1});
  if(!map) $('canvas').hidden=true;
  all('.hero__w').forEach(w=>w.replaceChildren(...Array.from(w.textContent,l=>Object.assign(document.createElement('span'),{textContent:l}))));
  const letters=all('.hero__w span'),vertical=all('.hero__cn span'), masks=all('[data-mask]>span'), details=all('.reveal');
  const clamp=x=>Math.min(1,Math.max(0,x)), ease=x=>1-Math.pow(1-clamp(x),5);
  const status=window.__site={map,rm,ready:false};
  const stops=all('.stop'),chips=all('.works__index a'),zones=all('[data-zone]'),hd=$('.hd');
  let lut=[],len=0,raf,epoch,done=false,positions=[],ranges=[],current,previous=0;
  const rect=el=>{
    const b=el.getBoundingClientRect();
    return {x:b.left+b.width/2,y:b.top+scrollY+b.height/2,top:b.top+scrollY,bottom:b.bottom+scrollY,left:b.left};
  };
  function fit(){
    const w=hero.clientWidth,h=hero.clientHeight,mobile=w<=760,box=title.parentElement;
    const available=box.clientWidth;
    title.style.fontStretch='75%';
    let fs=Math.min(h*(mobile ? .19 : .293),available*.55);
    const size=x=>title.style.setProperty('--fs',x+'px');
    size(fs);
    for(let i=0;i<3;i++){fs=Math.min(fs,fs*available/title.getBoundingClientRect().width);size(fs)}
    let lo=75,hi=100;
    for(let i=0;i<10;i++){
      let m=(lo+hi)/2;title.style.fontStretch=m+'%';
      if(title.getBoundingClientRect().width>available)hi=m;else lo=m;
    }
    title.style.fontStretch=lo+'%';
    side.style.visibility='';side.style.fontSize='';
    const room=box.offsetTop-side.offsetTop-24;
    if(side.offsetHeight>room)side.style.fontSize=Math.max(1,room*parseFloat(getComputedStyle(side).fontSize)/side.offsetHeight)+'px';
    if(room<82)side.style.visibility='hidden';
    start.style.top='';start.style.top=Math.max(h<=500?48:80,Math.min(start.offsetTop,box.offsetTop-52))+'px';
    build(w,h,mobile);
  }
  function build(w,h,mobile){
    const x=start.offsetLeft+8,y=start.offsetTop+start.offsetHeight/2,gap=rect($('.hero__gap i'));
    const foot=rect($('.hero__foot')), work=rect($('#work .sec-h__t')),index=rect($('.works__index'));
    const left=mobile?13:work.left-w*.05, edge=mobile?13:w*.67;
    let d='M'+x+','+y;
    function curve(ax,ay,bx,by,cx,cy){d+=' C'+[ax,ay,bx,by,cx,cy].join(' ')}
    function line(x,y){d+=' L'+x+' '+y}
    if(mobile){
      curve(x,y+40,13,y+40,13,y+100);
      line(13,index.bottom+20);
    }else{
      const dy=gap.y-y;
      curve(x,y+dy*.39,gap.x,y+dy*.54,gap.x,gap.y);
      curve(gap.x,gap.y+65,gap.x-9,foot.top-38,gap.x+10,foot.top-22);
      curve(gap.x+32,foot.top-4,edge,foot.top-18,edge,h);
      curve(edge,h+innerHeight*.14,left,h+innerHeight*.03,left,work.top+14);
      line(left,index.bottom+20);
    }
    let prev={x:left,bottom:index.bottom+20};
    ranges=stops.map((stop,i)=>{
      const pin=rect(stop.querySelector('.stop__pin')),b=rect(stop);
      const distance=b.top-prev.bottom;
      const bend=mobile?5:Math.min(34,w*.025);
      const dir=i%2===0?1:-1;
      curve(prev.x,prev.bottom+distance*.64,pin.x+dir*bend,b.top-distance*.77,pin.x+dir*bend,b.top-distance*.42);
      curve(pin.x+dir*bend,b.top-distance*.34,pin.x,b.top-distance*.22,pin.x,pin.y);
      line(pin.x,b.bottom);
      prev={x:pin.x,bottom:b.bottom};
      return {...b,pin:pin.y};
    });
    const about=rect($('.about .sec-h__t')),end=rect($('.about__lk')),ax=mobile?13:about.left-w*.05;
    curve(prev.x,prev.bottom+innerHeight*.17,ax,about.top-innerHeight*.21,ax,about.top);
    line(ax,about.bottom);
    const endY=mobile?about.bottom+32:end.y;
    curve(ax,about.bottom+28,mobile?13:end.left-50,endY-35,mobile?13:end.left-27,endY);
    $('.route').style.height=Math.ceil(endY+6)+'px';
    plan.setAttribute('d',d);walk.setAttribute('d',d);
    len=plan.getTotalLength();walk.style.strokeDasharray=len+' '+len;
    lut=Array.from({length:1201},(_,i)=>plan.getPointAtLength(i*len/1200));
    positions=zones.map(z=>rect(z).top-(z.classList.contains('stop')?innerHeight*.08:0));
    status.ranges=ranges;
    update();
  }
  function setZone(zone){
    if(zone===current)return;
    const instant=rm||frozen||!current;
    current=zone;
    const {paper='#eeebe2',ink='#1a1c14',hi='#c99a00'}=zone.dataset;
    const sign='#f5d311';
    const keys=['--paper','--ink','--sign'];
    const target=[paper,ink,sign].map(s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)));
    const from=status.rgb||target;
    cancelAnimationFrame(status.blend);
    const startTime=performance.now();
    function blend(now){
      const k=instant?1:clamp((now-startTime)/1100);
      const a=k<.5?4*k*k*k:1-4*(1-k)**3;
      status.rgb=target.map((c,i)=>c.map((v,j)=>from[i][j]+(v-from[i][j])*a));
      keys.forEach((key,i)=>root.style.setProperty(key,'rgb('+status.rgb[i].map(Math.round).join(',')+')'));
      if(k<1)status.blend=requestAnimationFrame(blend);
    }
    blend(startTime);
    map?.set({paper,ink,hi,alpha:zone.id==='contact' ? .09 : .161},instant?0:1100);
    status.zone=zone.dataset.zone;
    $('.hd__where span').textContent=status.zone;
    chips.forEach((a,i)=>{
      const active=stops[i]===zone;
      a.classList.toggle('is-on',active);
      if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    });
  }
  function update(){
    if(!lut.length)return;
    const sy=scrollY,vh=innerHeight;
    const target=sy<vh?lut[0].y+sy/vh*(vh*1.62-lut[0].y):sy+vh*.62;
    let lo=0,hi=1200;
    while(lo<hi){const mid=(lo+hi)>>1;if(lut[mid].y<target)lo=mid+1;else hi=mid}
    const a=lut[Math.max(0,lo-1)],b=lut[lo];
    const f=clamp((target-a.y)/Math.max(.001,b.y-a.y)),k=lo?(lo-1+f)/1200:0;
    status.progress=k;
    walk.style.strokeDashoffset=rm?0:len*(1-k);
    marker.style.opacity=!rm&&k>0&&k<1?1:0;
    marker.style.transform='translate3d('+(a.x+(b.x-a.x)*f)+'px,'+(a.y+(b.y-a.y)*f)+'px,0)';
    marker.firstChild.style.transform='rotate('+Math.atan2(b.y-a.y,b.x-a.x)+'rad)';
    let idx=0;
    positions.forEach((top,i)=>{if(sy+vh*.5>=top)idx=i});
    setZone(zones[idx]);
    if(!rm)map?.travel(sy*.31);
    stops.forEach((el,i)=>{
      const r=ranges[i];
      el.classList.toggle('is-on',target>=r.pin);
      if(rm||r.top<sy+vh*.93)el.classList.add('is-shown');
      if(!rm&&r.bottom>=sy&&r.top<=sy+vh)el.style.setProperty('--py',((sy+vh/2-r.y)/vh*1.4).toFixed(3));
    });
    hd.classList.toggle('scrolled',sy>60);
    if(Math.abs(sy-previous)>3||sy<75){
      hd.classList.toggle('is-hidden',!rm&&sy>75&&sy>previous&&!hd.matches(':focus-within'));
      previous=sy;
    }
  }
  function paint(t){
    status.time=t;
    const step=(at,dur)=>ease((t-at)/dur);
    const v=clamp(t/2.6);
    if(map){map.rise.v=-.96+2.56*(v<.5?4*v*v*v:1-4*(1-v)**3);if(rm||frozen||t>=2.6)map.redraw()}
    $('.hero__foot').style.setProperty('--fl',step(.1,1.8));
    letters.forEach((s,i)=>s.style.transform='translateY('+((1-step(.25+.055*i,1.5))*145)+'%)');
    masks.forEach((s,i)=>s.style.transform='translateY('+((1-step(.60+i*.08,1.2))*110)+'%)');
    [...vertical,...details].forEach((el,i)=>{const a=step(.62+.065*i,1.2);el.style.opacity=a;el.style.transform='translateY('+(1-a)*22+'px)'});
    const k=clamp((t-.97)/.9)-1;start.style.transform='scale('+(1+3*k**3+2*k**2)+')';
    start.style.opacity=step(.97,.6);$('.route').style.opacity=step(1.25,1.4);
  }
  function skip(){if(done||frozen)return;done=true;cancelAnimationFrame(raf);paint(3)}
  function frame(now){if(done)return;const t=(now-epoch)*.001*speed;paint(t);if(t<2.66)raf=requestAnimationFrame(frame);else done=true}
  function begin(){
    fit();status.ready=true;
    if(rm||location.hash||p.has('nointro')||(!p.has('intro')&&scrollY>0))skip();
    else if(frozen)paint(Math.max(0,Number(p.get('it'))||0));
    else if(!done){epoch=performance.now();raf=requestAnimationFrame(frame)}
  }
  if(!rm)paint(0);
  ['wheel','pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,skip,{passive:true}));
  addEventListener('resize',fit);addEventListener('scroll',update,{passive:true});
  hd.addEventListener("focusin",()=>hd.classList.remove("is-hidden"));
  if(window.ResizeObserver)new ResizeObserver(()=>{if(status.ready)fit()}).observe($("main"));
  document.fonts.load('800 100px Bricolage','Wenhui Dong').then(begin,begin);
})();
