const R=Math.PI/180;
const tasFactor=(alt,oat)=>Math.sqrt((oat+273.15)/288.15/Math.pow(1-6.8756e-6*alt,5.2559));
function wind(course,from,ws){const a=(from-course)*R;return{head:ws*Math.cos(a),cross:ws*Math.sin(a)}}
function gsFrom(tas,course,from,ws){const w=wind(course,from,ws);return Math.sqrt(Math.max(0,tas*tas-w.cross*w.cross))-w.head}
function iasFor(gs,course,from,ws,f){const w=wind(course,from,ws);return Math.hypot(gs+w.head,w.cross)/f}
function hold(c,ws){const tas=c.vp*tasFactor(c.alt,c.oat);const tt=180/(1091*Math.tan(c.bank*R)/tas);
 const gsi=gsFrom(tas,c.crs,c.wd,ws),gso=gsFrom(tas,c.crs+180,c.wd,ws),tail=-wind(c.crs,c.wd,ws).head;
 const inbound=to=>Math.max(0,(gso*to-2*tail*tt)/gsi);
 return{tt,gsi,gso,inbound,lap:to=>2*tt+to+inbound(to),
  solve:T=>(T-2*tt*(1-tail/gsi))/(1+gso/gsi)}}
/* laps and outbound time that best use the available seconds */
function plan(c,avail){const h=hold(c,c.ws);let best={n:0,to:c.nom,res:avail,score:Math.abs(avail)};
 for(let n=1;n<=60;n++){const to=Math.min(180,Math.max(30,h.solve(avail/n))),res=avail-n*h.lap(to),score=Math.abs(res)+Math.abs(to-c.nom)/1000;
  if(score<best.score)best={n,to,res,score}}return best}
function coord(text,isLat){const n=(text.match(/\d+(\.\d+)?/g)||[]).map(Number),h=(text.match(/[NSEW]/i)||[''])[0].toUpperCase();
 if(!n.length||n.length>3||n[1]>=60||n[2]>=60||(h&&!(isLat?'NS':'EW').includes(h)))return NaN;
 let v=n[0]+(n[1]||0)/60+(n[2]||0)/3600;if(h==='S'||h==='W'||text.trim()[0]==='-')v=-v;return Math.abs(v)<=(isLat?90:180)?v:NaN}
/* great-circle true course and distance in NM */
function leg(a,b,c,d){const p=a*R,q=c*R,l=(d-b)*R;
 const dist=2*Math.asin(Math.sqrt(Math.sin((q-p)/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(l/2)**2))*3440.065;
 const crs=(Math.atan2(Math.sin(l)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(l))/R+360)%360;return{crs,dist}}
/* turn anticipation: lead distance, and the track distance saved by cutting the corner */
function turn(c,from,to){const tas=c.vp*tasFactor(c.alt,c.oat),rad=tas/3600/(1091*Math.tan(c.bank*R)/tas*R);
 const angle=Math.abs((to-from+540)%360-180),d=Math.min(angle,120)*R;return{angle,lead:rad*Math.tan(d/2),save:rad*(2*Math.tan(d/2)-d)}}
if(typeof module!=='undefined')module.exports={tasFactor,gsFrom,iasFor,hold,plan};
