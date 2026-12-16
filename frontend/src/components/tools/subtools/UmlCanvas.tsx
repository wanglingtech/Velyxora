import React from 'react';
import { stamps, type Item, type Link } from '../../../services/uml';

const ink='#a5b4fc', mint='#5eead4', paper='#111c31', white='#f1f5f9';
const frames = ['sistema','estructura'];
const titles: Record<string,string> = {
  interfaz:'interface', abstracta:'abstract', estereotipo:'stereotype', metaclase:'metaclass',
  dispositivo:'device', artefacto:'artifact', componente:'component', interacción:'ref',
};
const tags: Record<string,string> = {incluye:'include',extiende:'extend',importación:'import',acceso:'access',despliegue:'deploy'};
function size(n:Item):[number,number] {
  if (frames.includes(n.kind)) return [650,330];
  switch(n.kind) {
    case 'puerto': return [22,22];
    case 'inicio': case 'fin': return [36,36];
    case 'barra': return [180,12];
    case 'actor': return [145,112];
    case 'señal': return [880,Math.max(165,75+new Set(stamps(n).map(p=>p.state)).size*24)];
    case 'decisión': return [180,92];
    case 'caso': return [210,84];
    default: return [200,Math.max(66,(n.kind==='clase'?75:54)+n.fields.length*21)];
  }
}
function box(n:Item) {
  const [w,h]=size(n);
  return {...n,w,h,cx:n.x+w/2,cy:n.y+h/2};
}
type Box=ReturnType<typeof box>;
function caption(x:number,y:number,s:string,max:number,color=white) {
  return <text x={x} y={y} fill={color} stroke="none" textAnchor="middle"
    textLength={s.length*8>max?max:undefined} lengthAdjust="spacingAndGlyphs">{s}</text>;
}
function Signal({n,end}:{n:Box;end:number}) {
  const points=stamps(n);
  const levels=[...new Set(points.map(p=>p.state))];
  const x=(t:number)=>155+t/end*690;
  const y=(s:string)=>52+levels.indexOf(s)*24;
  const path=points.map((p,i)=>i?`H${x(p.time)}V${y(p.state)}`:`M${x(p.time)} ${y(p.state)}`).join(' ');
  return <>
    <rect width={n.w} height={n.h} rx="9"/>
    {caption(78,24,n.label,140,ink)}
    {levels.map(s=><g key={s}>{caption(78,y(s)+4,s,134)}<path d={`M155 ${y(s)}h690`} opacity=".22"/></g>)}
    {points.map(p=><g key={p.time}><path d={`M${x(p.time)} 32V${n.h-30}`} strokeDasharray="4 5" opacity=".5"/>
      {caption(x(p.time),n.h-10,`${p.time} ms`,60,mint)}</g>)}
    <path d={path+`H${x(end)}`} stroke={mint} strokeWidth="3" fill="none"/>
  </>;
}
function Shape({n,end}:{n:Box;end:number}) {
  const {kind:k,w,h,label,fields}=n;
  const mid=w/2;
  const title=label||n.id;
  if (k==='señal') return <Signal n={n} end={end}/>;
  if (frames.includes(k)) return <><rect width={w} height={h} fill="#182843" fillOpacity=".4"/>{caption(mid,24,title,w-30,ink)}</>;
  if (k==='inicio'||k==='fin') return <><circle cx="18" cy="18" r="17" fill={k==='inicio'?mint:paper}/>{k==='fin'&&<circle cx="18" cy="18" r="11" fill={mint}/>}</>;
  if (k==='barra'||k==='puerto') return <><rect width={w} height={h} fill={ink}/>{caption(mid,h+18,label,100)}</>;
  if (k==='actor') return <><circle cx={mid} cy="16" r="14"/><path d={`M${mid} 30v31l-24 27m24-27l24 27M${mid-32} 43h64`} fill="none" strokeWidth="3"/>{caption(mid,107,title,140)}</>;
  if (k==='caso') return <><ellipse cx={mid} cy={h/2} rx={mid} ry={h/2}/>{caption(mid,h/2+4,title,w-22)}</>;
  if (k==='decisión') return <><path d={`M0 46L90 0L180 46L90 92Z`}/>{caption(mid,50,title,125)}</>;
  const methods=fields.findIndex(f=>f.includes('('));
  const hasMethods=k==='clase'&&methods>=0;
  const tag=Object.hasOwn(titles,k)?titles[k]:'';
  return <>
    {k==='paquete'&&<rect y="-14" width="80" height="14"/>}
    {['nodo','dispositivo'].includes(k)&&<path d={`M0 0l14 -13h${w}v${h}l-14 13V0l14 -13`}/>}
    <rect width={w} height={h} rx={['estado','acción'].includes(k)?18:2}/>
    {k==='componente'&&<path d="M168 9h20v22h-20zM163 13h10v4h-10zM163 23h10v4h-10z"/>}
    {k==='interacción'&&<path d="M0 23h36l9-9V0M0 23" fill="none"/>}
    {tag&&caption(k==='interacción'?21:mid,16,k==='interacción'?'ref':`«${tag}»`,115,ink)}
    <g fontWeight="600" textDecoration={k==='objeto'?'underline':undefined} fontStyle={k==='abstracta'?'italic':undefined}>
      {caption(mid,tag||!fields.length?36:26,title,w-20)}
    </g>
    {!!fields.length&&<path d={`M0 42h${w}`} opacity=".65"/>}
    {hasMethods&&<path d={`M0 ${methods*21+52}h${w}`} opacity=".65"/>}
    {fields.map((f,i)=><g key={`${i}:${f}`}>{caption(mid,59+i*21+(hasMethods&&i>=methods?13:0),f,w-14,'#ced9ed')}</g>)}
  </>;
}
function point(a:Box,b:Box) {
  const dx=b.cx-a.cx,dy=b.cy-a.cy;
  const m=Math.max(Math.abs(dx)*2/a.w,Math.abs(dy)*2/a.h,0.001);
  return [a.cx+dx/m,a.cy+dy/m];
}
function connector(e:Link,a:Box,b:Box,order:number,index:number,paired:boolean) {
  const k=e.kind;
  const seq=index===10;
  const self=a.id===b.id;
  const [x,y]=seq?[a.cx,160+order*74]:self?[a.x+a.w,a.cy]:point(a,b);
  const [tx,ty]=seq?[b.cx,y]:self?[x,y+23]:point(b,a);
  const bend=paired?Math.sign(tx-x||ty-y)*44:0;
  const mx=(x+tx)/2,my=(y+ty)/2;
  const vertical=Math.abs(ty-y)>Math.abs(tx-x);
  const bx=vertical?bend:0,by=vertical?0:bend;
  const d=self?`M${x} ${y}h90v24h-90`:`M${x} ${y}Q${mx+bx*2} ${my+by*2} ${tx} ${ty}`;
  const diamond=['composición','agregación'].includes(k);
  const dashed=['dependencia','implementación','respuesta','incluye','extiende','despliegue','importación','acceso'].includes(k);
  const arrow=['herencia','implementación'].includes(k)?'triangle':['llamada','extensión'].includes(k)?'solid':
    diamond||['asociación','enlace','comunicación','conector'].includes(k)?'':'open';
  const label=[index===11?`${order+1}:`:'',Object.hasOwn(tags,k)?`«${tags[k]}»`:'',e.label].filter(Boolean).join(' ');
  return <g>
    <path d={d} fill="none" stroke={mint} strokeWidth="1.8" strokeDasharray={dashed?'6 4':undefined}
      markerStart={diamond?`url(#${k==='composición'?'full':'empty'})`:undefined} markerEnd={arrow?`url(#${arrow})`:undefined}/>
    {label&&<g stroke="#091122" strokeWidth="5" paintOrder="stroke">
      <text textAnchor="middle" fill={mint} x={self?x+48:mx+bx} y={self?y-8:my+by-7}
        textLength={label.length>26?184:undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
    </g>}
  </g>;
}

export function UmlCanvas({items,links,index,canvas,selected,zoom,move,select}:{
  items:Item[];links:Link[];index:number;canvas:React.RefObject<SVGSVGElement|null>;
  selected:number;zoom:number;move:(item:Item)=>void;select:(row:number)=>void;
}) {
  const drag=React.useRef<{n:Box;x:number;y:number;target:SVGGElement}|null>(null);
  const boxes=items.map(box).sort((a,b)=>Number(frames.includes(b.kind))-Number(frames.includes(a.kind)));
  const ids=new Map(boxes.map(n=>[n.id,n]));
  const width=Math.max(680,...boxes.map(n=>n.x+n.w+125));
  const height=Math.max(460,...boxes.map(n=>n.y+n.h+65),index===10?220+links.length*74:0);
  const end=Math.max(1,...items.flatMap(n=>n.kind==='señal'?stamps(n).map(p=>p.time):[]));
  return <div style={{width:width*zoom,height:height*zoom}}>
    <svg ref={canvas} xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
      style={{width:'100%',height:'100%'}} fontFamily="system-ui,sans-serif" fontSize="13" aria-label="Lienzo UML">
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#23304a"/></pattern>
        {['open','triangle','solid','full','empty'].map((id,i)=><marker key={id} id={id} orient="auto" markerWidth="14" markerHeight="12" refX={i>2?0:11} refY="6">
          <path d={i>2?'M0 6L6 2L12 6L6 10Z':'M1 1L11 6L1 11'+(i?'Z':'')} stroke={mint} fill={i===0?'none':i===1||i===4?paper:mint}/>
        </marker>)}
      </defs>
      <rect width="100%" height="100%" fill="#091122"/><rect width="100%" height="100%" fill="url(#grid)"/>
      {boxes.map(n=><g key={n.id} transform={`translate(${n.x} ${n.y})`} stroke={ink} fill={paper}
        style={{touchAction:'none',cursor:'grab',userSelect:'none'}}
        onPointerDown={e=>{
          if (e.button!==0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current={n,x:e.clientX,y:e.clientY,target:e.currentTarget};
          select(n.row);
        }}
        onPointerMove={e=>{
          const d=drag.current;
          if (!d||d.target!==e.currentTarget) return;
          const x=n.x+(e.clientX-d.x)/zoom,y=index===10?n.y:n.y+(e.clientY-d.y)/zoom;
          d.target.setAttribute('transform',`translate(${x} ${y})`);
        }}
        onLostPointerCapture={e=>{
          const d=drag.current;
          if (!d||d.target!==e.currentTarget) return;
          drag.current=null;
          const m=d.target.transform.baseVal.getItem(0).matrix;
          const snap=(v:number)=>Math.min(5000,Math.max(0,Math.round(v/5)*5));
          const x=snap(m.e),y=snap(m.f);
          d.target.setAttribute('transform',`translate(${n.x} ${n.y})`);
          if(x!==n.x||y!==n.y) move({...n,x,y});
        }}>
        <title>{n.id}: {n.label}</title>
        {index===10&&<path d={`M${n.w/2} ${n.h}V${height-n.y-30}`} strokeDasharray="5 5" pointerEvents="none"/>}
        <Shape n={n} end={end}/>
        {selected===n.row&&<rect data-selection="" x="-5" y="-5" width={n.w+10} height={n.h+10} rx="6" fill="none" stroke={mint} strokeDasharray="5 3"/>}
      </g>)}
      {links.map((e,i)=>{
        const a=ids.get(e.from),b=ids.get(e.to);
        if(!a||!b) return null;
        const paired=index!==10&&links.some(other=>other.to===e.from&&other.from===e.to);
        return <g key={e.row} pointerEvents="none">{connector(e,a,b,i,index,paired)}</g>;
      })}
    </svg>
  </div>;
}
