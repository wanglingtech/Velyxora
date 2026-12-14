export const MAX_FILES = 2000;
export const MAX_BYTES = 256 * 1024 * 1024;
export type ArchiveFormat = 'zip' | '7z';
export interface ArchiveEntry { file: File; path: string }
export interface ArchiveJob { entries: ArchiveEntry[]; level: number }
export type ArchiveEvent = { progress: number } | { result: Blob } | { error: string };

// Windows devices, control characters and keys reserved by virtual filesystems.
const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9]|__proto__|constructor|prototype|toString|valueOf|hasOwnProperty)(?:\.|$)/i;
export function safeName(name: string) {
  const clean = name.normalize('NFC').replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\p{Cc}|\p{Cf}/gu, '_').trim().replace(/[. ]+$/, '') || 'archivo';
  return reserved.test(clean) || Object.hasOwn(Object.prototype, clean) ? `_${clean}` : clean;
}

export function outputName(name: string, format: ArchiveFormat) {
  return `${safeName(name.trim().replace(/\.(zip|7z)$/i,''))}.${format}`;
}

export function prepareEntries(files: File[], keepPaths: boolean): ArchiveEntry[] {
  const folders = new Map<string,string>();
  const taken = new Set<string>();
  const counters = new Map<string,number>();
  function allocate(parent: string, name: string) {
    const path = parent + safeName(name);
    const dot = path.lastIndexOf('.');
    const split = dot > parent.length ? dot : path.length;
    const key = path.toLowerCase();
    let candidate = path;
    let n = counters.get(key) ?? 1;
    while (taken.has(candidate.toLowerCase())) {
      candidate = `${path.slice(0,split)} (${++n})${path.slice(split)}`;
    }
    counters.set(key,n);
    taken.add(candidate.toLowerCase());
    return candidate;
  }
  return files.map(file => {
    const parts = keepPaths && file.webkitRelativePath
      ? file.webkitRelativePath.replace(/\\/g,'/').split('/').slice(0,-1) : [];
    let parent = '', original = '';
    for (const part of parts) {
      if (!part || part === '.' || part === '..') continue;
      original += `${part}/`;
      if (!folders.has(original)) folders.set(original,allocate(parent,part) + '/');
      parent = folders.get(original)!;
    }
    return { file, path:allocate(parent,file.name) };
  });
}

export function checkFiles(files: File[]) {
  if (!files.length) return 'Selecciona al menos un archivo.';
  if (files.length > MAX_FILES) return `Máximo ${MAX_FILES} archivos por paquete.`;
  if (files.reduce((sum,file) => sum + file.size,0) > MAX_BYTES) {
    return 'El conjunto supera los 256 MB. Divide los archivos en paquetes más pequeños.';
  }
  return '';
}

export async function droppedFiles(transfer: DataTransfer) {
  // Drag data is only readable synchronously during the drop event.
  const items = Array.from(transfer.items).filter(item => item.kind === 'file');
  const roots = items.map(item => item.webkitGetAsEntry?.());
  if (!roots.some(Boolean)) return Array.from(transfer.files);
  const files: File[] = [];
  async function visit(entry:FileSystemEntry) {
    if (entry.isFile) {
      const file = await new Promise<File>((ok,fail) => (entry as FileSystemFileEntry).file(ok,fail));
      Object.defineProperty(file,'webkitRelativePath',{value:entry.fullPath.slice(1)});
      files.push(file);
      if (files.length > MAX_FILES) throw new Error(`Máximo ${MAX_FILES} archivos por paquete.`);
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((ok,fail) => reader.readEntries(ok,fail));
      if (!batch.length) break;
      for (const child of batch) await visit(child);
    }
  }
  for (const entry of roots) {
    if (!entry) throw new Error('Usa el selector para añadir estos archivos.');
    await visit(entry);
  }
  return files;
}
