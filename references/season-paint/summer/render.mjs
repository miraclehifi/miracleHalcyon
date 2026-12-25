import {createRequire} from "node:module";
const r=createRequire("D:/Coding/project/miracleHalcyon/package.json");
export const sharp=r("sharp"); const {chromium}=r("@playwright/test");
import {FILTERS} from "./lib.mjs";
export const svgDoc=(w,h,vb,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}"><defs>${FILTERS}</defs>${body}</svg>`;
export async function renderAll(jobs){
  const b=await chromium.launch(); const out=[];
  try{ const pg=await b.newPage();
    for(const j of jobs){ await pg.setViewportSize({width:j.w,height:j.h});
      await pg.setContent(`<html><body style="margin:0;background:transparent">${j.svg}</body></html>`);
      let u=await pg.screenshot({omitBackground:true,type:"png"}); if(j.ss) u=await sharp(u).resize(j.w/j.ss|0,j.h/j.ss|0,{kernel:"lanczos3"}).png().toBuffer(); out.push(u); } }
  finally{ await b.close(); }
  return out;
}
