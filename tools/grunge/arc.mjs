/* Cyberpunk, Networking (finder.html): NET and WORKING set round the chip, each letter turned to the curve (Anybody, heaviest:
   WORKING narrow, NET at its widest, so the two are nearer one length; the sheet's yellow with a black edge; one file for night and day). Drawn by headless Chrome, which fetches the typeface
   as the site does.  usage: node tools/grunge/arc.mjs <folder>   → arc.png (1280 x 700 at 1.5x: the chip's middle is at 640,340)
   and arc-s.png (390 x 560 at 3x: 195,270)     then tools/grunge/props2.py arc */
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const OUT = process.argv[2], CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SETS = { 'arc':{ W:1280, H:700, S:1.5, CX:640, CY:340, RX:640, RY:262, HH:140, K:.80, GAP:17, EDGE:11 }, 'arc-s':{ W:390, H:560, S:3, CX:195, CY:270, RX:300, RY:190, HH:68, K:.70, GAP:6, EDGE:6 } };
for (const [name, o] of Object.entries(SETS)){
  const html = `<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,400..900&display=block"><body style="margin:0;background:transparent"><svg width="${o.W}" height="${o.H}" style="display:block"></svg><script>(async()=>{
  await document.fonts.load('condensed 900 200px Anybody','NETWORKIG');await document.fonts.load('extra-expanded 900 200px Anybody','NET');const o=${JSON.stringify(o)},s=document.querySelector('svg'),NS='http://www.w3.org/2000/svg';
  const meas=(ch,st)=>{const c=document.createElement('canvas');c.width=c.height=700;const g=c.getContext('2d',{willReadFrequently:true});g.font='900 300px Anybody';g.fontStretch=st>100?'extra-expanded':'condensed';g.fillText(ch,150,450);const d=g.getImageData(0,0,700,700).data;let a=700,b=0,t=700,u=0;for(let y=0;y<700;y++)for(let x=0;x<700;x++)if(d[(y*700+x)*4+3]>90){a=Math.min(a,x);b=Math.max(b,x);t=Math.min(t,y);u=Math.max(u,y)}return{a,b,t,u}};
  const h=meas('H',75),k=o.HH/(h.u-h.t);
  const put=(w,dir,st)=>{const m=[...w].map(c=>meas(c,st)),ws=m.map(q=>(q.b-q.a)*k*o.K),tot=ws.reduce((x,y)=>x+y,0)+o.GAP*(w.length-1);
   const pt=s0=>{let t=0,l=0;const st=s0>0?.001:-.001;while(Math.abs(l)<Math.abs(s0)){l+=Math.hypot(o.RX*Math.cos(t),o.RY*Math.sin(t))*st;t+=st}return t};let at=-tot/2;       // along the ellipse by length, from its middle
   [...w].forEach((ch,i)=>{const t=pt(at+ws[i]/2);at+=ws[i]+o.GAP;const x=o.CX+o.RX*Math.sin(t),y=o.CY+dir*o.RY*Math.cos(t),r=Math.atan2(dir*-o.RY*Math.sin(t),o.RX*Math.cos(t))*180/Math.PI,q=m[i],e=document.createElementNS(NS,'text');e.textContent=ch;
    e.setAttribute('style','font-family:Anybody;font-weight:900;font-stretch:'+st+'%;font-size:300px;stroke-linejoin:round;paint-order:stroke');e.setAttribute('fill','#e6e3c4');e.setAttribute('stroke','#0d0c0b');e.setAttribute('stroke-width',o.EDGE);e.setAttribute('vector-effect','non-scaling-stroke');
    e.setAttribute('transform','translate('+x+' '+y+') rotate('+r+') scale('+k*o.K+' '+k+') translate('+(-(q.a+q.b)/2+150)+' '+(-(h.t+h.u)/2+450)+')');s.append(e)})};
  put('NET',-1,150);put('WORKING',1,75)})()</script>`;
  const f = path.join(OUT, name + '.html'); fs.writeFileSync(f, html);
  spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'arc-')), '--hide-scrollbars', '--default-background-color=00000000', '--force-device-scale-factor=' + o.S, '--window-size=' + Math.max(o.W, 500) + ',' + o.H, '--virtual-time-budget=12000', '--screenshot=' + path.resolve(OUT, name + '.png'), 'file:///' + path.resolve(f).replace(/\\/g, '/')], { stdio:'ignore' });
  console.log(name, fs.statSync(path.join(OUT, name + '.png')).size);
}
