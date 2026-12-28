// Esegui da client, con le dipendenze installate nelle due versioni.
// node --import ../server/node_modules/tsx/dist/loader.mjs strumenti/confronto-revisione.mts <client originale> <client aggiornato>
// Scrive in test-results/confronto-revisione. Nessun servizio esterno.
import { chromium } from "@playwright/test";
import { build, preview } from "vite";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { serverFinto, viaggioPieno, cartinaFinta, riempi } from "../e2e/finto.ts";

const roots=process.argv.slice(2).map(p=>resolve(p));
if(roots.length!==2)throw Error("Indica le due cartelle client");
const dir=resolve("test-results/confronto-revisione");
const servers=[];
const browser=await chromium.launch({
  ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:"chrome"}),
  args:["--enable-unsafe-swiftshader","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"]
});
const dati=[];
try {
  for(const [i,root] of roots.entries()){
    const config={root,configFile:resolve(root,"e2e/finale.config.ts"),logLevel:"error" as const,build:{outDir:resolve(dir,"app-"+i),emptyOutDir:true}};
    await build(config);
    servers.push(await preview({...config,preview:{port:5257+i,strictPort:true}}));
  }
  for(const i of Array.from({length:8},()=>[0,1,1,0]).flat()){
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,locale:"it-IT",timezoneId:"Europe/Rome",reducedMotion:"reduce",serviceWorkers:"block"});
    const f=await serverFinto(p);await cartinaFinta(p);
    riempi(f.viaggio);
    const {members,spese}=f.viaggio;
    const esempio=spese.spese[0] as Record<string,unknown>;
    spese.spese=Array.from({length:100},(_,j)=>({...esempio,id:3000+j,pagata:j%3!==0})) as never;
    f.viaggio={...viaggioPieno(90,250,1000),members,spese} as never;
    await p.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
    await p.addInitScript("globalThis.__name??=f=>f");
    await p.addInitScript(()=>{
      const mo=new MutationObserver(()=>{
        if(document.querySelector(".stage .tabs")){
          Object.assign(window,{primaPagina:new Event("tempo").timeStamp});mo.disconnect();
        }
      });
      mo.observe(document,{subtree:true,childList:true});
    });
    await p.goto("http://localhost:"+(5257+i)+"/trips/7/panoramica");
    await p.waitForSelector(".tabs");
    await p.waitForTimeout(600);
    const metriche=await p.evaluate(async()=>{
      const tempi:Record<string,number[]>={};
      const ora=()=>new Event("tempo").timeStamp;
      const click=(azione:string,nome:string)=>{
        const sel=(azione.startsWith("go:")?".tabs ":"")+'[data-do="'+azione+'"]';
        const el=document.querySelector<HTMLButtonElement>(sel);
        if(!el||el.disabled)throw Error(sel);
        const t=ora();el.click();void document.body.offsetHeight;
        (tempi[nome]??=[]).push(ora()-t);
      };
      for(let j=0;j<5;j++){
        click("go:book","biglietti"); click("bookfilter:hotel","hotel"); click("bookfilter:all","tutti");
        click("go:plan","programma");click("tomorrow","giorno");click("yesterday","giorno");click("go:home","home");
      }
      return tempi;
    });
    const avvio=await p.evaluate(()=>(window as unknown as {primaPagina:number}).primaPagina);
    const mappa=await p.evaluate(async()=>{
      const t=new Event("tempo").timeStamp;
      document.querySelector<HTMLElement>('.tabs [data-do="go:map"]')!.click();
      while(!document.querySelector(".mp-testa h2")){
        if(new Event("tempo").timeStamp-t>12000)throw Error("Mappa non pronta");
        await new Promise(ok=>setTimeout(ok,4));
      }
      void document.body.offsetHeight;
      return new Event("tempo").timeStamp-t;
    });
    await p.waitForSelector("canvas.maplibregl-canvas");
    await p.waitForTimeout(350);
    const tempiSpese=await p.evaluate(()=>{
      const run=(s:string)=>document.querySelector<HTMLElement>(s)!.click();
      run('.tabs [data-do="more"]');run('dialog [data-do="go:money"]');
      const tempi=[];
      for(let n=0;n<10;n++){
        const t=new Event("tempo").timeStamp;
        run('[data-do="expfilter:'+(n%2?"all":"paid")+'"]');void document.body.offsetHeight;
        tempi.push(new Event("tempo").timeStamp-t);
      }
      return tempi;
    });
    dati.push({versione:i?"dopo":"prima",avvio:[avvio],mappa:[mappa],...metriche,spese:tempiSpese});
    writeFileSync(resolve(dir,"misure.json"),JSON.stringify(dati,null,2));
    console.log(dati.length, i,avvio,mappa);
    await p.close();
  }
} finally {
  await browser.close();for(const s of servers)await s.close();
}
