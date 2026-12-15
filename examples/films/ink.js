// PAPER CIRCUITS — the print shop. All geometry is in 1920 × 1080 paper coordinates.
const canvas = document.querySelector('canvas'), g = canvas.getContext('2d', {alpha:false});
const K='#101526', P='#fff3d4', R='#ff5138', B='#2650f4', F='#ff96cc', Y='#ffca21',
  L='#caf645', M='#58e2ca', W='#fffdf2', TAU=Math.PI*2;
const {sin,cos,abs,PI,floor,max,min,pow,sqrt}=Math;
const clamp=x=>max(0,min(1,x)), mix=(a,b,u)=>a+(b-a)*u;
const ramp=(t,a,b)=>clamp((t-a)/(b-a)), s=(t,a,b)=>{const u=ramp(t,a,b);return u*u*(3-2*u)};
function pop(t,a=0,d=.5){const x=ramp(t,a,a+d)-1;return 1+2.55*x*x*x+1.55*x*x}
function part(x,y,a,k,draw,ky=k){g.save();g.translate(x,y);g.rotate(a);g.scale(k,ky);draw();g.restore()}
function alpha(op,draw){g.save();g.globalAlpha*=clamp(op);draw();g.restore()}
function ink(fill,edge,lw){if(fill){g.fillStyle=fill;g.fill()}if(edge){g.lineWidth=lw;g.strokeStyle=edge;g.stroke()}}
function rect(x,y,w,h,f,e=null,lw=8,r=0){g.beginPath();g.roundRect(x,y,w,h,r);ink(f,e,lw)}
function oval(x,y,rx,ry,f,e=null,lw=8){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);ink(f,e,lw)}
function dot(x,y,r,f,e=null,lw=8){oval(x,y,r,r,f,e,lw)}
function arc(x,y,r,a,b,c,w){g.beginPath();g.arc(x,y,r,a,b);ink(null,c,w)}
function path(d,f=null,e=K,lw=8){const p=new Path2D(d);if(f){g.fillStyle=f;g.fill(p)}if(e){g.strokeStyle=e;g.lineWidth=lw;g.stroke(p)}}
function line(x,y,x1,y1,c=K,w=8){g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);ink(null,c,w)}
function mask(d,draw){g.save();d();g.clip();draw();g.restore()}
function star(x,y,r,c,n=8,ang=0,inner=.6,e=null,lw=7){
  g.beginPath();for(let i=0;i<2*n;i++){let a=ang+i*PI/n,rr=i%2?r*inner:r;g.lineTo(x+rr*cos(a),y+rr*sin(a))}
  g.closePath();ink(c,e,lw)
}
function spark(x,y,r,c,angle=0){star(x,y,r,c,4,angle,.24)}
function fizz(x,y,r,t,c=K,n=11){
  if(t<0||t>1)return;
  for(let i=0;i<n;i++)part(x,y,TAU*i/n+t*.32,1,()=>{
    const d=r*(.47+1.65*t)*(1+.2*sin(i*31));line(d,0,d+r*.38*(1-t),0,c,15*(1-t))})
}
function halftone(x,y,w,h,ang,col=K,step=22,r=6){
  part(x,y,ang,1,()=>{g.beginPath();for(let i=0;i<w;i+=step)for(let j=0;j<h;j+=step){
    const b=r*(1-j/h);g.moveTo(i+b,j);g.arc(i,j,b,0,TAU)}ink(col)})
}
function burst(x,y,n,t,c,inner=0,outer=2400){
  part(x,y,t,1,()=>{for(let i=0;i<n;i++){
    const a=TAU*i/n,b=a+PI/n*.8;g.beginPath();g.moveTo(inner*cos(a),inner*sin(a));
    g.lineTo(outer*cos(a),outer*sin(a));g.lineTo(outer*cos(b),outer*sin(b));
    g.lineTo(inner*cos(b),inner*sin(b));g.closePath();ink(c)}})
}
function screw(x,y,a=1,r=16){dot(x,y,r,P,K,5);line(x-.66*r*cos(a),y-.66*r*sin(a),x+.66*r*cos(a),y+.66*r*sin(a),K,5)}
function tire(x,y,r,c,t,n=16){
  part(x,y,t,1,()=>{dot(0,0,r,K);dot(0,0,r*.91,c);dot(0,0,r*.74,K);
    for(let i=0;i<n;i++)part(0,0,TAU*i/n,1,()=>line(0,r*.69,0,r*.95,K,r*.067))})
}
function tape(x,y,w,h,ang,c,t){
  part(x,y,ang,1,()=>{rect(8,10,w,h,K,K);rect(0,0,w,h,c,K);mask(()=>rect(0,0,w,h),()=>{
    for(let i=-h;i<w+h;i+=h)line(i+t%1*h,h,i+h+t%1*h,0,K,h*.35)})})
}
// Optical centering on the cap height keeps rotating reels and billboards registered.
const SANS='"Noto Sans",sans-serif', MONO='"Adwaita Mono",monospace';
function type(str,x,y,sz,col=K,limit=1800,align='center',family=SANS,spacing=-.054){
  g.save();g.font=`${family===MONO?700:1000} ${sz}px ${family}`;g.textAlign=align;
  g.textBaseline='alphabetic';g.letterSpacing=(sz*spacing)+'px';g.fillStyle=col;
  g.fillText(str,x,y+sz*.352,limit);g.restore()
}
function mono(str,x,y,sz,col=K,limit=1780,align='center'){type(str,x,y,sz,col,limit,align,MONO,0)}
function tag(str,x,y,w,c=P,fg=K,angle=0,h=78){
  part(x,y,angle,1,()=>{rect(-w/2+7,-h/2+8,w,h,K);rect(-w/2,-h/2,w,h,c,K,6);
    mono(str,0,-2,h*.6,fg,w-42)})
}
function words(lines,x,y,w,size,col,t,a=-.05,leading=.91){
  part(x,y,a,1,()=>lines.forEach((v,i)=>{
    const q=pop(t,i*.11,.48);if(q<=0)return;
    part(0,size*leading*i+(1-q)*65,(q-1)*.075,q,()=>type(v,0,0,size,col,w,'left'),.45+.55*q)
  }))
}
function beat(t){return pow(1-(2*t%1),4)}
function blink(t){return 1-.95*pow(max(0,cos(2.42*t+.7)),120)}
// Dot, the pinball: expression follows the shot. Arm strokes are behind the silhouette.
function ball(x,y,r,t,angle=0,mood='smile',squash=1,arms=false){
  part(x,y,angle,r/100,()=>{
    if(arms){for(const i of [-1,1])part(0,0,0,i,()=>{
      const dy=-30+27*sin(t*9+i);path(`M70 31 Q155 68 152 ${dy}`,null,K,12);dot(152,dy,21,W,K,8);
      path(`M138 ${dy+10} l-6 -19 q-3 -14 13 -4`,W,K,7)},1)}
    part(0,0,0,1/squash,()=>{
      dot(0,0,100,Y,K,10);path('M-87 30 Q-26 116 93 9 Q79 84 9 94 Q-65 98 -87 30',R,null);
      arc(0,0,79,3.83,4.42,W,11);
      for(const i of [-1,1]){
        const ex=12+i*29;
        if(mood==='ouch')path(`M${ex-i*11} -29 l${i*22} 14 l${-22*i} 13`,null,K,10);
        else oval(ex,-14,12,30*blink(t),K);
        oval(ex+i*23,18,14,7,R)
      }
      if(mood==='shock')oval(11,35,13,16,K);
      else if(mood==='ouch')line(-6,35,27,32,K,8);
      else path('M-15 18 Q2 43 38 15 Q26 63 -3 42 Q-13 34 -15 18',K,K,5)
    },squash)
  })
}
function fly(fn,t,r,mood='smile',ang=.1,arms=false){
  for(let i=12;i>0;i--){const [x,y]=fn(t-i/42);dot(x,y,r*(1-i/14),i>8?F:i>4?R:K)}
  const [x,y]=fn(t);ball(x,y,r,t,ang,mood,1+.03*sin(t*10),arms)
}
function header(v,t){
  rect(55,43,419,69,K,null,0,35);dot(91,77,22,L);dot(91,77,9,K);
  arc(91,77,15,t*2,t*2+2,P,5);type('ts-quality',127,73,43,P,205,'left');
  mono(`0.${v}.0`,397,77,34,L,116);
  rect(1572,994,292,51,K,null,0,26);mono('AI-GENERATED',1719,1018,26,P,252);
}
function shutter(t,col,mode){
  if(abs(t)>.32)return;
  const p=s(t,-.32,.32);
  if(mode%2){
    part(960,540,-.15,1,()=>{let x=-3670+4750*p;
      rect(x,-1000,2590,2000,K);rect(x+70,-1000,2450,2000,col);
      for(let j=0;j<3;j++)line(x+2180+j*90,-1000,x+2180+j*90,1000,K,24);
      star(x+1270,0,660,K,18,p,.7);ball(x+1270,0,410,p,p*4-2,'shock')})
  }else{
    const r=1460*pow(s(.32-abs(t),0,.32),2);dot(960,540,r,K);
    if(r>0){dot(960,540,r*.86,col);star(960,540,r*.72,K,12,p*1.6,.65);dot(960,540,r*.35,P)}
  }
}
function end(v,t,c,action){
  rect(-80,-80,2080,1240,c);alpha(.11,()=>burst(1500,498,20,t*.045,P));
  const d=pop(t,0,.62),px=1460+480*(1-d);
  star(px,522,457+6*beat(t),K,22,t*.16,.82);
  star(px,522,427,P,22,t*.16,.82);dot(px,522,330,K);
  for(let j=0;j<3;j++)arc(px,522,302,t*1.6+j*2.094,t*1.6+.98+j*2.094,c,9);
  const jump=abs(sin(t*PI));ball(px,564-jump*113,191,t,sin(t*5)*.24,'smile',.89+.14*jump,true);
  part(95,514,-.06,1,()=>{
    tag(v===9?'FOR TYPESCRIPT':'CATCH-UP SERIES',213,-235,428,K,P,0,76);
    type('ts-quality',-5,-55,210,K,870,'left');
    type(`0.${v}.0`,0,160,230,K,860,'left');
    spark(662,158,76+10*beat(t),K,t);spark(803,132,42,K,-t);
  });
  part(0,899+(1-pop(t,.25))*330,0,1,()=>tag(action,608,0,1030,P,K,-.032,110));
}
function animate(v,shots,colors){
  const render=location.search.includes('render=1'),duration=v===9?36:24;
  canvas.width=innerWidth;canvas.height=innerHeight;
  g.lineJoin='round';g.lineCap='round';
  window.seek=t=>{
    g.setTransform(canvas.width/1920,0,0,canvas.height/1080,0,0);
    const i=shots.findLastIndex(([a])=>t>=a),[start,shot]=shots[i];
    g.save();shot(t-start);g.restore();
    for(let j=1;j<shots.length;j++)shutter(t-shots[j][0],colors[j%colors.length],j);
    header(v,t)
  };
  document.fonts.ready.then(()=>{
    window.seek(0);window.__ready=true;
    if(!render){const now=performance.now();requestAnimationFrame(function loop(at){
      window.seek(((at-now)/1000)%duration);requestAnimationFrame(loop)})}
  })
}
