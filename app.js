const $=i=>document.getElementById(i),KEY='flypast';
const secs=s=>{const p=s.trim().split(':').map(Number);return/^\d{1,2}:\d{2}(:\d{2})?$/.test(s.trim())?p[0]*3600+p[1]*60+(p[2]||0):NaN};
const clock=t=>{t=((Math.round(t)%86400)+86400)%86400;return[t/3600,t/60%60,t%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')};
const mmss=t=>(t<0?'-':'')+Math.floor(Math.abs(Math.round(t))/60)+':'+String(Math.abs(Math.round(t))%60).padStart(2,'0');
const F=['tot','off','lat1','lon1','crs','dir','nom','bank','vp','vmin','vmax','alt','qnh','wd','ws','oat'];
const now=()=>{const d=new Date();return d.getHours()*3600+d.getMinutes()*60+d.getSeconds()+d.getMilliseconds()/1000+(+$('off').value||0)};
let S={mode:'idle'},pos=null,watch=null;
function save(){try{localStorage.setItem(KEY,JSON.stringify({f:Object.fromEntries(F.map(k=>[k,$(k).value])),w:[...document.querySelectorAll('.wp')].map(r=>[r.querySelector('.la').value,r.querySelector('.lo').value])}))}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(!d)return;F.forEach(k=>$(k).value=d.f[k]);
 while(document.querySelectorAll('.wp').length<d.w.length)addRow();while(document.querySelectorAll('.wp').length>d.w.length)delRow();
 document.querySelectorAll('.wp').forEach((r,i)=>{r.querySelector('.la').value=d.w[i][0];r.querySelector('.lo').value=d.w[i][1]})}catch(e){}}
function addRow(){const r=document.querySelectorAll('.wp'),n=r[r.length-1].cloneNode(true);n.querySelectorAll('input').forEach(i=>{i.value='';i.onchange=changed});$('wps').appendChild(n)}
function delRow(){const r=document.querySelectorAll('.wp');if(r.length>1)r[r.length-1].remove()}
function cfg(){const c={};for(const k of['crs','nom','bank','vp','alt','qnh','vmin','vmax','wd','ws','oat']){c[k]=parseFloat($(k).value);if(!isFinite(c[k]))return null}
 c.tot=secs($('tot').value);if(!isFinite(c.tot)||!(c.qnh>850&&c.qnh<1100)||c.vp<=0||c.bank<=0||c.bank>=60||c.vmin>c.vmax)return null;
 c.alt+=145366.45*(1-Math.pow(c.qnh/1013.25,.190284));
 c.pts=[[$('lat1'),$('lon1')],...[...document.querySelectorAll('.wp')].map(w=>[w.querySelector('.la'),w.querySelector('.lo')])].map(([a,o])=>[coord(a.value,true),coord(o.value,false)]);
 if(c.pts.some(p=>!isFinite(p[0]+p[1])))return null;
 c.legs=c.pts.slice(1).map((p,i)=>leg(...c.pts[i],...p));if(c.legs.some(l=>!(l.dist>0)))return null;
 c.legs.forEach((l,i)=>{l.map=l.dist;l.turn=turn(c,i?c.legs[i-1].crs:c.crs,l.crs);l.dist=Math.max(.1,l.dist-l.turn.save)});return c}
const fc=(c,crs)=>gsFrom(c.vp*tasFactor(c.alt,c.oat),crs,c.wd,c.ws);
const runTime=c=>c.legs.reduce((a,l)=>a+l.dist/fc(c,l.crs)*3600,0);
const rest=(c,i)=>c.legs.slice(i+1).reduce((a,l)=>a+l.dist,0);
function setup(){const c=cfg(),m=S.mode;
 $('run').textContent=c?c.legs.map((l,i)=>`Leg ${i+1}: ${String(Math.round(l.crs)%360).padStart(3,'0')}°T, ${l.map.toFixed(1)} NM, turn ${Math.round(l.turn.angle)}° (start ${l.turn.lead.toFixed(1)} NM early)`).join(' · '):'Check the figures entered.';
 $('pa').textContent=c?`Pressure altitude used: ${Math.round(c.alt)} ft`:'';
 S=c?{c,mode:m==='idle'?'idle':'toFix',exit:c.tot-runTime(c),legs:[],i:0,min:1e9,last:0}:{mode:'idle'};drawRoute();render()}
function changed(){save();setup()}
function startRun(){S.mode='run';S.i=0;S.min=1e9}
/* called each time the aircraft passes the hold fix */
function overFix(){if(!S.c)return;const c=S.c,p=plan(c,S.exit-now());S.p=p;S.last=now();S.min=1e9;
 if(p.n===0)return startRun();
 const h=hold(c,c.ws),side=$('dir').value.toLowerCase();S.mode='hold';
 S.legs=[[`Turn ${side} to outbound`,h.tt],['Outbound leg',p.to],[`Turn ${side} to inbound`,h.tt],['Inbound to the fix',h.inbound(p.to)]];S.start=now()}
function update(lat,lon,kt,acc){const prev=pos;
 if(kt==null&&prev){const dt=(Date.now()-prev.at)/1000;if(dt>0)kt=leg(prev.lat,prev.lon,lat,lon).dist/dt*3600}
 let hdg=prev?prev.hdg:0;if(prev){const m=leg(prev.lat,prev.lon,lat,lon);if(m.dist>.005)hdg=m.crs}
 pos={lat,lon,kt:kt||0,acc,hdg,at:Date.now()};
 if(!(acc>500)){trail.push([lat,lon]);if(trail.length>3000)trail.shift()}
 const c=S.c;if(!c||acc>500)return render();
 if(S.mode==='toFix'||S.mode==='hold'){const d=leg(lat,lon,...c.pts[0]).dist,near=c.legs[0].turn.lead+.8;
   S.min=Math.min(S.min,d);if(S.min<near&&d>S.min+.05&&now()-S.last>60)overFix()}
 if(S.mode==='run'){const d=leg(lat,lon,...c.pts[S.i+1]).dist;S.min=Math.min(S.min,d);
   if(S.i<c.legs.length-1){if(d<=c.legs[S.i+1].turn.lead+.15){S.i++;S.min=1e9}}
   else if(d<.05||(S.min<.5&&d>S.min+.05)){S.mode='done';S.result=now()-c.tot}}
 render()}
const word=e=>Math.abs(e)<=1?'ON TIME':Math.abs(Math.round(e))+' s '+(e>0?'LATE':'EARLY');
function render(){drawRoute();const c=S.c,t=now(),set=(i,v)=>$(i).textContent=v;set('now',clock(t));
 const age=pos?(Date.now()-pos.at)/1000:1e9,live=age<5&&pos.acc<=500;
 set('gps',!pos?(watch==null?'GPS off':'Waiting for GPS'):live?`GPS ±${Math.round(pos.acc)} m`:'GPS LOST');$('gps').className=live?'ok':'bad';
 set('curtot',c?clock(c.tot):'--');set('gs',live?Math.round(pos.kt):'--');
 let err=null,gsn=null,ias=c?c.vp:null,msg='',phase=c?'Ready':'Check Setup',l1='Hold exit in',v1=c?S.exit-t:null;
 if(c&&S.mode==='toFix'){phase=pos?`To hold fix · ${leg(pos.lat,pos.lon,...c.pts[0]).dist.toFixed(1)} NM`:'To hold fix';
   if(live&&pos.kt>20){const eta=t+leg(pos.lat,pos.lon,...c.pts[0]).dist/pos.kt*3600;if(eta>S.exit)err=eta-S.exit}}
 if(c&&S.mode==='hold'){let e=t-S.start,k=0;while(k<3&&e>S.legs[k][1])e-=S.legs[k++][1];
   phase=S.legs[k][0]+' · '+mmss(S.legs[k][1]-e);err=-S.p.res;msg=`Laps including this one: ${S.p.n}. Outbound ${Math.round(S.p.to)} s.`;
   const lead=c.legs[0].turn.lead/fc(c,c.crs)*3600;if(S.p.n===1&&k===3&&t>=S.exit-lead)startRun()}
 if(c&&S.mode==='run'){const nx=c.pts[S.i+1],d=pos?leg(pos.lat,pos.lon,...nx).dist:c.legs[S.i].dist,total=d+rest(c,S.i),left=c.tot-t,crs=c.legs[S.i].crs;
   phase=`${S.i===c.legs.length-1?'To target':'To WP'+(S.i+1)} · ${d.toFixed(1)} NM · ${String(Math.round(pos?leg(pos.lat,pos.lon,...nx).crs:crs)%360).padStart(3,'0')}°T`;l1='Time to TOT';v1=left;
   if(left>15){gsn=total/left*3600;const want=iasFor(gsn,crs,c.wd,c.ws,tasFactor(c.alt,c.oat));ias=Math.min(c.vmax,Math.max(c.vmin,want));
     if(Math.abs(want-ias)>.5){msg=`On time needs ${Math.round(want)} kt IAS, outside your limits.`}}
   else ias=null;
   if(live&&pos.kt>20)err=t+total/pos.kt*3600-c.tot}
 if(S.mode==='done'){phase='Over target';err=S.result;l1='Time to TOT';v1=0;ias=null}
 if(S.mode!=='idle'&&!live&&S.mode!=='done'){msg='No GPS: position and speed are not updating.'}
 set('phase',phase);set('l1',l1);set('v1',v1==null?'--:--':mmss(v1));set('ias',ias==null?'--':Math.round(ias));set('gsn',gsn==null?'--':Math.round(gsn));set('msg',msg);
 $('msg').className=/No GPS|limits/.test(msg)?'bad':'';
 set('v2',err==null?'--':word(err));$('v2').className='mid '+(err!=null&&Math.abs(err)<=5?'ok':'bad')}
/* offline moving map: north up, drawn on the phone from the route and GPS */
let trail=[];
function drawRoute(){const cv=$('map'),w=cv.clientWidth,H=cv.clientHeight;if(!S.c||!w||!cv.getContext)return;
 const k=window.devicePixelRatio||1;cv.width=w*k;cv.height=H*k;const g=cv.getContext('2d');g.scale(k,k);
 const o=S.c.pts[0],cos=Math.cos(o[0]*R),xy=p=>({x:(p[1]-o[1])*60*cos,y:(p[0]-o[0])*60});
 const way=S.c.pts.map(xy),me=pos&&xy([pos.lat,pos.lon]),all=me?[...way,me]:way;
 const xs=all.map(q=>q.x),ys=all.map(q=>q.y),x0=Math.min(...xs),x9=Math.max(...xs),y0=Math.min(...ys),y9=Math.max(...ys);
 const s=Math.min((w-80)/Math.max(x9-x0,4),(H-80)/Math.max(y9-y0,4));
 const P=q=>[w/2+(q.x-(x0+x9)/2)*s,H/2-(q.y-(y0+y9)/2)*s];
 const line=(pts,col,width)=>{g.beginPath();g.strokeStyle=col;g.lineWidth=width;pts.forEach((q,i)=>i?g.lineTo(...P(q)):g.moveTo(...P(q)));g.stroke()};
 line(way,'#aab4c3',2);line(trail.map(xy),'#1d6fd6',3);
 g.font='13px system-ui';g.textAlign='center';
 way.forEach((q,i)=>{const[a,b]=P(q),last=i===way.length-1;g.fillStyle=last?'#ff6b61':'#ffd54f';g.beginPath();g.arc(a,b,6,0,7);g.fill();g.fillStyle='#fff';g.fillText(i===0?'Hold fix':last?'Target':'WP'+i,a,b+22)});
 if(me){g.save();g.translate(...P(me));g.rotate((pos.hdg||0)*R);g.fillStyle='#3ee07f';g.beginPath();g.moveTo(0,-13);g.lineTo(9,10);g.lineTo(0,5);g.lineTo(-9,10);g.closePath();g.fill();g.restore()}
 const bar=[1,2,5,10,20,50,100].find(n=>n*s>40)||100;g.fillStyle='#fff';g.fillRect(12,H-14,bar*s,2);g.textAlign='left';g.fillText(bar+' NM',12,H-20);g.fillText('N ↑',12,18)}
const tab=f=>{$('fly').hidden=!f;$('set').hidden=f;$('tfly').setAttribute('aria-pressed',f);$('tset').setAttribute('aria-pressed',!f);scrollTo(0,0);if(f)drawRoute()};
function revise(t){if(!S.c||S.mode==='done'||!(t>now())){$('revmsg').textContent='Enter a later time, as HH:MM:SS.';return}
 $('tot').value=clock(t);save();S.c.tot=t;S.exit=t-runTime(S.c);$('revmsg').textContent='TOT now '+clock(t);
 if(S.mode==='hold'){const total=S.legs.reduce((a,l)=>a+l[1],0),p=plan(S.c,S.exit-S.start-total);S.p={n:p.n+1,to:S.p.to,res:p.res}}render()}
function confirmTap(id,label,fn){let a=null;$(id).onclick=()=>{if(!a){$(id).textContent='Tap again';a=setTimeout(()=>{a=null;$(id).textContent=label},3000);return}clearTimeout(a);a=null;$(id).textContent=label;fn()}}
$('tfly').onclick=()=>tab(true);$('tset').onclick=()=>tab(false);
$('go').onclick=()=>{if(watch!=null||!S.c)return;if(!navigator.geolocation){$('msg').textContent='This browser has no location access.';return}
 S.mode='toFix';$('go').textContent='GPS on';
 watch=navigator.geolocation.watchPosition(p=>{const k=p.coords;update(k.latitude,k.longitude,k.speed==null?null:k.speed*1.94384,k.accuracy)},
  e=>{if(e.code===1){navigator.geolocation.clearWatch(watch);watch=null;$('go').textContent='Start GPS';$('msg').textContent='Location permission was refused. Allow it in Settings.'}},{enableHighAccuracy:true,maximumAge:0});
 navigator.wakeLock?.request('screen').catch(()=>{})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&watch!=null)navigator.wakeLock?.request('screen').catch(()=>{})});
confirmTap('rs','Reset',()=>{setup()});confirmTap('leave','Leave hold now',()=>{if(S.c){startRun();render()}});confirmTap('wipe','Clear saved data',()=>{try{localStorage.removeItem(KEY)}catch(e){}location.reload()});
$('fix').onclick=()=>{if(S.mode==='toFix'||S.mode==='hold'){overFix();render()}};
$('apply').onclick=()=>revise(secs($('rev').value));
document.querySelectorAll('.adj[data-s]').forEach(b=>b.onclick=()=>{if(S.c)revise(S.c.tot+Number(b.dataset.s))});
document.querySelectorAll('input:not(#rev),#dir').forEach(e=>e.onchange=changed);
$('add').onclick=()=>{addRow();changed()};$('del').onclick=()=>{delRow();changed()};
load();setup();setInterval(render,500);
if('serviceWorker'in navigator&&window.isSecureContext){navigator.serviceWorker.register('sw.js').catch(()=>{});
 navigator.serviceWorker.ready.then(()=>{$('offline').textContent='Saved for offline use.';$('offline').className='ok'})}
