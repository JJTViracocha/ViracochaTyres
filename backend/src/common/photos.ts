import { BadRequestException } from '@nestjs/common';

function jpeg(value: string) {
  const prefix = 'data:image/jpeg;base64,';
  if (!value.startsWith(prefix) || value.length > 1000000) return false;
  const raw = value.slice(prefix.length);
  const data = Buffer.from(raw, 'base64');
  if (data.toString('base64') !== raw || data.length < 20 ||
      data.readUInt16BE(0) !== 0xffd8 || data.readUInt16BE(data.length - 2) !== 0xffd9) return false;
  // El canvas produce JPEG secuencial o progresivo. Limitar dimensiones antes de visualizar.
  for (let i = 2; i + 10 < data.length;) {
    const marker = data.readUInt16BE(i);
    const length = data.readUInt16BE(i + 2);
    if (marker < 0xff00 || length < 2 || i + length + 2 > data.length) return false;
    if (marker === 0xffc0 || marker === 0xffc2) {
      return length >= 11 && [data.readUInt16BE(i+5), data.readUInt16BE(i+7)].every(n => n > 0 && n <= 640);
    }
    i += length + 2;
  }
  return false;
}

export function validatePhotos(photos?: string[], existing: string[] = []) {
  if (photos === undefined) return;
  if (!Array.isArray(photos) || photos.length > Math.max(4, existing.length) ||
      photos.some(p => typeof p !== 'string' || !(existing.includes(p) ||
        p === '/logo/viracocha-logo.jpg' || jpeg(p)))) {
    throw new BadRequestException('Se admiten hasta 4 fotos JPEG de 640 px y menos de 750 KB cada una');
  }
}
