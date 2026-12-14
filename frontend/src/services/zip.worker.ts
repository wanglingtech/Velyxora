import JSZip from 'jszip';
import type { ArchiveJob } from './archiveService';

self.onmessage = async ({data:{entries,level}}:MessageEvent<ArchiveJob>) => {
  try {
    const zip = new JSZip();
    let last = -1;
    function progress(value:number) {
      const next = Math.floor(value);
      if (next > last) self.postMessage({progress:last = next});
    }
    for (const [i,{file,path}] of entries.entries()) {
      zip.file(path, await file.arrayBuffer(), {date:new Date(file.lastModified)});
      progress(20*(i+1)/entries.length);
    }
    const result = await zip.generateAsync({
      type:'blob', compression: level ? 'DEFLATE' : 'STORE',
      compressionOptions:{level}, streamFiles:true,
    }, ({percent}) => progress(20 + percent * 0.8));
    self.postMessage({result});
  } catch {
    self.postMessage({error:'No se pudo crear el ZIP. Comprueba los archivos o reduce el tamaño del paquete.'});
  }
};
