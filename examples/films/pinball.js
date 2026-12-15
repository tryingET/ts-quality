// Seven lines on the new side of one hunk. Only the center line was edited.
const rows=['function fits(n: number) {','  const min = 5;','  // limit','  return n >= min;','}','', 'export { fits };'];
function bumper(x,y,r,c,t,label){
  dot(x+10,y+16,r,K);tire(x,y,r,c,-t,18);dot(x,y,r*.68,c);
  arc(x,y,r*.57,3.8,4.4,P,8);type(label,x,y,r*.73,K,r*1.12)
}
function deck(t){
  const split=s(t,4,5.2),close=s(t,7.36,8.12),zoom=1+.1*sin(t*.71)+close*.78;
  rect(0,0,1920,1080,M);
  part(1410-close*380,535,-.093+.044*sin(t*1.5),zoom,()=>{
    rect(-562,-1350,1200,2700,K);rect(-540,-1350,1156,2700,B);
    for(let i=0;i<15;i++){
      const yy=-950+i*147+t*95%147;
      for(const side of [-1,1])dot(35+side*530,yy,14,K)
    }
    alpha(.35,()=>burst(-20,0,30,t*.03,K));
    for(let i=0;i<7;i++){
      const j=i-3,delay=abs(j)*.09;
      const shifted=s(t,3.86+delay,4.75+delay);
      if(j && shifted===1)continue;
      const x=-405+(j?(j%2?1:-1)*1760*shifted:0);
      const y=j*116+Math.sign(j)*shifted*460;
      part(x+400,y,shifted*j*.17,1,()=>{
        const hilite=!j&&t>=2.45;
        rect(-381,-32,822,92,K,K,7,10);rect(-395,-46,822,92,hilite?L:P,K,7,10);
        dot(-344,0,34,K);mono(hilite?'+':String(41+i),-344,0,35,hilite?L:P);
        mono(rows[i],-282,0,44,K,663,'left');screw(389,0,t+i,11)
      })
    }
    if(t>4.65){
      const a=pop(t,4.65);part(0,-195,-.06,a,()=>tag('ADDED / MODIFIED',0,0,594,L));
      part(0,175,.045,a,()=>{type('Context stays out.',0,0,80,P,850)})
    }
    for(const side of [-1,1]){
      bumper(35+side*424,side*517,102,Y,t*side,side===1?'}':'{');
      bumper(35+side*424,-side*517,91,R,t*side,'★')
    }
    const pos=u=>{
      if(u<2.5)return [-186+215*sin(PI*2*u),-528+160*u-80*abs(sin(PI*2*u))];
      let b=u-2.5;return [-186-320*s(u,2.5,3.5)-220*s(u,3.5,4.5),-128-270*abs(sin(b*PI))+550*s(u,2.55,4.12)]
    };
    if(t<4)fly(pos,t,91,'smile',.29*sin(7*t));
    fizz(-189,-40,215,(t-2.48)*1.6,L)
  });
  part(94-close*1050,320,-.075,1,()=>{
    halftone(-200,386,880,535,.08,'#16b6b0',22,7);
    const scroll=s(t,3.83,4.36);
    mask(()=>rect(-25,-190,790,590),()=>{
      for(const i of [0,1])part(0,650*(i-scroll),0,1,()=>{
        words(i?['ONE','EDIT.']:['SEVEN','LINES.'],0,0,642,212,K,t+.32,0)
      })
    });
    tag(split<.5?'IN THE DIFF':'IN SCOPE',257,429,499,split<.5?F:L,K,.035,100);
    spark(625,402,76+12*beat(t),K,.7*t)
  });
  if(t>4){const x=702+265*s(t,5.2,7.88);
    ball(x,949-abs(sin(t*PI))*62,92,t,.23*sin(t*5),'smile',1,true)}
}
function comparator(t){
  rect(0,0,1920,1080,Y);alpha(.2,()=>burst(954,536,28,-.022*t,P));
  const sw=s(t,.68,1.31), z=s(t,3.27,4.05);
  type('Would your tests notice?',958,192,112,K,1720);
  part(962,489-.5*80*z,.03*sin(1+t*2),1+.028*t,()=>{
    rect(-712,-145,1470,340,K,K,10,160);rect(-730,-168,1470,340,P,K,10,160);
    mono('return n',-204,1,111,K,389,'right');mono('min;',241,1,128,K,430,'left');
    for(const x of [-659,666])screw(x,0,t,24);
    rect(-180,-205,374,418,K,K,10,42);
    mask(()=>rect(-156,-177,324,361,null,null,0,25),()=>{
      for(let j=0;j<2;j++)part(7,365*(j-sw),0,1,()=>{
        rect(-162,-181,324,362,j?R:M);mono(j?'>':'>=',1,-5,210,K,288)})
    });
    fizz(0,0,384,(t-1.25)*1.5,K,16)
  });
  tag(t<1?'ORIGINAL':'MUTANT',949,807,410,t<1?M:R,K,-.04,91);
  if(t>1.3)part(960,935,0,pop(t,1.3),()=>type('At n = 5, true flips to false.',0,0,78,K,1500));
  fly(u=>[217-28*sin(u*PI)+1710*s(u,2.8,3.99),804-59*abs(sin(u*PI))-480*sin(PI*s(u,2.78,4))],t,98,'shock',t*.34,true)
}
function hits(t){
  const n=Number(t>=5)+Number(t>=6);
  rect(0,0,1920,1080,B);alpha(.22,()=>burst(960,546,22,.036*t,K));
  for(const side of [-1,1]){
    part(960+side*905,533,side*.084,1,()=>{
      rect(-49,-850,98,1700,P,K);
      for(let i=-6;i<6;i++)dot(0,i*127+(t*130%127),24,K)
    })
  }
  const q=s(t,3.56,4.23);
  mask(()=>rect(0,124,1920,162),()=>{
    type('3 functions. 2 mutations.',960,197-q*198,124,P,1655);
    type(`${n} of 3 groups sampled`,960,395-q*198,127,L,1640)
  });
  part(960,590,0,1+.023*sin(t*1.8),()=>{
    // The tracks carry three eligible groups in a whole-file run, not three sites of the same symbol.
    for(const side of [-1,1]){
      const d=`M0 -216 Q${side*257} -216 ${side*510} -163 Q${side*880} -95 ${side*770} 140 Q${side*710} 290 ${side*520} 290 H0`;
      path(d,null,K,83);path(d,null,M,62);g.setLineDash([12,36]);g.lineDashOffset=-t*154*side;path(d,null,K,11);g.setLineDash([])
    }
    for(let j=0;j<3;j++){
      const x=(j-1)*522, y=j===1?-32:40,hit=t-5-j;
      const lit=j<n;
      part(x,y,0,1+(lit?.16*Math.exp(-hit*6):0),()=>{
        if(lit)star(0,0,249,L,16,t*.28,.69);
        if(j===2&&t>=6.5)star(0,0,240,R,16,-t*.33,.78);
        bumper(0,0,184,lit?L:j===2&&t>6.5?R:P,(j%2?-1:1)*t*.69,['a()','b()','c()'][j]);
        tag(lit?'PICKED':j===2&&t>6.5?'MISSED':'READY',0,155,309,lit?L:j===2&&t>6.5?R:P,K,-.04,64);
        if(lit)fizz(0,0,227,hit*1.42,L)
      })
    }
    const pos=u=>{
      if(u<3.65)return [-815+1630*s(u,-.2,3.65),-155-46*abs(sin(PI*(u+.55)))+32*cos(u*1.6)];
      if(u<5)return [815-1337*s(u,3.65,5),-116-106*abs(sin((u-3.65)*2.327))];
      if(u<6)return [-522+522*(u-5),-116-62*(u-5)-75*abs(sin(PI*(u-5)))];
      return [728*s(u,6,7.5),-178-65*abs(sin(PI*(u-6)))+462*s(u,6.9,7.88)]
    };
    fly(pos,t,67,t>6.7?'shock':'smile',.5*sin(t*5))
  });
  tag(t<4?'maxSites: 2     /     Take turns.':t<6.45?'mutationSelection.strata':'Want all three? Raise the cap.',960,949,1192,t<4?Y:M,K,-.015,93)
}
function warning(t){
  rect(0,0,1920,1080,F);tape(-120,1020,2300,56,-.1,Y,t*1.4);
  type('Does the diff still match?',955,198,120,K,1660);
  for(const j of [0,1]){
    const x=502+919*j;part(x,535,(j?1:-1)*(.039+.013*cos(t*3)),1,()=>{
      rect(-377,-173,785,382,K,K,8,33);rect(-393,-191,785,382,j?M:P,K,9,33);
      for(let i=0;i<4;i++)screw((i%2?1:-1)*351,(i>1?1:-1)*147,t+j);
      tag(j?'SOURCE':'DIFF',0,-182,342,Y,K,0,81);
      mask(()=>rect(-336,-96,672,239,K,null,0,16),()=>{
        const off=j?1-s(t,.25,1.7):0;
        for(let i=0;i<7;i++)mono(`min = ${j?i+6:5}`,0,20+i*239-1434*off,130,i===0&&j?Y:P,591)
      });
    })
  }
  const v=pop(t,1.91,.37);
  if(v>0){star(959,545,191*v,R,14,t*.52,.7,K);type('!',962,532,195*v,K,150);fizz(960,530,205,(t-2)*2)}
  tag(t<1.8?'Comparing an added line…':'diff-source-mismatch',944,842,1086,t<1.8?P:Y,K,-.03,105);
  ball(1648,806-44*abs(sin(t*PI)),95,t,-.2,t<1.95?'smile':'shock',1,true)
}
function shred(t){
  rect(0,0,1920,1080,M);halftone(-200,826,1220,470,-.1,'#0ebea7');
  part(1366,542,.078+.016*sin(t*4),1,()=>{
    for(let i=0;i<12;i++){
      const yy=(400*t+45*i)%700;
      part(i*54-310+sin(i+yy*.013)*26,yy,.1*cos(i*4+yy*.008),1,()=>{
        rect(-21,-98,47,322,P,K,5);rect(-11,-60,24,76,R);rect(-11,67,24,90,K)
      })
    }
    part(0,-377+205*s(t,.2,3.9),0,1,()=>{
      rect(-344,-428,688,847,P,K);
      for(let j=0;j<6;j++){
        const y=-344+j*116;rect(-303,y,603,89,R);mono(['- log(n);','- trace(n);','- log(min);'][j%3],-273,y+43,57,K,538,'left')
      }
    });
    rect(-416,-66,848,301,K,K,12,50);rect(-431,-91,848,301,B,K,11,50);
    rect(-360,-15,714,158,K,null,0,73);
    for(let i=0;i<6;i++)bumper(-285+114*i,60,54,F,t*4+i,'');
    for(const i of [-1,1])screw(377*i,-37,t);
    ball(295,-203+sin(t*12)*9,102,t,.26,'ouch',.9+.08*cos(t*12),true)
  });
  words(['ONLY','DELETIONS?'],89,269,815,156,K,t+.18,-.045,1.07);
  mono('No mutation results.',90,561,54,K,794,'left');
  const u=pop(t,.75);if(u>0)part(473,746,-.06,u,()=>{
    tag('not-applicable',0,0,757,L,K,0,108);type('No mutation score.',-372,145,72,K,756,'left')})
}
function launch(t){
  rect(0,0,1920,1080,Y);alpha(.28,()=>burst(1501,547,23,.06*t,P));
  const z=1+s(t,3.35,4)*2.2;
  part(1410,520,0,z,()=>{
    tire(0,0,418,B,t*.67,28);dot(0,0,293,M);
    for(let j=0;j<3;j++)part(0,0,-t*.5+j*TAU/3,1,()=>bumper(0,200,94,P,t,'+'));
    const k=3.7*t;fly(u=>[250*cos(3*u),175*sin(6*u)],t,97,'smile',.2*sin(k),true);
    for(let j=0;j<4;j++)spark(424*cos(j*PI/2+.5),424*sin(j*PI/2+.5),58+beat(t)*20,K,-t)
  });
  words(['REFRESH','THE DIFF.'],86,284,855,184,K,t+.22,-.064);
  const u=pop(t,.44);if(u>0)part(494,657,-.055,u,()=>tag('npx ts-quality check',0,0,803,P,K,0,103));
  if(t>1)part(101,830,-.054,pop(t,1),()=>type('Start a fresh trend.',0,0,82,K,802,'left'))
}
animate(9,[[0,deck],[8,comparator],[12,hits],[20,warning],[24,shred],[28,launch],
  [32,t=>end(9,t,M,'npm i -D ts-quality@0.9.0')]],[L,R,F,Y]);
