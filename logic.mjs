// Called before media download, history insertion, search or any AI request.
export function parseCommand(body) {
  if(typeof body!=='string'||!/^\/bot(?:\s|$)/i.test(body)) return null;
  const prompt=body.slice(4).trim();
  if(!prompt||/^(ajuda|help)$/i.test(prompt)) return {mode:'help',prompt};
  if(/^(limpar|resetar|esquecer)$/i.test(prompt)) return {mode:'clear',prompt};
  const image=/^(imagem|image)\s+|^(crie|gere|faça|faca|desenhe|produza|gerar|criar|quero)\b.{0,45}\b(imagem|foto|ilustração|ilustracao|arte|desenho|logo|logotipo|retrato|imagem realista)\b/i;
  if(image.test(prompt)) return {mode:'image',prompt:prompt.replace(/^(imagem|image)\s+/i,'').trim()};
  const search=/\b(pesquise|pesquisar|busque|busca|procure|internet|notícias|noticias|atualizad[oa]s?|hoje|amanhã|amanha|agora|cotação|cotacao|previsão|previsao|vai chover|tempo em|temperatura|resultado do jogo)\b/i;
  return {mode:'chat',prompt,search:search.test(prompt) && !/não pesquise|não busque|sem pesquisar/i.test(prompt)};
}
export function appendHistory(list,prompt,answer) {
  return [...list,{role:'user',content:prompt.slice(0,2000)},{role:'assistant',content:answer.slice(0,2000)}].slice(-8);
}
export function sourceFooter(sources) {
  if(!Array.isArray(sources)||!sources.length) return '';
  return '\n\nFontes da pesquisa:\n'+sources.slice(0,5).map((s,i)=>`${i+1}. ${s.title || 'Fonte'}\n${s.url}`).join('\n');
}
