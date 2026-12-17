// Recibe únicamente resultados de QA por stdin. El directorio de ejecución es temporal.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
require('ts-node').register({transpileOnly:true,skipProject:true,moduleTypes:{'../frontend/src/**/*.ts':'cjs'},compilerOptions:{
  module:'commonjs',moduleResolution:'node',target:'ES2021',esModuleInterop:true
}});
const {exportReportPdf} = require('../../frontend/src/utils/pdf.ts');
const logo = fs.readFileSync(path.resolve(__dirname,'../../frontend/public/logo/viracocha-logo.jpg'));
global.fetch = async () => new Response(logo);
global.FileReader = class {
  async readAsDataURL(blob) {
    this.result = 'data:image/jpeg;base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
    this.onload();
  }
};
(async () => {
  const reports = JSON.parse(fs.readFileSync(0,'utf8'));
  assert.equal(reports.length,17);
  process.chdir(fs.mkdtempSync('/tmp/vt-pdf-'));
  for (const [index, report] of reports.entries()) {
    assert(!/[\\/]/.test(report.title));
    await exportReportPdf(report,'QA');
    const files = fs.readdirSync('.');
    assert.equal(files.length,index+1);
  }
  for (const file of fs.readdirSync('.')) {
    const fd = fs.openSync('pages.txt','w',0o600);
    try {
      execFileSync('pdfinfo',[path.resolve(file)],{stdio:['ignore',fd,'ignore'],env:{...process.env,LC_ALL:'C'}});
    } finally { fs.closeSync(fd); }
    const info = fs.readFileSync('pages.txt');
    assert.match(info.toString(),/Pages:\s+[1-9]/);
  }
  console.log('OK 17 documentos PDF con datos QA y logo');
})().catch(e=>{console.error('Error PDF',e.name,e.code);process.exitCode=1});
