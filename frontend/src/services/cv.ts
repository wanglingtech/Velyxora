import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export const templates = [
  {name:'Órbita', color:'#334ac2', serif:false, band:8},
  {name:'Editorial', color:'#85304b', serif:true, band:0},
  {name:'Bosque', color:'#006454', serif:false, band:20},
];
export type Project = {version:1; source:string; theme:number; images:Record<string,string>};
export const initial:Project = {version:1,theme:0,images:{},source:`# Sofía Torres
## Diseñadora de producto
Lima, Perú  |  sofia@example.com  |  portfolio.example.com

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
Prototipado, diseño de interacción, accesibilidad y análisis de producto.

## Idiomas
Español nativo  ·  Inglés avanzado`};

export function parseProject(text:string):Project {
  const p=JSON.parse(text);
  if(text.length>3000000 || p?.version!==1 || typeof p.source!=='string'||p.source.length>30000 ||
    !Number.isInteger(p.theme)||!templates[p.theme]||!p.images||typeof p.images!=='object'||Array.isArray(p.images))
    throw Error('Proyecto no válido o demasiado grande.');
  const images:Record<string,string>={};
  for(const [id,data] of Object.entries(p.images)){
    if(!/^foto\d{1,3}$/.test(id)||typeof data!=='string'||!data.startsWith('data:image/jpeg;base64,')||
      /[^A-Za-z0-9+/=]/.test(data.slice(23))) throw Error('Imagen de proyecto no válida.');
    images[id]=data;
  }
  if(Object.keys(images).length>10)throw Error('Máximo 10 recursos.');
  return {version:1,source:p.source,theme:p.theme,images};
}

type Block={line:number;x:number;y:number;width:number;height:number;text:string;bold:boolean;color:string;image?:string};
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
    if(text==='---'){next();continue;}
    if(text.startsWith('@')){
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
    const font=level?strong:regular;
    const value=level?text.slice(level+1):text.replace(/^- /,'• ');
    const chars=Array.from(value.replaceAll('\t',' '));
    const valid=(c:string)=>alphabet.has(c.codePointAt(0)!);
    if(!chars.every(valid))issues.push({line,message:'Hay caracteres incompatibles con la fuente PDF. Sustitúyelos.'});
    const words=chars.map(c=>valid(c)?c:'?').join('').split(/ +/);
    if(level&&y>46)y+=level===2?12:5;
    if(y+height+(level?22:0)>800)next();
    function draw(s:string){
      if(y+height>800)next();
      const width=font.widthOfTextAtSize(s,height);
      const x=t.serif&&level===1?(595-width)/2:48;
      y+=height;
      page.drawText(s,{x,y:842-y,size:height,font,color:level?ink:rgb(.12,.16,.22)});
      pages[pages.length-1].push({line,x,y,width,height,text:s,bold:!!level,color:level?t.color:'#1f2938'});
      y+=6;
    }
    let buffer='';
    for(const word of words){
      const candidate=buffer?`${buffer} ${word}`:word;
      if(font.widthOfTextAtSize(candidate,height)<=499){buffer=candidate;continue;}
      if(buffer)draw(buffer);
      buffer='';
      for(const c of word){
        if(font.widthOfTextAtSize(buffer+c,height)>499){draw(buffer);buffer='';}
        buffer+=c;
      }
    }
    if(buffer)draw(buffer);
  }
  return {pages,issues,save:async()=>new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'})};
}
