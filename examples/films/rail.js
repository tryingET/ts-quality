// 0.6 • The wrong branch. A workspace link is a railway switch.
function wheel(x,y,t){
  part(x,y,6*t,1,()=>{
    dot(0,0,83,K);dot(0,0,68,P);dot(0,0,58,R);
    for(let i=0;i<8;i++)part(0,0,i*PI/4,1,()=>line(0,0,0,54,K,9));
    screw(0,0,0,18)
  })
}
function train(x,y,t,size,hit=false){
  part(x,y,-.021*beat(t),size,()=>{
    // Chimney steam leaves the engine before the whistle.
    for(let j=6;j>=0;j--){
      const p=((t*4+j)%7+7)%7;
      alpha(1-p/7,()=>dot(178-p*81,-371-p*45-20*sin(p*3),24+p*7,P,K,6))
    }
    rect(-323,-426,271,336,B,K,11,14);rect(-358,-460,337,57,Y,K,10,26);
    rect(-290,-386,202,175,K,null,0,16);
    ball(-190,-304+12*sin(12*t),95,t,.14*cos(6*t),hit?'ouch':'smile',1-.08*beat(t));
    rect(148,-310,74,130,R,K,10);rect(108,-351,151,64,K,K,7,12);
    rect(-68,-231,393,175,Y,K,12,48);rect(241,-229,65,167,R,K,10,15);
    for(let i=0;i<3;i++)line(168+i*18,-188,168+i*18,-145,K,9);
    rect(-337,-133,691,83,R,K,10,14);tag('TESTS',-86,-155,429,P,K,0,122);
    for(let j=-1;j<2;j++)wheel(209*j,0,t);
    const dx=35*cos(t*6),dy=35*sin(t*6);
    line(-209+dx,dy,209+dx,dy,K,44);line(-209+dx,dy,209+dx,dy,F,26);
    for(let j=-1;j<2;j++)screw(j*209+dx,dy,t*3,11)
  })
}
function coast(t,sky){
  rect(0,0,1920,1080,sky);dot(1517,287,194,P);alpha(.17,()=>burst(1517,287,18,t*.05,P));
  for(let i=-1;i<=5;i++)dot(505*i-(t*126%505),918,385,B,K,10);
  for(let i=-1;i<=9;i++)dot(i*234-(t*363%234),926,182,L,K,8);
  rect(0,927,1920,156,K);
  for(let i=-1;i<14;i++)rect(i*160-540*t%160,953,98,43,P);
  rect(0,1008,1920,78,M)
}
function depart(t){
  coast(t,M);const x=1150+145*s(t,-.6,1.18)+165*t/4+810*s(t,3.2,4.35);
  train(x,832+6*sin(12*t),t,1.12);
  words(['WHICH','COPY?'],82,271,739,190,K,t+.32);
  tag('pnpm workspace',414,609,681,P,K,-.064,106);
  for(let a of [.5,1])if(t>a)fizz(x+211,427,103,2.4*(t-a),K)
}
function station(t,correct){
  const hit=t>=2&&!correct, x=24+947*s(t,-.6,2)-142*s(t,2,2.37)*Number(hit);
  coast(0,hit?R:correct?L:F);
  const d=hit?18*sin(50*t)*Math.exp(-5*(t-2)):0;
  part(0,d,0,1,()=>{
    rect(1344,343,678,582,P,K,12,13);
    path('M1278 385 L1633 144 L1999 385 Z',correct?B:Y,K,13);
    dot(1636,298,54,K);dot(1636,298,43,P);line(1636,298,1636,269,K,8);
    line(1636,298,1636+26*cos(4*t),298+26*sin(4*t),K,8);
    rect(1488,616,308,307,K,K,11,31);mono(correct?'>':'>=',1640,752,152,correct?L:Y,252);
    tag(correct?'MUTANT':'ORIGINAL',1616,497,551,correct?L:Y,K,0,121);
    train(x,845,min(t,2),1,hit);
    if(hit){fizz(1300,750,186,(t-2)*1.8);star(1295,718,112+8*beat(t),Y,12,t*.31,.64,K);type('!',1295,711,126,K)}
    if(correct&&t>2){fizz(1300,746,173,(t-2)*1.8);spark(1294,716,67+15*beat(t),P,t)}
  });
  tag(correct?'0.6.0':'BEFORE 0.6',304,184,421,K,P,-.046,86);
  rect(79,247,1113,116,P,K,7,9);
  type(correct?'Tests reach the mutant.':hit?'False survivor!':'Tests hit the original.',633,303,95,K,1045)
}
function points(t){
  rect(0,0,1920,1080,B);halftone(-80,250,1696,510,-.19,'#193ccc');
  type('Reroute the workspace link.',957,205,121,P,1734);
  const u=s(t,1.43,1.66), top='M667 603 Q820 603 952 472 T1234 380 H1964';
  const bottom='M667 603 Q820 603 952 734 T1234 826 H1964';
  for(const [d,c] of [[top,u>.5?P:Y],[bottom,u>.5?L:P],['M-99 603 H667',P]]){
    path(d,null,K,116);path(d,null,c,87);g.setLineDash([12,36]);path(d,null,K,71);g.setLineDash([])
  }
  part(667,603,mix(-.391,.391,u),1,()=>{
    rect(-52,-44,349,88,R,K,11,43);screw(0,0,t,26);screw(249,0,t,19)
  });
  for(let i=0;i<3;i++){
    const on=t>=.5+i;
    dot(133+i*144,851,61,on?L:K,K,9);dot(115+i*144,836,14,P);
    if(on)fizz(133+i*144,851,71,(t-.5-i)*3,P)
  }
  tag('ORIGINAL',1591,380,518,P,K,0,114);tag('MUTANT',1591,826,518,u>.5?L:P,K,0,114);
  const x=38+445*s(t,-.3,1)+678*s(t,2.36,3.78);
  fly(a=>[x+(a-t)*(t>2.42?622:116),603+223*s(x+(a-t)*622,681,1201)],t,97,'smile',sin(t*5)*.24)
}
function diagnosis(t){
  rect(0,0,1920,1080,Y);tape(-68,966,2137,98,-.056,P,t);
  tag('ts-quality doctor',520,252,858,K,P,-.052,115);
  type('Changed code',96,479,119,K,831,'left');type('outside',96,606,119,K,831,'left');
  mono('sourcePatterns?',99,775,94,K,843,'left');
  part(1430,518,.07,1,()=>{
    rect(-384,-343,784,703,K);rect(-400,-361,784,703,P,K,10);
    for(let i=0;i<4;i++){
      const y=-239+i*158,seen=t>=.5+i*.75,alarm=seen&&i===3;
      rect(-345,y-49,654,118,alarm?R:seen?L:Y,K,7,12);
      mono(['src/a.ts','src/b.ts','src/c.ts','lib/x.ts'][i],-301,y+8,75,K,384,'left');
      if(seen)type(alarm?'!':'OK',217,y+8,83,K,123)
    }
    const y=-239+474*ramp(t,.5,2.75)+66*s(t,2.72,2.92);
    line(-351,y,356,y,K,7);ball(366,y,86,t,.25*sin(8*t),t<2.75?'smile':'shock');
    if(t>2.75)fizz(227,248,129,(t-2.75)*2)
  });
  if(t>2.75)tag('WARNING',1431,883,560,R,K,-.058,104)
}
animate(6,[[0,depart],[4,t=>station(t,false)],[8,points],[12,t=>station(t,true)],[16,diagnosis],
  [20,t=>end(6,t,M,'Node 22+ / Read LICENSE')]], [Y,M,L,F]);
