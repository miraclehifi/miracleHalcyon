// 从正在运行的首页取简介、顶栏、季节入口，去掉画面，存成透明图。需要 http://localhost:4321/ 在运行
import {createRequire} from "node:module"; const r=createRequire("D:/Coding/project/miracleHalcyon/package.json"); const {chromium}=r("@playwright/test");
const O=process.argv[2]; // 工作目录，输出 ui-13…16.png
const b=await chromium.launch();
await Promise.all([["13","light","clear"],["14","dark","clear"],["15","light","overcast"],["16","dark","overcast"]].map(async([id,t,w])=>{const p=await b.newPage({viewport:{width:1440,height:819},deviceScaleFactor:2,colorScheme:t}); await p.addInitScript(([w,t])=>{try{sessionStorage.setItem("season","winter");sessionStorage.setItem("weather",w);localStorage.setItem("theme",t)}catch{}},[w,t]); await p.goto("http://localhost:4321/"); await p.waitForTimeout(2500);
await p.addStyleTag({content:`html,body,header{background:transparent!important;backdrop-filter:none!important}header::before,header::after{display:none!important}astro-dev-toolbar,body>div.pointer-events-none,[data-painted-room]{display:none!important}header{border-color:${t==="light"?"rgb(255 255 255 / .35)":"rgb(255 255 255 / .1)"}!important}header svg[preserveAspectRatio]{display:none!important}`});
await p.waitForTimeout(400);
const box=await p.evaluate(()=>[...document.querySelectorAll("header a,header button,main h1,main p,main a,[data-season-switch],button")].map(e=>{const q=e.getBoundingClientRect();return [e.tagName,(e.innerText||e.ariaLabel||"").slice(0,10),q.x|0,q.y|0,q.width|0,q.height|0,getComputedStyle(e).color].join(" ")}).join("\n")); if(id<"15")console.log(id,box);
await p.screenshot({path:`${O}/ui-${id}.png`,omitBackground:true});}));
await b.close();
