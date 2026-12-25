import {sharp} from './render.mjs';
const c=[];for(let i=1;i<6;i++)c.push({input:`leaf-${i}.png`,left:(i-1)*300,top:0});
for(let i=1;i<6;i++)c[i-1].input=await sharp(`leaf-${i}.png`).resize(300).toBuffer();
const a=await sharp('left.png').extract({left:150,top:250,width:750,height:600}).toBuffer(),b=await sharp('right.png').extract({left:2130,top:1000,width:750,height:600}).toBuffer();
await sharp({create:{width:1500,height:900,channels:3,background:'#141a2c'}}).composite([...c,{input:a,left:0,top:300},{input:b,left:750,top:300}]).png().toFile('dark.png');
// limb top + keep-out + bounds
const {data:d,info}=await sharp('_front.png').raw().toBuffer({resolveWithObject:true});const o=[];
for(let x=1226;x<=1438;x+=16){let t=-1,e=-1;for(let y=400;y<760;y++)if(d[(y*2880+x*2)*4+3]>128){if(t<0)t=y;e=y}o.push([x,t/2,(e-t+1)/2].join(':'))}console.log(o.join(' '));
for(const n of ['left','right']){const r=(await sharp(`_${n}.png`).raw().toBuffer());let a=9999,b=-1,nav=0,cat=0,logo=0;for(let y=0;y<1638;y++)for(let x=0;x<2880;x++)if(r[(y*2880+x)*4+3]>60){a=Math.min(a,x);b=Math.max(b,x);const X=x/2,Y=y/2;if(X>1130&&X<1400&&Y<58)nav++;if(X>30&&X<200&&Y<60)logo++;if(X>1215&&X<1425&&Y>225&&Y<286)cat++;}console.log(n,a/2,b/2,{nav,logo,cat});}
