import SevenZip from '7z-wasm';
import wasmUrl from '7z-wasm/7zz.wasm?url';
import type { ArchiveJob } from './archiveService';

self.onmessage = async ({data:{entries,level}}:MessageEvent<ArchiveJob>) => {
  try {
    const engine = await SevenZip({locateFile:() => wasmUrl, print:() => {}, printErr:() => {}});
    const fs = engine.FS;
    fs.mkdir('/input');
    if ('FileReaderSync' in self) {
      fs.mount(engine.WORKERFS, {blobs:entries.map(({path,file}) => ({name:path,data:file}))}, '/input');
    } else {
      const dirs = new Set<string>();
      for (const {file,path} of entries) {
        let dir = '/input';
        for (const segment of path.split('/').slice(0,-1)) {
          dir += '/' + segment;
          if (!dirs.has(dir)) fs.mkdir(dir);
          dirs.add(dir);
        }
        fs.writeFile(`/input/${path}`,new Uint8Array(await file.arrayBuffer()));
      }
    }
    fs.chdir('/input');
    // Only constant paths go on the command line. User names stay inside the mount.
    const args = ['a','-t7z',`-mx=${level}`,'-mmt=1'];
    if (level) args.push(level > 5 ? '-md=16m' : '-md=4m');
    const status: unknown = engine.callMain([...args,'/output.7z','.']);
    if (status !== 0) throw new Error('7z');
    const bytes = fs.readFile('/output.7z');
    if (![55,122,188,175,39,28].every((byte,i) => bytes[i] === byte)) throw new Error('7z');
    self.postMessage({result:new Blob([bytes.slice()],{type:'application/x-7z-compressed'})});
  } catch {
    self.postMessage({error:'No se pudo crear el 7z. Prueba un nivel menor o el formato ZIP.'});
  }
};
