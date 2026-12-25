import { sharp } from "./render.mjs";
for (const f of ["left","right"]) { const { data:d, info:i } = await sharp(f+".png").ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const A=(x,y)=>d[(y*i.width+x)*4+3];
  let mx=[9999,-1], nav=0, sq=0; for (let y=0;y<i.height;y++) for (let x=0;x<i.width;x++) { const a=A(x,y); if(a>140){ mx=[Math.min(mx[0],x),Math.max(mx[1],x)]; const X=x/2,Y=y/2; if(f=="right"&&X>=1130&&X<=1400&&Y<=58||f=="left"&&X>=30&&X<=200&&Y<=60) nav++; if(f=="right"&&X>=1296&&X<=1432&&Y>=185&&Y<=325&&!(Y>=299&&Y<=321)) sq++; } }
  console.log(f,i.width,i.height,"solid x",mx.map(v=>v/2),"nav/logo px",nav,"squirrel zone px",sq);
  if(f=="right"){ const o=[]; for(let X=1300;X<1440;X+=10){ let t=0,b=0; for(let y=580;y<680;y++) if(A(X*2,y)>140){ if(!t)t=y; b=y; } o.push([X,t/2,b/2]); } console.log(o.map(v=>v.join(":")).join(" ")); } }
