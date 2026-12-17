const { NestFactory } = require('@nestjs/core');
const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');
const { AppModule } = require('../dist/app.module');
const assert = require('node:assert/strict');

(async () => {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix('api');
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().addBearerAuth().build());
  const paths = Object.keys(doc.paths);
  console.log(paths.length, 'rutas', Object.keys(doc.components.schemas).length, 'esquemas');
  console.log(Object.values(doc.paths).reduce((n,item)=>n+Object.keys(item).filter(v=>/^(get|post|patch|put|delete|options|head|trace)$/.test(v)).length,0),'operaciones');
  assert(doc.paths['/api/assistant/query'].post.responses['200']);
  assert(doc.components.schemas.QuestionDto.properties.question);
  assert(doc.paths['/api/auth/reset-password'].post);
  assert(doc.components.schemas.LoginDto.properties.answer);
  assert(doc.paths['/api/reports/{id}'].get.parameters.some(p => p.name === 'from'));
  await app.close();
})().catch(e => { console.error(e); process.exitCode = 1; });
