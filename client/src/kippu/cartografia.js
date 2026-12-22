// Build: esbuild src/cartografia.js --bundle --platform=browser --outfile=dist/assets/strade-242.js --minify
// @mapbox/vector-tile 1.3.1, pbf 3.3.0, esbuild 0.25.12
// Kippu · Cartografia italiana semplificata per Leaflet
import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
const data=new Map();
let info;
const source=()=>info??=(fetch('https://tiles.openfreemap.org/planet',{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(j=>{
  if(!j.tiles?.[0]?.startsWith('https://tiles.openfreemap.org/'))throw Error();
  return j.tiles[0]
}).catch(e=>{info=null;throw e}));
function readTile(z,x,y){
 const key=[z,x,y].join('/');
 if(!data.has(key)){
   if(data.size>=10)data.delete(data.keys().next().value);
   const job=source().then(url=>fetch(url.replace('{z}',z).replace('{x}',x).replace('{y}',y),{signal:AbortSignal.timeout(8700)})).then(r=>{
     if(!r.ok)throw Error();return r.arrayBuffer()
   }).then(buf=>new VectorTile(new Pbf(new Uint8Array(buf))).layers).catch(e=>{data.delete(key);throw e});
   data.set(key,job)
 }
 return data.get(key)
}
function paint(c,layers,coords,z,scale,high){
 const {x,y}=coords,size=512*scale,q=size/4096,dx=512*(x%scale),dy=512*(y%scale);
 const ctx=c.getContext('2d',{alpha:false});
 ctx.scale(c.width/512,c.width/512);ctx.fillStyle='#f3efe7';ctx.fillRect(0,0,512,512);
 ctx.translate(-dx,-dy);ctx.lineJoin='round';ctx.lineCap='round';
 function forEach(layer,fn){
   const f=layers[layer];if(!f)return;
   for(let i=0;i<f.length;i++)fn(f.feature(i))
 }
 function plot(g,fill,stroke,width=1,raise=0){
   ctx.beginPath();
   for(const ring of g){
     if(!ring.length)continue;
     ctx.moveTo(ring[0].x*q,ring[0].y*q-raise);
     for(let j=1;j<ring.length;j++)ctx.lineTo(ring[j].x*q,ring[j].y*q-raise)
   }
   if(fill){ctx.fillStyle=fill;ctx.fill('evenodd')}
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
 }
 forEach('landcover',f=>plot(f.loadGeometry(),f.properties.class==='sand'?'#f0e2bf':'#dae5cd'));
 forEach('landuse',f=>{
   const t=f.properties.class;
   const color=/wood|forest|grass|cemetery|park|leisure|recreation|pitch|orchard/.test(t)?'#d5e4ce':/industrial|railway|retail|commercial/.test(t)?'#e6e3df':/school|hospital/.test(t)?'#efe8d8':null;
   if(color)plot(f.loadGeometry(),color)
 });
 forEach('park',f=>plot(f.loadGeometry(),'#dce8cc'));
 forEach('waterway',f=>plot(f.loadGeometry(),null,'#b3d5e3',f.properties.class==='river'?3:1.1));
 forEach('water',f=>plot(f.loadGeometry(),'#b6d9e8'));
 forEach('boundary',f=>{if(f.properties.admin_level<=6)plot(f.loadGeometry(),null,'#d0cfc5',1)});
 const roads=[],rails=[];
 forEach('transportation',f=>{
   const p=f.properties,t=p.class;
   if(f.type!==2||t==='ferry'||p.brunnel==='tunnel')return;
   if(t==='rail'){rails.push(f.loadGeometry());return}
   const rank=/motorway|trunk|primary/.test(t)?3:/secondary|tertiary/.test(t)?2:/minor|residential|unclassified/.test(t)?1:0;
   if(!rank&&z<15||rank===1&&z<13)return;
   const w=[1.2,2.1,3.8,5][rank]*Math.pow(1.48,Math.min(3,z-14));
   roads.push([f.loadGeometry(),w,rank])
 });
 for(const [g,w,r] of roads)if(r>1)plot(g,null,'#d9d3c7',w+1.6);
 for(const [g,w,r] of roads)plot(g,null,r===3?'#ffe5ac':'#ffffff',w);
 for(const g of rails)plot(g,null,'#b3b3af',1.8);
 ctx.setLineDash([3,5]);for(const g of rails)plot(g,null,'#ffffff',.9);ctx.setLineDash([]);
 if(z>=15){
   const buildings=[],meters=40075016.68*Math.cos(Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/2**z))))/(256*2**z);
   forEach('building',f=>{
     const rings=f.loadGeometry(),p=f.properties;
     const h=high?Math.max(1,Math.min(115,(+p.render_height||+p.height||8)*.72/meters)):0;
     let g;
     const pieces=[];
     for(const ring of rings){
       if(ring.length<3)continue;
       let area=0;
       for(let i=1;i<ring.length;i++)area+=ring[i-1].x*ring[i].y-ring[i].x*ring[i-1].y;
       if(area>0||!g){g=[ring];pieces.push(g)}else g.push(ring)
     }
     for(const g of pieces){
     let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
     for(const a of g[0]){left=Math.min(left,a.x*q);right=Math.max(right,a.x*q);top=Math.min(top,a.y*q);bottom=Math.max(bottom,a.y*q)}
     if(left>dx+513||right<dx-1||bottom<dy-1||top-h>dy+513)continue;
     if(!high){plot(g,'#e1ddd5');continue}
     buildings.push({g,h,bottom})
     }
   });
   if(high){
     buildings.sort((a,b)=>a.bottom-b.bottom);
     for(const {g,h} of buildings){
       for(const ring of g)for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i],u=a.x*q,v=a.y*q,k=b.x*q,l=b.y*q;
          ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(k,l);ctx.lineTo(k,l-h);ctx.lineTo(u,v-h);ctx.closePath();
          ctx.fillStyle=(v-l)*(u-k)>0?'#99abb2':'#bbc7ca';ctx.fill()
       }
       plot(g,'#fcfbf7','#a8b7b9',.64,h)
     }
   }
 }
 const written=[];
 forEach('place',f=>{
    const p=f.properties,t=p.class;if(!/^(city|town|suburb|village|neighbourhood|quarter|island)$/.test(t)||z<13&&/neighbourhood|quarter|village/.test(t))return;
    const label=[p['name:it'],p['name:en'],p['name:latin'],p['name_int'],p.name].find(a=>a&&/^[\u0020-\u024f\u1e00-\u1eff]+$/.test(a));
    if(!label||label.length>25)return;
    const a=f.loadGeometry()?.[0]?.[0];if(!a)return;
    const u=a.x*q,v=a.y*q;
    const large=t==='city'||t==='town';
    ctx.font=(large?'bold 14px':'bold 12px')+' DM, sans-serif';ctx.textAlign='center';
    const w=ctx.measureText(label).width+14;
    if(u<dx+w/2||u>dx+512-w/2||v<dy+14||v>dy+502||written.some(([x,y,r])=>Math.abs(x-u)<(w+r)/2+40&&Math.abs(v-y)<45))return;
    written.push([u,v,w]);ctx.lineWidth=3.5;ctx.strokeStyle='#fffef9dc';ctx.strokeText(label,u,v);ctx.fillStyle=large?'#647171':'#7b7f7b';ctx.fillText(label,u,v)
 })
}
// The same bundle runs as a dedicated renderer and as the Leaflet adapter.
async function draw(c,coords,high,active){
 const z=coords.z,level=Math.min(14,z-1),scale=2**(z-level-1);
 const layers=await readTile(level,Math.floor(coords.x/scale),Math.floor(coords.y/scale));
 if(!active())return false;
 paint(c,layers,coords,z,scale,high);
 return true
}
if(typeof document==='undefined'){
 const active=new Set();
 self.onmessage=async({data:{id,coords,size,high,cancel}})=>{
   if(cancel){active.delete(id);return}
   active.add(id);
   try{
     const surface=new OffscreenCanvas(size,size);
     if(!await draw(surface,coords,high,()=>active.has(id)))return;
     const image=surface.transferToImageBitmap();
     self.postMessage({id,image},[image])
   }catch{if(active.has(id))self.postMessage({id,error:true})}
   finally{active.delete(id)}
 }
}else{
 const url=document.currentScript?.src;
 let worker,serial=0,disabled=false;
 const pending=new Map();
 function stop(){
   disabled=true;worker?.terminate();worker=null;
   for(const task of pending.values())task.fallback();
   pending.clear()
 }
 function renderer(){
   if(!url||disabled||!window.Worker||!window.OffscreenCanvas||!OffscreenCanvas.prototype.transferToImageBitmap)return;
   if(!worker){
     try{
       worker=new Worker(url);
       worker.onerror=worker.onmessageerror=stop;
       worker.onmessage=({data:{id,image,error}})=>{
         const task=pending.get(id);pending.delete(id);
         if(!task){image?.close();return}
         if(error){task.fallback();return}
         try{
           if(task.c.isConnected)task.c.getContext('2d',{alpha:false}).drawImage(image,0,0);
           task.done(null,task.c)
         }catch{task.fallback()}
         finally{image.close()}
       }
     }catch{stop()}
   }
   return worker
 }
 window.kippuLayer=(minZoom,high=false)=>{
   const Layer=L.GridLayer.extend({
     createTile(coords,done){
       const c=document.createElement('canvas'),id=++serial;
       c.width=c.height=512*Math.min(2,window.devicePixelRatio||1);
       const fallback=()=>{
         const run=()=>{if(c.isConnected)draw(c,coords,high,()=>c.isConnected).then(()=>done(null,c),e=>done(e,c))};
         if(window.requestIdleCallback)requestIdleCallback(run,{timeout:160});else requestAnimationFrame(run)
       };
       const w=renderer();
       if(w){
         c.tileJob=id;pending.set(id,{c,done,fallback});
         try{w.postMessage({id,coords:{x:coords.x,y:coords.y,z:coords.z},size:c.width,high})}catch{stop()}
       }else fallback();
       return c
     }
   });
   const layer=new Layer({tileSize:512,minZoom,maxNativeZoom:17,maxZoom:18,keepBuffer:1,noWrap:true,updateWhenIdle:true,className:'kippuAtlas'});
   layer.on('tileunload',({tile})=>{
     if(pending.delete(tile.tileJob))worker?.postMessage({id:tile.tileJob,cancel:true})
   });
   return layer
 }
}
