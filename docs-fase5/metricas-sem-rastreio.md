# Métricas sem rastreio do EsteirAI

## Princípio
Nenhum analytics externo, nenhum pixel, nenhum cookie de rastreio e nenhum envio de métrica para servidor. Os contadores vivem só no navegador da pessoa, na chave local `esteirai_metricas`.

## O que é contado localmente
- `demo`: quantas vezes a demo sem chave foi iniciada neste navegador.
- `inicio`: quantas esteiras reais foram iniciadas neste navegador.
- `aprovado`: quantas entregas chegaram a 100/100 neste navegador, incluindo demo concluída.
- `exportacao`: quantas exportações em Markdown foram feitas neste navegador.
- `template_<valor>`: cliques em cada um dos 8 templates clicáveis.
- `ultimaAtualizacao`: data e hora local da última alteração dos contadores.

## O que nunca é coletado
- Chave Gemini.
- Pedido, entregável, histórico ou critério extra.
- Nome, e-mail, IP, localização, aparelho ou identificador de pessoa.
- Qualquer dado enviado para servidor do EsteirAI, porque esse servidor não existe nesta fase.

## Como a pessoa controla
- O painel Métricas locais mostra demos, esteiras iniciadas, aprovações e exportações.
- O botão Limpar métricas locais apaga `esteirai_metricas` do navegador.
- Limpar dados do site no navegador também apaga métricas, histórico e chave salva.

## Como usar para decidir sem vigiar ninguém
- Em teste com voluntários, pedir print ou relato voluntário dos contadores locais.
- Em lançamento orgânico, medir resultado pelos canais públicos: comentários, compartilhamentos e acessos agregados que a própria plataforma de divulgação mostrar.
- Não transformar contador local em promessa comercial. Sem amostra declarada, número local não vira prova social.

## Checklist de conferência
1. Abrir o app e confirmar painel de métricas locais.
2. Rodar a demo e confirmar aumento local de demo e aprovado.
3. Exportar relatório e confirmar aumento local de exportacao.
4. Limpar métricas e confirmar contadores zerados.
5. Inspecionar rede e confirmar ausência de chamada para analytics externo.
