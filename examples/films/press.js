// 0.7 • Ink remembers. A ticket travels through three different machines.
function roll(x,y,r,t,c){
  part(x,y,t,1,()=>{
    tire(0,0,r,K,0);dot(0,0,r*.91,c);dot(0,0,r*.7,K);
    for(let i=0;i<6;i++)part(0,0,i*PI/3,1,()=>{
      rect(-.075*r,r*.18,r*.15,r*.56,c);dot(0,r*.8,r*.042,K)
    });
    dot(0,0,r*.32,c);screw(0,0,1.3,r*.2)
  })
}
function receipt(x,y,t){
  part(x,y,.06+.017*sin(t*4),1,()=>{
    rect(-367,-300,761,660,K);rect(-387,-321,761,660,P,K,10);
    for(let i=0;i<10;i++)for(let d of [-1,1])dot(i*76-348,d*298+7,11,K);
    mono('TEST WITNESS',0,-199,75,K,642);
    g.setLineDash([25,13]);line(-333,-125,318,-125,K,6);g.setLineDash([]);
    for(let i=0;i<34;i++)rect(-320+i*19,203,5+(i*19%11),48,K);
    if(t>=2.5)part(0,32,-.17,1+.2*beat(t),()=>{
      rect(-283,-99,566,198,L,K,13,9);type('PASS',0,0,178,K,510)
    })
  })
}
function press(t){
  const h=s(t,2.14,2.5)-s(t,2.55,3.04),x=1363;
  rect(0,0,1920,1080,M);halftone(-80,886,1256,437,-.18,'#0ebea7');
  part(x,0,0,1,()=>{
    rect(-440,-50,880,1305,K);rect(-413,-40,826,1224,B);
    for(let i=-1;i<10;i++)line(-406,131*i+130*t%131,403,131*i+130*t%131,K,8);
    for(let d of [-1,1])for(let j of [0,1])roll(436*d,282+j*566,104,-d*t*2,Y);
    receipt(0,589-1000*(1-s(t,-.6,1)),t);
    if(t>2.5)fizz(0,597,421,(t-2.5)*2,P,17);
    part(0,56+604*h,-.04,1,()=>{
      rect(-110,-1047,220,932,R,K,12);rect(-377,-179,754,201,Y,K,11,45);
      rect(-341,19,682,61,K,K,7,10);for(let d of [-1,1])screw(304*d,-80,t*3,26);
      ball(0,-120,129,t,.1,h>.8?'ouch':'smile',1-h*.21,true)
    });
  });
  words(['A TEST','PASSED.'],84,292,771,177,K,t+.2);
  tag('Can you reuse it?',454,675,729,F,K,-.065,101);
  if(t>1)for(let i=0;i<3;i++)spark(218+193*i,869-i*18,53+14*beat(t+i*.124),K,t*(i-1))
}
function stale(t){
  const u=s(t,1.81,2.23),old=t>=2;
  rect(0,0,1920,1080,old?R:Y);alpha(.16,()=>burst(547,526,24,-.042*t,P));
  part(512,533,-.166+.056*sin(t*2),1,()=>{
    receipt(0,0,t+4);
    if(old)part(0,29,.26,pop(t,2,.3),()=>{
      rect(-422,-132,844,264,K,K,9,13);rect(-404,-115,808,230,R);
      type('STALE',0,-7,201,K,766);fizz(0,0,339,(t-2)*1.8,K)
    })
  });
  words(['EDIT THE','SOURCE.'],1031,260,824,166,K,t+.24);
  part(1425,619,-.04,1,()=>{
    rect(-404,-92,808,184,K,K,8,17);mono('min =',-40,-2,110,P,315,'right');
    mask(()=>rect(10,-79,270,156,P),()=>{
      for(let j=0;j<2;j++)mono(String(5+j),143,(j-s(t,.59,1.11))*158,124,K)
    });
    line(319,-50,319,50,sin(t*22)>0?R:K,11)
  });
  type(old?'Old pass won’t count.':'Same test. New input.',1433,858,76,K,836);
  ball(526+265*cos(t*3),896-61*abs(sin(t*PI)),91,t,.36*cos(t*4),u>.5?'shock':'smile',1,true)
}
function refresh(t){
  rect(0,0,1920,1080,B);alpha(.21,()=>burst(951,512,24,t*.03,K));
  tag('ts-quality witness refresh',954,219,1465,P,K,-.026,120);
  const xs=[335,960,1585];
  for(const x of xs){
    rect(x-209,422,411,377,K,K,10,55);rect(x-220,408,411,377,M,K,10,55);
    rect(x-199,451,369,285,K,null,0,35)
  }
  for(let i=0;i<3;i++){
    const x=xs[i],k=s(t,-.7,.5+i*.67), stop=t>=.5+i*.67;
    mask(()=>rect(x-184,460,340,267,null,null,0,25),()=>{
      for(let j=0;j<5;j++){
        const y=594+(j-4*k)*275;
        part(x-14,y,0,1,()=>{
          rect(-177,-141,353,277,j===4?L:P);
          if(j===4)type(['CODE','TESTS','CLI'][i],0,-3,93,K,290);
          else roll(0,0,105,t*8+j,F)
        })
      }
    });
    if(stop)fizz(x,574,239,(t-.5-i*.67)*2,Y);
    if(i<2)roll(x+299,603,119,(i?-1:1)*t*2.6,Y)
  }
  type('Rerun configured witnesses.',965,930,98,P,1614);
  ball(229+1426*s(t,.05,2.69),386-21*abs(sin(t*PI)),61,t,sin(t*8)*.21,'smile',1,true)
}
function reserve(t){
  const shut=s(t,1.15,1.52), locked=t>=1.5;
  rect(0,0,1920,1080,F);tape(-193,986,2311,96,-.065,Y,t*.8);
  part(1401,548,.10+.03*sin(t*4),1,()=>{
    part(0,-5-203*(1-shut),0,1,()=>{
      const d='M-221 65 V-166 A221 221 0 0 1 221 -166 V65';
      path(d,null,K,135);path(d,null,P,105)
    });
    rect(-413,-75,854,403,K,K,8,51);rect(-431,-96,854,403,Y,K,11,51);
    for(let x of [-354,346])for(let y of [-19,231])screw(x,y,t*1.6,22);
    tag('run-41',0,109,527,K,P,0,154);
    if(locked)fizz(0,-80,347,(t-1.5)*2);
    ball(0,-196,106,t,.12*sin(t*3),locked?'shock':'smile',1-.17*beat(t),false)
  });
  words(['RUN ID','TAKEN.'],98,299,821,186,K,t+.18);
  type('Even if the check',93,649,78,K,811,'left');type('was interrupted.',93,743,78,K,811,'left')
}
function ticket(t){
  rect(0,0,1920,1080,L);halftone(-166,755,1112,632,-.08,'#abd737');
  words(['FRESH','CHECK.'],95,311,734,182,K,t+.22);
  part(1359,375,.081+.022*sin(t*4),1,()=>{
    rect(-448,-151,889,514,K,K,7,46);rect(-464,-174,889,514,R,K,11,46);
    for(let x of [-347,308])roll(x,-72,78,t*3,Y);
    rect(-398,93,760,129,K,null,0,33);
    const feed=s(t,.06,1)+.11*s(t,2.22,2.5);
    mask(()=>rect(-351,143,688,630),()=>{
      const y=127+354*feed;
      rect(-351,y-549,681,549,P,K,10);mono('run-42',-12,y-144,116,K,543);
      for(let j=0;j<11;j++)dot(-304+59*j,y-45,11,K)
    });
    ball(0,-101+49*beat(t),148,t,.14*sin(t*5),'smile',.96+.06*sin(t*7),true)
  });
  tag('New ID.',363,697,494,Y,K,-.06,119);
  part(936,917+(1-pop(t,.9))*302,-.025,1,()=>tag('ts-quality check --run-id run-42',0,0,1587,K,P,0,122))
}
animate(7,[[0,press],[4,stale],[8,refresh],[12,reserve],[16,ticket],[20,t=>end(7,t,Y,'One run. One ID.')]], [Y,L,M,F]);
