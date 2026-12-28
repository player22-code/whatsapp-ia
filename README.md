# WhatsApp IA

Assistente em português acionado apenas por mensagens que começam exatamente com `/bot` (sem espaços antes). O código não usa mensagens comuns para IA, pesquisa ou memória.

## Estado atual

Worker criado na conta Cloudflare vinculada: `whatsapp-ia`.
Endpoint: https://whatsapp-ia.player22-code.workers.dev/health
API: `POST /v1/assistant` — bloqueada por padrão, até configurar o segredo privado BOT_API_TOKEN.

O conector de WhatsApp ainda precisa de hospedagem contínua, de um número e de escanear o QR Code. Não está conectado a um WhatsApp real. O projeto não provisiona infraestrutura paga e não assume que haja um plano pago.

## O que tem no projeto

- Texto e programação: Workers AI / Qwen 3.8 27B.
- Imagens: Workers AI / FLUX.1 Schnell (imagem nova enviada como anexo).
- Anexos de imagem: Qwen vision, JPEG/PNG/WebP de até aproximadamente 1,5 MB.
- Pesquisa web: SearXNG em contêiner privado na VM, resultados usados como contexto e links das fontes.
- Memória individual em RAM: até 8 mensagens, expira em 1 hora, sem armazenamento permanente de conversas; /bot limpar apaga o contexto.
- Limites básicos de concorrência, frequência e 20 solicitações de IA por dia por padrão. A contagem reinicia ao reiniciar o processo; não substitui a cota real do provedor.
- Grupos desativados por padrão; habilitáveis com ALLOW_GROUPS=true. Sem disparos proativos. Não armazene segredos nem dados pessoais nas mensagens.

## Hospedagem alternativa: Northflank (Sandbox Free)

A Oracle deixou de disponibilizar novos testes gratuitos para contas de pessoas físicas no Brasil. A alternativa é testar o plano Developer Sandbox da Northflank, que possui serviços ativos sem suspensão por inatividade dentro de sua cota. Não escolha GPU, upgrade ou outro recurso pago.

1. Vincule seu GitHub e crie um projeto chamado `whatsapp-ia` usando os recursos Sandbox Free.
2. Crie um serviço **Combined** chamado `bot`, repositório `player22-code/whatsapp-ia`, branch `main`, build com Dockerfile, caminho `/Dockerfile`, contexto `/` e apenas uma instância. Não publique portas. Use somente um perfil de CPU/RAM que esteja dentro da franquia gratuita. Chromium pode exigir pelo menos 1 GB de memória; se o menor perfil não funcionar, não contrate um plano pago sem aprovação.
3. Em **Runtime variables**, defina `BOT_API_TOKEN` com um segredo aleatório de pelo menos 32 caracteres. Configure o mesmo valor em **Settings > Variables and Secrets** do Worker Cloudflare como secret. Nunca cole essa chave no GitHub, em mensagens ou em prints.
4. Se o plano gratuito permitir persistência, monte um volume em `/app/session` no serviço bot. Sem volume, um reinício/redeploy pode apagar o vínculo e exigir novo QR. Não crie um volume que gere cobrança.
5. Em **Observe > Logs**, veja o QR privado de vinculação e escaneie-o no WhatsApp; não compartilhe o QR nem os logs. Use outro número para testar inicialmente. O celular principal deve ser usado pelo menos a cada 14 dias.
6. Para habilitar pesquisa real, dentro da mesma franquia gratuita crie o segundo serviço **Combined** chamado `searxng` no mesmo projeto, repositório e branch, com Dockerfile `/Dockerfile.search` e contexto `/`. Defina o secret de runtime `SEARXNG_SECRET` (aleatório, diferente do token da IA). Configure porta 8080 como **Private**, sem endereço público. No serviço bot, adicione `SEARCH_URL=http://searxng:8080` e redeploy.
7. Confirme no painel que ambos os serviços e qualquer disco permanecem no Sandbox Free, sem cobrança; se os recursos disponíveis forem insuficientes, pare e adapte a implantação.

A versão Northflank ainda precisa ser construída e testada no painel real. Não há garantia de SLA ou de persistência da sessão em um plano gratuito. A integração WhatsApp.js não é oficial e há risco de restrição da conta.

