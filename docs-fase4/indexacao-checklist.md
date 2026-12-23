# Indexação EsteirAI, checklist Fase 4

Objetivo: ser encontrado sem gastar. Cada item só marca depois de conferir ao vivo, com print ou link guardado. Endereço oficial: https://pietroemiliano.github.io/esteiraai/

## Já no código, conferir no ar depois de publicar
- [ ] Title e description com promessa clara: equipe de IAs que só entrega com 100%
- [ ] Canonical apontando para https://pietroemiliano.github.io/esteiraai/
- [ ] Meta robots index, follow
- [ ] robots.txt liberando rastreio e apontando o sitemap
- [ ] sitemap.xml com a página principal
- [ ] Open Graph completo: url, title, description, type, locale, image 1200x630 e alt
- [ ] Twitter Card summary_large_image com a mesma imagem
- [ ] Favicon SVG na paleta oficial, visível na aba do navegador
- [ ] Dados estruturados SoftwareApplication no head
- [ ] Dados estruturados FAQPage no head

## Passo a passo, Rich Results Test
1. Abrir https://search.google.com/test/rich-results
2. Colar https://pietroemiliano.github.io/esteiraai/ e clicar em Testar URL
3. Aguardar o rastreio terminar. Se der erro de acesso, testar de novo após alguns minutos
4. Conferir se aparecem dois itens detectados: SoftwareApplication e FAQPage
5. Abrir cada item e verificar se não há erro crítico. Aviso não bloqueia, erro sim
6. Se houver erro, copiar a mensagem exata, corrigir o JSON-LD no index.html, publicar e repetir o teste
7. Guardar print do resultado limpo com data. Só então marcar o item
- [ ] Rich Results Test sem erro crítico em SoftwareApplication
- [ ] Rich Results Test sem erro crítico em FAQPage

## Passo a passo, llms.txt ao vivo
1. Abrir https://pietroemiliano.github.io/esteiraai/llms.txt no navegador
2. Conferir se o texto abre puro, sem erro 404 e sem página de login
3. Conferir se descreve os 4 cargos, Arquiteto, Criador, Fiscal e Empacotador
4. Conferir se explica o loop de correção até 100% e a demo sem chave
5. Conferir se o link da página principal está correto dentro do arquivo
6. Se algo estiver velho, corrigir o llms.txt na origem, publicar e reabrir o endereço
- [ ] llms.txt abre ao vivo e está atualizado

## Passo a passo, depurador de compartilhamento OG
1. Abrir o depurador de compartilhamento da Meta: https://developers.facebook.com/tools/debug/
2. Colar https://pietroemiliano.github.io/esteiraai/ e clicar em Depurar
3. Conferir título, descrição e imagem og-cover.png na prévia
4. Se a prévia vier antiga, clicar em Extrair novamente e conferir de novo
5. Repetir a conferência em um compartilhamento real de teste no Threads, no X ou no WhatsApp
6. A imagem certa é fundo escuro, 4 cargos em cards e selo verde APROVADO 100%
- [ ] Prévia OG correta no depurador, com imagem nova
- [ ] Prévia correta em compartilhamento real de teste

## Cadastrar grátis
- [ ] Google Search Console: adicionar a propriedade e enviar o sitemap
- [ ] Search Console: inspecionar a URL principal e pedir indexação
- [ ] Bing Webmaster Tools: importar do Search Console ou enviar o sitemap
- [ ] Conferir indexação buscando pelo nome EsteirAI e pelo endereço completo
- [ ] Anotar a data de envio do sitemap e a data da primeira indexação

## Conferir depois de publicar
- [ ] Abrir a página e ver título, favicon e imagem de compartilhamento
- [ ] Conferir robots.txt e sitemap.xml no endereço público
- [ ] Rodar a demo sem chave até sair de 74 para 100
- [ ] Testar com chave própria em um pedido pequeno
- [ ] Testar no celular: layout, botões e leitura dos cards

## Medir sem custo
- [ ] Conferir semanalmente páginas indexadas e consultas no Search Console
- [ ] Registrar a origem de cada usuário novo que chegar pelo lançamento
- [ ] Anotar quais posts geraram teste da demo, não só curtida
- [ ] Não comprar anúncio nesta fase

## Decisão pendente
- [DECISÃO PENDENTE: domínio próprio, só se houver verba aprovada]
- [DECISÃO PENDENTE: ferramenta de analytics, só com privacidade revisada]
