import {examples,standalone,parseSource,bytes,draftLimit,type Source} from './webStudio';

export const modes=['Único','Separado','Vista 2×2','HTML + SVG'];
export const names={single:'Todo en 1',html:'index.html',css:'styles.css',js:'app.js',svg:'assets.svg'};
export type FileKey=keyof typeof names;
export type Files=Record<FileKey,string>;
export const icon='<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#8275ff"/></svg>';
export const demo:Files={...examples,svg:icon,single:standalone(examples,[])};
export function insertSvg(html:string,svg:string){
  const slot=/<div\s+id=["']svgSlot["']\s*>\s*<\/div>/i;
  if(slot.test(html))return html.replace(slot,()=>svg);
  if(html.includes(svg))return html;
  return /<\/body>/i.test(html)?html.replace(/<\/body>/i,()=>svg+'</body>'):html+svg;
}
export function splitDocument(single:string):Files{
  const css:string[]=[],js:string[]=[];
  let svg='';
  const html=single.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>|<style\b[^>]*>([\s\S]*?)<\/style>|<svg\b[^>]*>[\s\S]*?<\/svg>/gi,
    (tag,attrs,script,style)=>{
      if(style!==undefined){css.push(style);return '';}
      if(script!==undefined){
        const type=/\btype\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1]?.toLowerCase();
        const isJs=!type||['module','text/javascript','application/javascript'].includes(type);
        if(!isJs)return tag;
        js.push(script);return '';
      }
      if(svg)return tag;
      svg=tag;return '<div id="svgSlot"></div>';
    });
  return {single,html,css:css.join('\n'),js:js.join('\n;\n'),svg};
}
export function compile(files:Files,single:boolean):Source{
  const f=single?splitDocument(files.single):files;
  const html=f.svg&&/id=["']svgSlot["']/i.test(f.html)?insertSvg(f.html,f.svg):f.html;
  return {html,css:f.css,js:f.js};
}
export function readStudio(raw:string){
  if(bytes(raw)>draftLimit)throw Error('Proyecto mayor de 1 MiB');
  const data=JSON.parse(raw);
  const parts=parseSource(JSON.stringify(data?.files??data));
  const {single=standalone(parts,[]),svg=''}=data.files??{};
  if(typeof single!=='string'||typeof svg!=='string')throw Error('Proyecto no válido');
  if(data.libraries!==undefined&&(!Array.isArray(data.libraries)||!data.libraries.every((f:unknown)=>typeof f==='string')))throw Error('Bibliotecas no válidas');
  const mode=['single','multi','grid','html-svg'].indexOf(data.workspaceMode);
  return {files:{...parts,single,svg},mode:mode<0?1:mode,libraries:(data.libraries??[]) as string[]};
}
