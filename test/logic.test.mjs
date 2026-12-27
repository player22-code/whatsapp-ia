import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCommand,appendHistory,sourceFooter} from '../logic.mjs';
test('only exact prefix, no automatic answers',()=>{
  for(const s of ['oi','olá /bot fale',' /bot fale','/botanica','/bot123',''])assert.equal(parseCommand(s),null);
  assert.equal(parseCommand('/BOT oi').prompt,'oi');
  assert.equal(parseCommand('/bot').mode,'help');
});
test('recognizes natural image and web requests',()=>{
  assert.equal(parseCommand('/bot crie uma imagem de um gato').mode,'image');
  assert.equal(parseCommand('/bot imagem cidade futurista').prompt,'cidade futurista');
  assert.equal(parseCommand('/bot vai chover amanhã?').search,true);
  assert.equal(parseCommand('/bot explique matemática').search,false);
  assert.equal(parseCommand('/bot limpar').mode,'clear');
});
test('bounded history and source footer',()=>{
  let h=[];for(let n=0;n<10;n++)h=appendHistory(h,'pergunta','resposta');
  assert.equal(h.length,8);
  assert.match(sourceFooter([{title:'Teste',url:'https://example.com'}]),/https:\/\/example.com/);
});
