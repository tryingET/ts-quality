// 0.8 • Pull focus. The same iris becomes a viewfinder, a clock, then a map pin.
function iris(t){
  rect(0,0,1920,1080,F);halftone(-138,771,1432,524,-.12,'#dc63a7',22,7);
  const open=s(t,0,1.51),drive=s(t,3.55,4.2),x=1316-301*drive;
  part(x,530,-.12+.05*sin(2*t),.88+.09*open+drive,()=>{
    rect(-420,-370,326,105,K,K,7,28);rect(-379,-453,234,121,Y,K,10,34);
    rect(-544,-313,1100,710,K,K,9,90);rect(-560,-332,1106,706,M,K,12,90);
    rect(-559,-111,1104,296,K);rect(303,-291,199,123,P,K,10,14);
    for(let i=0;i<5;i++)line(331+i*35,-265,331+i*35,-194,K,11);
    dot(-461,-223,44,K);dot(-461,-223,28,t>1.3?L:R);
    tire(0,0,435,P,-.65*open+.10*t,48);dot(0,0,320,B);
    mask(()=>dot(0,0,308),()=>{
      burst(0,0,16,t*.22,M);
      ball(8,27+43*sin(t*4),183,t,.34*sin(t*6),t<1?'shock':'smile',1,true);
      for(let j=0;j<10;j++)part(0,0,j*TAU/10+1.18*open+.16*t,1,()=>{
        part(0,26+238*open,-.26*(1-open),1,()=>path('M-34 0 H407 V380 H-305 Z',K,P,4))})
    });
    arc(0,0,292,-1.99,-1.54,W,17);dot(-149,-230,14,W);
    if(t>1.5)fizz(407,-230,147,(t-1.5)*1.8,W);
  });
  part(-drive*900,0,0,1,()=>{
    words(['PICK A','TARGET.'],87,322,604,178,K,t+.32);
    tag('Mutation testing',395,709,637,P,K,-.065,95);
    spark(213,900,77,K,.37*t);spark(366,846,32,K,-t)
  });
  if(abs(t-1.5)<.084)alpha(.78*(1-abs(t-1.5)*12),()=>rect(0,0,1920,1080,W))
}
function focus(t){
  rect(0,0,1920,1080,K);alpha(.18,()=>burst(539,520,26,t*.056,B));
  const x=620+49*sin(t*1.6), y=318+450*(1-s(t,-.28,.5))+79*sin(t*2.7)*(1-s(t,1.3,2.4));
  part(x,520,-.065,1,()=>{
    rect(-502,-344,955,524,M,P,7,48);
    mono('total()',-432,-222,100,K,524,'left');
    rect(-401,-96,779,211,K,P,5,18);
    mono('nested()',-352,9,96,P,572,'left');
    rect(-504,228,955,178,B,P,6,36);mono('neighbor()',-432,314,79,P,657,'left');
    for(let i=0;i<2;i++){
      let q=pop(t,.85+.4*i);if(q)part(270,6+306*i,sin(t*4)*.1,q,()=>{
        dot(0,0,63,R,K,7);for(let a of [-1,1])line(-23,23*a,23,-23*a,K,13)})
    }
  });
  part(x+245,y,2.2*(1-s(t,0,.52)),1,()=>{
    tire(0,0,159,Y,t*1.04);dot(0,0,113,L);mono('>=',0,0,104,K,178);
    line(-212,0,-138,0,Y,9);line(138,0,212,0,Y,9)
  });
  fizz(x+245,300,166,(t-.49)*2,L);
  words(['ONE','SYMBOL.'],1167,281,649,151,P,t+.1);
  type('Skip nested and',1168,602,66,M,646,'left');type('neighbor functions.',1168,684,67,M,657,'left');
  part(1500,858,.035,pop(t,2.18),()=>tag('--mutation-targets',0,0,693,F,K,0,93));
  ball(102,665-96*abs(sin(t*PI)),53,t,-.2,'smile',1,true)
}
function proof(t){
  rect(0,0,1920,1080,Y);alpha(.36,()=>burst(1111,480,22,.036*t,P));
  tag('ts-quality mutations preview',961,208,1562,P,K,-.035,126);
  part(966,558,-.074+.014*sin(t*2),1,()=>{
    rect(-1480,-198,2960,396,K);
    const f=t*2-.25,offset=-434*(floor(f)+s(f-floor(f),.34,1)), signs=['!=','++','*','/','0','1','>=','>'];
    for(let j=-4;j<14;j++){
      const x=j*434+offset;if(abs(x)>1580)continue;
      for(let i=0;i<6;i++)for(let d of [-1,1])rect(x-191+i*69,d*165-14,41,28,P,null,0,6);
      rect(x-207,-125,414,250,[F,M,P,L][(j+4)%4],null,0,9);
      if(j%3===0)ball(x,3,101,t+.13*j,.3*sin(t*8+j),'smile',1,true);
      else mono(signs[(j+8)%8],x,0,166,K,300)
    }
    rect(-215,-229,430,458,null,R,21,30);
    for(let d of [-1,1])path(`M-33 ${d*273} H33 L0 ${d*237} Z`,R,null)
  });
  type('See the sites.',90,897,96,K,753,'left');
  type('No commands. No writes.',1812,878,81,K,1022,'right')
}
function tick(t){
  const p=s(t,1.31,1.64), fail=t>=1.5;
  rect(0,0,1920,1080,fail?R:M);alpha(.16,()=>burst(533,551,30,.05*t,P));
  part(523,533,-.06+.055*sin(3*t),1+.043*sin(t*3),()=>{
    rect(-66,-489,132,142,K);rect(-107,-502+49*p,214,78,Y,K,12,18);
    tire(0,0,414,P,t*.2,48);dot(0,0,335,fail?Y:P);
    for(let j=0;j<12;j++)part(0,0,j*PI/6,1,()=>line(0,-267,0,-309,K,13));
    const a=TAU*s(t,-.47,1.51)-PI/2;arc(0,0,226,-PI/2,a,fail?R:B,33);
    line(0,0,226*cos(a),226*sin(a),K,21);dot(0,0,35,K);
    ball(226*cos(a),226*sin(a),97,t,.45*sin(6*t),fail?'shock':'smile',.95+.05*sin(t*7));
    if(fail)fizz(0,-237,173,(t-1.5)*1.75,K)
  });
  words(['TIME','BUDGET.'],1023,249,815,174,K,t+.25);
  type(fail?'1 site never ran.':'3 sites selected.',1035,579,81,K,814,'left');
  mono('mutationSelection',1037,724,67,K,784,'left');
  if(fail)part(1430,865,-.065,pop(t,1.5),()=>tag('.complete: false',0,0,803,P,K,0,118))
}
function map(t){
  rect(0,0,1920,1080,B);
  part(1427,563,.08*sin(t*2),.87+.049*t,()=>{
    for(let j=0;j<60;j++){
      const y=j*58-1230+t*87;line(-357,y,1014,y-210,'#4167ff',10)
    }
    const d='M-275 657 V268 Q-275 100 -63 100 H85 Q286 100 286 -101 Q286 -272 99 -272 H-173';
    path(d,null,K,109);path(d,null,M,86);g.setLineDash([17,41]);g.lineDashOffset=-t*192;path(d,null,K,12);g.setLineDash([]);
    for(let [x,y,j] of [[-275,326,1],[141,96,2],[-173,-272,3]]){
      dot(x,y,84,K);dot(x,y,73,j===3?L:P);type(String(j),x,y,93,K)
    }
    const px=u=>[-275+543*s(u,-.3,1.78)-444*s(u,2.05,3.53),229-238*s(u,.1,1.64)-322*s(u,1.75,2.45)];
    fly(px,t,78,'smile',sin(t*5)*.24,true)
  });
  words(['WHAT’S','NEXT?'],91,276,854,176,P,t+.24);
  part(509,657,-.044,pop(t,.17),()=>tag('ts-quality navigate',0,0,846,L,K,0,104));
  type('A read-only action queue.',104,855,79,P,841,'left')
}
animate(8,[[0,iris],[4,focus],[8,proof],[12,tick],[16,map],[20,t=>end(8,t,F,'Recheck with a new run ID.')]], [Y,M,L,F]);
