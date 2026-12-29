import { PDFDocument, PDFHexString, StandardFonts, rgb, type PDFPage } from 'pdf-lib';

export const templates = [
  {name:'Órbita — Ejecutivo Esmeralda', color:'#0f766e', serif:false, band:0},
  {name:'Pulso — Minimalista ATS', color:'#111827', serif:false, band:0},
  {name:'Nébula — Acento Índigo', color:'#3730a3', serif:false, band:0},
  {name:'Clásico — Serif Académico', color:'#44403c', serif:true, band:0},
];
export type Project = {version:1; source:string; theme:number; stylesVersion?:2; images:Record<string,string>; files?:Record<string,string>};
export const initial:Project = {version:1,stylesVersion:2,theme:0,images:{},source:`# Sofía Torres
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
  const theme=p?.stylesVersion===2?p.theme:[0,3,0,1,2,3][p?.theme];
  if(text.length>3000000 || p?.version!==1 || typeof p.source!=='string'||p.source.length>60000 ||
    !Number.isInteger(p.theme)||!templates[theme]||!p.images||typeof p.images!=='object'||Array.isArray(p.images))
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
  return {version:1,stylesVersion:2,source:p.source,theme,images,files};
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
  let y=36;
  function sheet(){
    y=36;
    const page=pdf.addPage([595,842]);
    if(t.band)page.drawRectangle({x:0,y:0,width:t.band,height:842,color:ink});
    return page;
  }
  let page=sheet();
  function rule(line:number,top:number){
    page.drawRectangle({x:48,y:842-top,width:499,height:.65,color:ink});
    pages[pages.length-1].push({line,x:48,y:top-.65,width:499,height:.65,text:'',bold:false,color:t.color,rule:true});
  }
  function next(){
    if(pages.length>=20)throw Error('Máximo 20 páginas. Reduce el contenido.');
    pages.push([]);page=sheet();
  }
  const lines=project.source.replaceAll('\r','').split('\n');
  if(project.source.length>30000||lines.length>1000)throw Error('Máximo 30 000 caracteres y 1000 líneas.');
  let inSection=false;
  const headerEnd=lines.findIndex(s=>/^(## |@pagina|---)/.test(s.trim()));
  const portrait=lines.findIndex((s,i)=>(headerEnd<0||i<headerEnd)&&/^@foto\d+$/.test(s.trim())&&project.images[s.trim().slice(1)]);
  for(const [i,raw] of lines.entries()){
    const line=i+1;
    const text=raw.trim().normalize();
    if(!text){y+=4;continue;}
    if(text==='---'||text==='@pagina'){next();continue;}
    if(text.startsWith('@')&&!/^@(meta|contacto|skill) /.test(text)){
      const id=text.slice(1);
      if(!Object.hasOwn(project.images,id)){issues.push({line,message:'Recurso ausente. Usa @foto1 o el identificador de la imagen.'});continue;}
      const img=await pdf.embedJpg(project.images[id]);
      const headerPhoto=portrait===i;
      const k=headerPhoto?Math.min(62/img.width,77/img.height):Math.min(155/img.width,92/img.height);
      const width=img.width*k,height=img.height*k;
      if(!headerPhoto&&y+height>800)next();
      const x=headerPhoto?547-width:48,top=headerPhoto?36:y;
      page.drawImage(img,{x,y:842-top-height,width,height});
      pages[pages.length-1].push({line,x,y:top,width,height,image:id,text:'',bold:false,color:''});
      if(!headerPhoto)y+=height+8;
      continue;
    }
    const level=/^(#{1,3}) /.exec(text)?.[1].length??0;
    if(!level&&text.startsWith('#'))issues.push({line,message:'Usa #, ## o ### seguido de un espacio.'});
    if(level===2)inSection=true;
    const hasPhoto=portrait>=0&&!inSection&&pages.length===1;
    const height=[9,19,9.5,9.5][level];
    const value=level===2?text.slice(3).toLocaleUpperCase('es'):level?text.slice(level+1):text.replace(/^- /,'• ')
      .replace(/^@(meta|contacto) /,'').replace(/^@skill (.*?)\s*::\s*/,'**$1:** ');
    const chars=Array.from(value.replaceAll('\t',' '));
    const valid=(c:string)=>alphabet.has(c.codePointAt(0)!);
    if(!chars.every(valid))issues.push({line,message:'Hay caracteres incompatibles con la fuente PDF. Sustitúyelos.'});
    let content=chars.map(c=>valid(c)?c:'?').join('');
    if(level&&y>36)y+=level===2?6:2;
    if(i===headerEnd&&portrait>=0&&pages.length===1)y=Math.max(y,121);
    if(y+height+(level?22:0)>800)next();
    let indent=0;
    const skill=text.startsWith('@skill ')?/^\*\*(.+?):\*\* (.+)$/.exec(content):null;
    if(skill&&strong.widthOfTextAtSize(skill[1],height)<=119){
      const label=skill[1];
      page.drawText(label,{x:48,y:842-y-height,size:height,font:strong,color:rgb(.12,.16,.22)});
      pages.at(-1)!.push({line,x:48,y:y+height,width:strong.widthOfTextAtSize(label,height),height,text:label,bold:true,color:'#1f2938'});
      indent=125;
      content=skill[2];
    }
    const job=level===3&&inSection?content.split('|').map(s=>s.trim()):[];
    let dateWidth=0;
    if(job.length>=3&&!content.includes('](')){
      const date=job.at(-1)!;
      const width=regular.widthOfTextAtSize(date,8);
      if(width>0&&width<180){
        dateWidth=width+10;
        page.drawText(date,{x:547-width,y:842-y-height,size:8,font:regular,color:rgb(.32,.39,.46)});
        pages.at(-1)!.push({line,x:547-width,y:y+height,width,height:8,text:date,bold:false,color:'#526375'});
        content=job.slice(0,-1).join(' | ');
      }
    }
    type Run={text:string;bold:boolean;href?:string;width:number};
    let row:Run[]=[],used=0;
    function flush(){
      if(!row.length)return;
      if(y+height>800)next();
      let x=48+indent;
      y+=height;
      for(const run of row){
        const color=run.href?rgb(.02,.36,.72):level?ink:rgb(.12,.16,.22);
        const baseline=842-y;
        page.drawText(run.text,{x,y:baseline,size:height,font:run.bold?strong:regular,color});
        if(run.href)addPdfLink(page,run.href,x,baseline,run.width,height,color);
        pages[pages.length-1].push({...run,line,x,y,height,color:run.href?'#055cb8':level?t.color:'#1f2938'});
        x+=run.width;
      }
      y+=4;
      row=[];used=0;
    }
    function append(s:string,bold:boolean,href?:string){
      const font=bold?strong:regular;
      for(const word of s.match(/\s+|\S+/g)??[]){
        const width=font.widthOfTextAtSize(word,height);
        const maxWidth=(hasPhoto?422:499)-indent-dateWidth;
        if(used+width>maxWidth)flush();
        if(!used&&!word.trim())continue;
        for(const c of word){
          const w=font.widthOfTextAtSize(c,height);
          if(used+w>maxWidth)flush();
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
    if(level===2){rule(line,y);y+=3;}
  }
  const name=lines.find(s=>s.startsWith('# '))?.slice(2).trim();
  if(name&&Array.from(name).every(c=>alphabet.has(c.codePointAt(0)!))){
    pages.forEach((blocks,index)=>{
      const sheet=pdf.getPage(index);
      const footer=[`${name.slice(0,60)} — CV Profesional`,`Página ${index+1} de ${pages.length}`];
      footer.forEach((text,i)=>{
        const width=regular.widthOfTextAtSize(text,7),x=i?547-width:48;
        sheet.drawText(text,{x,y:20,size:7,font:regular,color:rgb(.4,.44,.5)});
        blocks.push({line:1,x,y:822,height:7,width,bold:false,text,color:'#667080'});
      });
    });
  }
  return {pages,issues,serif:t.serif,band:t.band,save:async()=>new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'})};
}
