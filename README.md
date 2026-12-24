# Cofre — controle financeiro

App web (HTML, CSS e JavaScript puros, sem biblioteca) para controlar contas, cartão de crédito
(com várias pessoas), assinaturas, investimentos e simular compras.

Os dados ficam só no aparelho (localStorage). Use **Ajustes > Backup** para exportar/importar.

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `cofre`) e envie todos os arquivos desta pasta para a raiz dele.
2. Em **Settings > Pages**: Source = *Deploy from a branch*, Branch = `main` / `(root)` > Save.
3. Em 1–2 minutos o site abre em `https://SEU-USUARIO.github.io/cofre/`.

## Instalar no iPhone
Abra o link no **Safari** > botão Compartilhar > **Adicionar à Tela de Início**.

## Arquivos
- `index.html` estrutura · `style.css` visual · `app.js` telas e ações
- `core.js` cálculos (sobra, fatura, simulador) · `sprites.js` ícones e logos
- `manifest.json` + `sw.js` + `icon-*.png` deixam o app instalável e offline

## Pessoas no cartão

Na aba Cartão, o **+** cadastra nome, WhatsApp e compras de outra pessoa. Toque no nome para enviar a cobrança. Em qualquer compra no cartão, marque **Dividir com outra pessoa**.

## Troféus e lembretes

O botão de taça no topo mostra nível, troféus e recompensas. Em **Próximos vencimentos**, o botão cria um arquivo de calendário com os lembretes (o app web não consegue notificar fechado sem um servidor).

## Instalar no iPhone

Abra o endereço do GitHub Pages no Safari, toque em Compartilhar e em **Adicionar à Tela de Início**. Use sempre pelo ícone.

## Identificador de compras

`bens.js` guarda os itens conhecidos: tipo, durabilidade, faixa de preço comum e termos. Para incluir um item, adicione uma linha em `DADOS`.

## Simulador em 3 camadas

1. `ia.js`: classifica o item com o Gemini (JSON validado) e guarda a resposta no aparelho. A chave é colada em Ajustes. **Nunca escreva a chave nos arquivos do GitHub.** Sem chave, vale a lista de `bens.js`.
2. `motor.js`: valor presente, juros, renda livre e custo por mês de uso.
3. `motor.js` (`regras`) e `bens.js` (`decidir`): veredito e textos.

A separação entre leitura por IA e conta exata segue a mesma ideia de projetos abertos como `Buy-OR-Wait-Agentic-Decision-System`; nenhum código deles foi copiado.
