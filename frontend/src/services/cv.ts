import { PDFDocument, PDFHexString, StandardFonts, rgb, type PDFPage } from 'pdf-lib';

export const templates = [
  {name:'Órbita — Ejecutivo esmeralda', color:'#0f766e', serif:false, band:8},
  {name:'Editorial', color:'#85304b', serif:true, band:0},
  {name:'Bosque', color:'#006454', serif:false, band:20},
  {name:'Pulso — Minimalista ATS', color:'#111827', serif:false, band:0},
  {name:'Nébula — Índigo', color:'#4338ca', serif:false, band:6},
  {name:'Clásico — Académico', color:'#44403c', serif:true, band:0},
];
export type Project = {version:1; source:string; theme:number; images:Record<string,string>; files?:Record<string,string>};
export const initial:Project = {version:1,theme:0,images:{},source:`# Sofía Torres
### Diseñadora de producto
@meta Diseño de interacción · Investigación · Accesibilidad
@contacto Lima, Perú | [sofia@example.com](mailto:sofia@example.com) | [Portafolio](https://example.com)

## Perfil
Diseño productos digitales accesibles. Combino investigación, prototipado y análisis de datos para mejorar la experiencia de las personas.

## Experiencia
### Estudio Norte  /  Diseñadora sénior
2022 - Actualidad
- Rediseñé el proceso de registro y reduje el abandono un 24 %.
- Coordiné un sistema de diseño compartido por tres equipos.

### Taller Sur  /  Diseñadora UX
2019 - 2022
- Realicé entrevistas y pruebas de usabilidad para servicios educativos.

## Formación
### Diseño de comunicación
Universidad de ejemplo  |  2015 - 2019

## Competencias
@skill Diseño :: Prototipado, diseño de interacción y accesibilidad
@skill Investigación :: Entrevistas y análisis de producto

## Idiomas
Español nativo  ·  Inglés avanzado`};

export function parseProject(text:string):Project {
  const p=JSON.parse(text);
  if(text.length>3000000 || p?.version!==1 || typeof p.source!=='string'||p.source.length>60000 ||
    !Number.isInteger(p.theme)||!templates[p.theme]||!p.images||typeof p.images!=='object'||Array.isArray(p.images))
    throw Error('Proyecto no válido o demasiado grande.');
  const images:Record<string,string>={};
  for(const [id,data] of Object.entries(p.images)){
    if(!/^foto\d{1,3}$/.test(id)||typeof data!=='string'||!data.startsWith('data:image/jpeg;base64,')||
      /[^A-Za-z0-9+/=]/.test(data.slice(23))) throw Error('Imagen de proyecto no válida.');
    images[id]=data;
  }
  if(Object.keys(images).length>10)throw Error('Máximo 10 recursos.');
  const files:Record<string,string>={};
  for(const id of Object.keys(images)){
    const name=p.files?.[id];
    if(typeof name==='string' && /^[^/\\{}\r\n]{1,180}$/.test(name))files[id]=name;
  }
  return {version:1,source:p.source,theme:p.theme,images,files};
}