## Opção original: VM Linux com Docker Compose (se já houver uma disponível)

1. Use uma VM Linux gratuita já disponível ou outra hospedagem autorizada. A Oracle não oferece novos testes gratuitos para pessoas físicas no Brasil. A Oracle pode exigir verificação e disponibilidade de capacidade; instâncias ociosas gratuitas podem ser recuperadas. **Não atualize para plano pago.** Crie uma VM Linux Always Free com espaço e RAM suficientes para Chromium, Node e SearXNG; uma VM com 4 GB de RAM ou mais é preferível. Não há garantia de disponibilidade 24h nem de capacidade gratuita.
2. Instale Docker Engine e Docker Compose plugin na VM (siga a documentação oficial do seu sistema). Não exponha a porta do SearXNG nem o QR publicamente. Copie/extraia este projeto na VM.
3. No painel da Cloudflare, confirme o plano Workers Free e que o Workers AI gratuito está disponível. Não habilite Workers Paid, serviços pagos de pesquisa ou API Gateway pago. Se a conta estiver em plano pago, não ative o bot até garantir que chamadas não gerarão cobranças. A cota de Workers AI é compartilhada.
4. Gere dois segredos diferentes na VM: `openssl rand -hex 32` (duas vezes). Use um deles como BOT_API_TOKEN no Worker Cloudflare (Settings > Variables and Secrets > Add Secret), e o mesmo token no arquivo privado .env da VM. O outro será SEARXNG_SECRET.
5. Na VM:

       cp .env.example .env
       chmod 600 .env
       # Edite .env: coloque os dois segredos novos no lugar dos placeholders.
       # Não compartilhe nem faça commit de .env ou da pasta de sessão.
       docker compose up -d --build
       docker compose logs -f bot

6. Leia o QR na configuração Dispositivos conectados do WhatsApp. A recomendação é testar com número secundário. A biblioteca é não oficial e pode provocar restrições ou suspensão. A sessão fica em um volume Docker persistente. O celular principal não precisa ficar ligado continuamente, mas o WhatsApp exige uso do aparelho principal pelo menos uma vez a cada 14 dias para manter os dispositivos vinculados.
7. Envie, partindo de outro número: `Oi` (não deve haver resposta); `/bot oi`; `/bot crie uma imagem de um gato`; `/bot pesquise notícias sobre astronomia`. Caso a conexão não funcione, confira logs e o painel de uso gratuito. O código não tenta evitar bloqueios do WhatsApp, nem usa técnicas para contornar restrições de hospedagem.

## Operação

- Parar: `docker compose stop`
- Retomar: `docker compose up -d`
- Logs privados de diagnóstico: `docker compose logs -f bot`. Não publique logs do QR Code (o QR vincula a sessão).
- Regras de privacidade: explicitamente iniciar com /bot, nenhuma mensagem normal é processada, memória temporária por contato, nenhuma chave em Git. As perguntas de busca são compartilhadas com motores externos.
- Não ofereça a IA a contatos que não desejam usá-la; não envie mensagens promocionais.
- PDFs, áudio, vídeo, edição de imagens e memória persistente não foram implementados nesta primeira versão.
- Se quiser integração oficial, precisa de WhatsApp Business Platform e verificar as condições comerciais da Meta para assistentes de IA de uso geral. Não foi ativada para evitar cobranças.

## Testes

`npm test` executa verificações locais da regra do comando, rotas de imagem e pesquisa, memória, autorizações, tratamento de erros e a API com um provedor de IA simulado. Não comprova inferência real, conexão ao WhatsApp, operação da busca ou desempenho de produção.

## Estrutura

- worker.mjs: API Cloudflare, com binding AI; configure o secret BOT_API_TOKEN.
- bot.mjs e logic.mjs: conector WhatsApp.js e regras de comando.
- Dockerfile, compose.yaml e searxng-settings.yml: execução no servidor.
- test/: testes locais.
- .env.example: configuração sem chaves reais.

## Referências oficiais

- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/
- https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/
- https://wwebjs.dev/guide/
- https://docs.searxng.org/admin/installation-docker
- https://faq.whatsapp.com/1317564962315842/
- https://docs.oracle.com/pt-br/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
