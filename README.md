# kidvampi
# Assistente Modular SIAP-GO

Conjunto de ferramentas de automação e produtividade para professores da rede pública estadual de Goiás (SEDUC-GO) no portal **SIAP-GO**, reunindo planejamento de aulas, registro de conteúdos e frequência, lançamento de notas e conferência de diários em um único instalador com atualização automática.

---

## O que o pacote inclui

* **01 - Planejamento:** importa planos de aula a partir de arquivos `.docx` (extraindo habilidades, objetos do conhecimento, metodologia e avaliação), busca ocorrências e objetos de conhecimento por bimestre, replica aulas entre turmas e gerencia modelos salvos.
* **02 - Conteúdos e Frequência:** executa conteúdos planejados em lote ou por dia selecionado (com opção padrão de *Nenhum material de apoio utilizado*) e realiza o lançamento rápido de frequência até a data atual.
* **03 - Notas (Av. Livres):** importa notas a partir de planilhas `.xlsx`, cria automaticamente até duas colunas de Avaliações Livres, destaca médias abaixo de `6,0` e auxilia no lançamento de recuperação.
* **04 - Conferência:** percorre sistematicamente os diários das turmas selecionadas (*Conferir* no mês atual ou *Pré-Conselho* desde o início do ano) e gera um relatório consolidado de pendências com opção de copiar para a área de transferência.

---

## Como instalar no computador (Desktop)

### 1. Instale um gerenciador de scripts no seu navegador
Escolha a extensão compatível com o navegador que você utiliza:
* **Firefox:** [Violentmonkey](https://addons.mozilla.org/pt-BR/firefox/addon/violentmonkey/) ou [Tampermonkey](https://addons.mozilla.org/pt-BR/firefox/addon/tampermonkey/)
* **Google Chrome / Microsoft Edge / Brave / Opera:** [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag) ou [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)

### 2. Instale o Assistente SIAP-GO (1 clique)
1. Com a extensão já ativa no navegador, clique no link direto de instalação abaixo:
   👉 **[Instalar SIAP-GO Assistente (`siap_assistente_goias.user.js`)](https://raw.githubusercontent.com/fuudigo/kidvampi/main/siap_assistente_goias.user.js)**
2. Uma aba do gerenciador de scripts será aberta automaticamente exibindo o código do instalador.
3. Clique em **Confirmar instalação** (ou **Instalar**).

---

## Uso no celular (Mobile — Android / iOS)

> **Recomendação:** devido à largura das grades de notas, árvores curriculares e tabelas do SIAP-GO, o uso completo em lote funciona melhor no **computador**. No celular, utilize preferencialmente em modo paisagem (tela deitada) ou para conferências rápidas.

* **Android:** utilize o **Firefox para Android** (com a extensão Violentmonkey/Tampermonkey habilitada) ou navegadores com suporte a extensões (como Kiwi Browser ou Lemur Browser) e abra o mesmo link de instalação acima.
* **iOS (iPhone/iPad):** instale o aplicativo **Userscripts** na App Store, ative-o nas extensões do Safari e importe o arquivo `siap_assistente_goias.user.js`.

---

## Dicas rápidas de uso

* **Painéis flutuantes:** todos os módulos abrem uma janela flutuante no canto inferior direito do SIAP-GO. Você pode **arrastar** a janela pelo cabeçalho colorido, **minimizar** no botão `−` ou **fechar** temporariamente no `×`.
* **Ajuda integrada (`?`):** clique no botão **`?`** no cabeçalho de qualquer módulo para abrir um balão com dicas específicas daquela tela.
* **Destravar estado (`↺`):** caso a internet oscile ou o SIAP-GO demore a responder durante uma automação, clique em **`↺`** no cabeçalho do módulo para limpar o estado atual sem precisar reiniciar o navegador.
* **Atualizações:** sempre que uma melhoria ou correção for publicada neste repositório, o pacote carrega automaticamente a versão mais recente ao abrir ou recarregar o portal SIAP-GO.
