import {compose, type Block, type Project} from './cv';
import {compile} from './latex';

export function isTex(source:string){
  return /^\s*\\(?:documentclass\b|begin\{document\}|usepackage\b)/m.test(source);
}

export async function renderProject(project:Project):ReturnType<typeof compose>{
  if(!isTex(project.source))return compose(project);
  const ids=new Map<string,string>();
  const resources=await Promise.all(Object.entries(project.images).map(async ([id,data])=>{
    const name=project.files?.[id]??id;
    ids.set(name,id);
    const image=new Image();
    image.src=data;
    await image.decode();
    return {name,data,width:image.naturalWidth,height:image.naturalHeight};
  }));
  const layout=await compile({version:2,tex:project.source,resources});
  const pages=layout.pages.map(({blocks})=>blocks.flatMap<Block>(block=>{
    if(block.kind==='text')return block.runs.map(({text,x,width,style})=>{
      const height=style.size??block.size;
      return {text,x,width,height,y:block.y+height*.8,line:block.line,bold:!!style.bold,
        icon:style.icon,italic:style.italic,href:style.link,color:style.color??'#1f2937'};
    });
    const base={line:1,text:'',bold:false,x:block.x,width:block.width};
    if(block.kind==='rule')return [{...base,rule:true,height:block.thickness,y:block.y-block.thickness,color:block.color}];
    return [{...base,image:ids.get(block.name),height:block.height,y:block.y,color:''}];
  }));
  return {...layout,band:0,pages};
}
