import { randomInt } from 'node:crypto';
import { generateSecureToken, hashToken, safeEqual } from '../../common/security';

// Segmentos vectoriales sin texto seleccionable. Un único proceso de API.
const paths = ['M2 2H16','M16 2V16','M16 16V30','M2 30H16','M2 16V30','M2 2V16','M2 16H16'];
const digits = ['012345','12','01643','01623','5612','05623','056234','012','0123456','015623'];
const pending = new Map<string, { digest: string; expires: number }>();

export function issueCaptcha() {
  const now = Date.now();
  for (const [key, value] of pending) if (value.expires <= now) pending.delete(key);
  if (pending.size >= 4096) pending.delete(pending.keys().next().value!);
  const id = generateSecureToken(24);
  const code = String(randomInt(100000, 1000000));
  pending.set(id, { digest: hashToken(id + code), expires: now + 120000 });
  const shapes = [...code].map((digit, i) => {
    const d = [...digits[Number(digit)]].map(index => paths[Number(index)]).join('');
    return `<path transform="translate(${10+i*26} ${randomInt(6,14)}) rotate(${randomInt(-12,13)} 9 16)" d="${d}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="166" height="50" fill="none" stroke="#67172b" stroke-width="3"><rect width="166" height="50" fill="#faf4ef" stroke="none"/>${shapes.join('')}<path stroke="#987" stroke-width="1" d="M0 34Q86 4 166 24M0 13Q100 50 166 20"/></svg>`;
  return { id, image: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') };
}

export function consumeCaptcha(id: string, answer: string) {
  const item = pending.get(id);
  pending.delete(id);
  return !!item && item.expires > Date.now() && safeEqual(item.digest, hashToken(id + answer));
}