export function safeLink(value:string){
  if(!/^(https?:\/\/|mailto:|tel:)\S+$/i.test(value))return;
  try{return new URL(value).href;}catch{return;}
}
export function addPdfLink(page:PDFPage,href:string,x:number,y:number,width:number,size:number,color:ReturnType<typeof rgb>){
  page.drawLine({start:{x,y:y-1.5},end:{x:x+width,y:y-1.5},thickness:.65,color});
  const context=page.doc.context;
  const uri=PDFHexString.of(Array.from(new TextEncoder().encode(href),b=>b.toString(16).padStart(2,'0')).join(''));
  page.node.addAnnot(context.register(context.obj({
    Type:'Annot',Subtype:'Link',Border:[0,0,0],Rect:[x,y-3,x+width,y+size],A:{S:'URI',URI:uri},
  })));
}
export type Block={line:number;x:number;y:number;width:number;height:number;text:string;bold:boolean;color:string;image?:string;href?:string;italic?:boolean;rule?:boolean;icon?:string};
export async function compose(project:Project){
  const pdf=await PDFDocument.create();
  const t=templates[project.theme];
  const regular=await pdf.embedFont(t.serif?StandardFonts.TimesRoman:StandardFonts.Helvetica);
  const strong=await pdf.embedFont(t.serif?StandardFonts.TimesRomanBold:StandardFonts.HelveticaBold);
  const alphabet=new Set(regular.getCharacterSet());
  const pages:Block[][]=[[]];
  const issues:{line:number;message:string}[]=[];
  const ink=rgb(...([1,3,5].map(i=>parseInt(t.color.slice(i,i+2),16)/255) as [number,number,number]));
  let y=46;
  function sheet(){
    y=46;
    const page=pdf.addPage([595,842]);
    if(t.band)page.drawRectangle({x:0,y:0,width:t.band,height:842,color:ink});
    return page;
  }
  let page=sheet();
  function next(){
    if(pages.length>=20)throw Error('Máximo 20 páginas. Reduce el contenido.');
    pages.push([]);page=sheet();
  }
  const lines=project.source.replaceAll('\r','').split('\n');
  if(project.source.length>30000||lines.length>1000)throw Error('Máximo 30 000 caracteres y 1000 líneas.');
  for(const [i,raw] of lines.entries()){
    const line=i+1;
    const text=raw.trim().normalize();
    if(!text){y+=8;continue;}
    if(text==='---'||text==='@pagina'){next();continue;}
    if(text.startsWith('@')&&!/^@(meta|contacto|skill) /.test(text)){
      const id=text.slice(1);
      if(!Object.hasOwn(project.images,id)){issues.push({line,message:'Recurso ausente. Usa @foto1 o el identificador de la imagen.'});continue;}
      const img=await pdf.embedJpg(project.images[id]);
      const k=Math.min(155/img.width,92/img.height);
      const width=img.width*k,height=img.height*k;
      if(y+height>800)next();
      page.drawImage(img,{x:48,y:842-y-height,width,height});
      pages[pages.length-1].push({line,x:48,y,width,height,image:id,text:'',bold:false,color:''});
      y+=height+8;continue;
    }
    const level=/^(#{1,3}) /.exec(text)?.[1].length??0;
    if(!level&&text.startsWith('#'))issues.push({line,message:'Usa #, ## o ### seguido de un espacio.'});
    const height=[11,27,15,12][level];
    const value=level?text.slice(level+1):text.replace(/^- /,'• ')
      .replace(/^@(meta|contacto) /,'').replace(/^@skill (.*?)\s*::\s*/,'**$1:** ');
    const chars=Array.from(value.replaceAll('\t',' '));
    const valid=(c:string)=>alphabet.has(c.codePointAt(0)!);
    if(!chars.every(valid))issues.push({line,message:'Hay caracteres incompatibles con la fuente PDF. Sustitúyelos.'});
    const content=chars.map(c=>valid(c)?c:'?').join('');
    if(level&&y>46)y+=level===2?12:5;
    if(y+height+(level?22:0)>800)next();
    type Run={text:string;bold:boolean;href?:string;width:number};
    let row:Run[]=[],used=0;
    function flush(){
      if(!row.length)return;
      if(y+height>800)next();
      let x=t.serif&&level===1?(595-used)/2:48;
      y+=height;
      for(const run of row){
        const color=run.href?rgb(.02,.36,.72):level?ink:rgb(.12,.16,.22);
        const baseline=842-y;
        page.drawText(run.text,{x,y:baseline,size:height,font:run.bold?strong:regular,color});
        if(run.href)addPdfLink(page,run.href,x,baseline,run.width,height,color);
        pages[pages.length-1].push({...run,line,x,y,height,color:run.href?'#055cb8':level?t.color:'#1f2938'});
        x+=run.width;
      }
      y+=6;
      row=[];used=0;
    }
    function append(s:string,bold:boolean,href?:string){
      const font=bold?strong:regular;
      for(const word of s.match(/\s+|\S+/g)??[]){
        const width=font.widthOfTextAtSize(word,height);
        if(used+width>499)flush();
        if(!used&&!word.trim())continue;
        for(const c of word){
          const w=font.widthOfTextAtSize(c,height);
          if(used+w>499)flush();
          const last=row.at(-1);
          if(last&&last.bold===bold&&last.href===href){last.text+=c;last.width+=w;}
          else row.push({text:c,width:w,bold,href});
          used+=w;
        }
      }
    }
    let offset=0;
    for(const match of content.matchAll(/\[([^\]]+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)|\*\*(.+?)\*\*/g)){
      append(content.slice(offset,match.index),!!level);
      const href=match[1]?safeLink(match[2]):undefined;
      if(match[1]&&!href)issues.push({line,message:'Enlace no válido. Usa https://, http://, mailto: o tel:.'});
      append(match[1]??match[3],!!level||!!match[3],href);
      offset=match.index!+match[0].length;
    }
    append(content.slice(offset),!!level);
    flush();
  }
  return {pages,issues,serif:t.serif,band:t.band,save:async()=>new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'})};
}
