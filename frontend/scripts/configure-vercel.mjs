// Ejecutar desde frontend antes de publicar la configuración. El destino es público.
import {writeFileSync} from 'node:fs';
const value = process.env.RENDER_API_ORIGIN;
if (!value || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(value)) {
  throw new Error('Indique el origen HTTPS de Render sin /api ni barra final en RENDER_API_ORIGIN');
}
const rewrites = [
  {source:'/api/:path*',destination:new URL(value).origin+'/api/:path*'},
  {source:'/(.*)',destination:'/index.html'},
];
writeFileSync('vercel.json', JSON.stringify({rewrites},null,2)+'\n',{flag:'wx'});
