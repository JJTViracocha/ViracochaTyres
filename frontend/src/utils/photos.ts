const enc = (s: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
const esc = (s: string) => s.replace(/[<>&"]/g, '');
const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5f5f4"/><stop offset="1" stop-color="#d6d3d1"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/>`;
const caption = (t: string) => `<rect y="262" width="400" height="38" fill="#6f1120"/><text x="200" y="286" text-anchor="middle" font-family="Arial" font-weight="700" font-size="15" fill="#fff">${esc(t).slice(0, 38)}</text>`;

/** Fotografías de demostración (ilustraciones SVG) de llantas */
export function tireImage(kind: 'nueva' | 'usada', label: string, view: 0 | 1 | 2, treadMm = 14): string {
  const tire = kind === 'nueva' ? '#1c1c1c' : '#3a3836';
  const lug = kind === 'nueva' ? '#050505' : '#242220';
  let body = '';
  if (view === 0) {
    let lugs = '';
    for (let i = 0; i < 40; i++) { const a = (i * 360) / 40; lugs += `<rect x="196" y="22" width="8" height="${kind === 'nueva' ? 18 : Math.max(5, treadMm)}" fill="${lug}" transform="rotate(${a} 200 140)"/>`; }
    body = `<circle cx="200" cy="140" r="118" fill="${tire}"/>${lugs}<circle cx="200" cy="140" r="86" fill="#292524"/><circle cx="200" cy="140" r="64" fill="#a8a29e"/><circle cx="200" cy="140" r="52" fill="#d6d3d1"/>` +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<circle cx="${200 + 36 * Math.cos((i * 36 * Math.PI) / 180)}" cy="${140 + 36 * Math.sin((i * 36 * Math.PI) / 180)}" r="5" fill="#57534e"/>`).join('') + `<circle cx="200" cy="140" r="16" fill="#78716c"/>`;
  } else if (view === 1) {
    let z = '';
    for (let i = 0; i < 9; i++) z += `<path d="M${10 + i * 44} 30 l22 ${kind === 'nueva' ? 200 : 150} l22 -${kind === 'nueva' ? 200 : 150}" stroke="${kind === 'nueva' ? '#e7e5e4' : '#78716c'}" stroke-width="${kind === 'nueva' ? 9 : 6}" fill="none"/>`;
    body = `<rect x="0" y="20" width="400" height="230" fill="${tire}"/>${z}<text x="14" y="244" font-family="Arial" font-size="13" fill="#fafaf9">Banda de rodamiento${kind === 'usada' ? ' · trilla ' + treadMm + ' mm' : ''}</text>`;
  } else {
    body = `<circle cx="200" cy="330" r="300" fill="${tire}"/><circle cx="200" cy="330" r="236" fill="#292524"/><text x="200" y="120" text-anchor="middle" font-family="Arial" font-weight="800" font-size="26" fill="#d6d3d1" letter-spacing="3">${esc(label.split(' ')[0]).toUpperCase()}</text><text x="200" y="150" text-anchor="middle" font-family="Arial" font-size="13" fill="#a8a29e">${kind === 'nueva' ? 'RADIAL · TUBELESS' : 'RADIAL · USADA'}</text>`;
  }
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">${bg}${body}${caption(label)}</svg>`);
}
export function partImage(category: string, label: string): string {
  let body = '';
  if (category === 'Aro') body = `<circle cx="200" cy="130" r="105" fill="#9ca3af"/><circle cx="200" cy="130" r="88" fill="#d1d5db"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<circle cx="${200 + 58 * Math.cos((i * 36 * Math.PI) / 180)}" cy="${130 + 58 * Math.sin((i * 36 * Math.PI) / 180)}" r="11" fill="#6b7280"/>`).join('') + `<circle cx="200" cy="130" r="26" fill="#6b7280"/><circle cx="200" cy="130" r="12" fill="#e5e7eb"/>`;
  else if (category === 'Cámara') body = `<circle cx="200" cy="130" r="82" fill="none" stroke="#262626" stroke-width="46"/><circle cx="200" cy="130" r="82" fill="none" stroke="#525252" stroke-width="8" stroke-dasharray="4 10"/><rect x="190" y="18" width="20" height="28" fill="#9ca3af"/>`;
  else if (category === 'Ponchillo') body = `<circle cx="150" cy="140" r="52" fill="#b91c1c"/><circle cx="150" cy="140" r="30" fill="#7f1d1d"/><circle cx="260" cy="110" r="36" fill="#262626"/><circle cx="270" cy="190" r="28" fill="#b91c1c"/>`;
  else body = `<rect x="110" y="70" width="180" height="120" rx="14" fill="#44403c"/><rect x="128" y="90" width="144" height="26" rx="4" fill="#9d1a2e"/><circle cx="200" cy="158" r="14" fill="#d6d3d1"/>`;
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">${bg}${body}${caption(label)}</svg>`);
}

/** Reduce una imagen subida para guardarla en PostgreSQL */
export function compressImage(file: File, max = 640): Promise<string> {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 10 * 1024 ** 2) return Promise.reject(new Error("Selecciona JPEG, PNG o WebP de hasta 10 MB"));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagen no válida'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
