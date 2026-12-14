export interface PackItem {
  image: Blob;
  animated: boolean;
  sound?: Blob;
}

export async function packIcon(blob: Blob) {
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas no disponible');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, 96, 96);
    return await new Promise<Blob>((resolve,reject) => canvas.toBlob(
      png => png ? resolve(png) : reject(new Error('PNG no disponible')), 'image/png'));
  } finally { URL.revokeObjectURL(image.src); }
}

export async function stickerZip(items: PackItem[], icon: Blob, name: string) {
  const {default: JSZip} = await import('jszip');
  const zip = new JSZip();
  zip.file('icon.png',await icon.arrayBuffer());
  const stickers = [];
  for (const [index,item] of items.entries()) {
    const id = `sticker-${index+1}`;
    zip.file(`${id}.webp`,await item.image.arrayBuffer());
    if (item.sound) zip.file(`${id}.ogg`,await item.sound.arrayBuffer());
    stickers.push({image:`${id}.webp`,animated:item.animated,sound:item.sound ? `${id}.ogg` : null});
  }
  zip.file('manifest.json', JSON.stringify({name,icon:'icon.png',stickers},null,2));
  zip.file('LEEME.txt','Extrae el ZIP e importa los WebP en un editor de paquetes compatible con WhatsApp. Usa icon.png como portada. Separa estáticos y animados si el editor lo requiere. El audio Opus se entrega aparte con el mismo nombre: no se reproduce dentro del WebP. El manifiesto describe los archivos; el ZIP no es un instalador.');
  return zip.generateAsync({type:'blob'});
}
