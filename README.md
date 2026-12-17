# Alv Files
Gerenciador de arquivos minimalista para mods do Aerofly FS (.tme) no iPhone/iPad, como app web instalável (PWA), no estilo do MT Manager.

Publicado pelo GitHub Pages (branch `main`, pasta raiz). Sem etapa de build: os arquivos do repositório são o app.

## Como usar (resumo)
- **Abrir .tme**: abre o arquivo como pasta, sem copiar (fica em "Abertos nesta sessão").
- **Pressionar e segurar** um item: menu com abrir, editar, copiar, mover, renomear, extrair, compactar, exportar, propriedades, excluir.
- **⋯ no topo do painel**: selecionar, nova pasta, novo arquivo de texto, importar arquivos aqui, salvar/descartar alterações do .tme, verificar CRC, exportar pasta.
- **Dois painéis**: copiar/mover vai direto para o outro painel. Com um painel, Copiar/Mover usa a barra "Colar aqui".
- **Editar um .tme**: tudo o que muda dentro dele fica pendente (barra amarela). "Salvar .tme" grava um arquivo novo (ex.: `x_editado.tme`) no armazenamento do app e confere o CRC-32 de todas as entradas. O original nunca é alterado.
- **Exportar**: Baixar (Arquivos › Downloads, funciona com 1 GB) ou Compartilhar → Salvar em Arquivos (até ~800 MB; acima disso o iPhone trava e o app só oferece Baixar).
- **Backup**: Início › ⋯ › Exportar backup do app.

## Estrutura
- `preview/`: Alv Preview, gerador de preview de pinturas do A330-200 (página separada do app, em `/Hangar/preview/`).
- `index.html` + `ui/`: interface (painéis, menus, diálogos, editor, visualizadores).
- `core/zip.js`: leitor ZIP e CRC-32 (validado com .tme real). `core/zipwrite.js`: gravador ZIP em fluxo (copia entradas intactas sem recomprimir).
- `core/text.js`: texto com codificação/quebras de linha preservadas e validação de .tmc/.tmd. `core/dds.js`: DDS (DXT1/3/5 e sem compressão).
- `vfs/`: armazenamento do app (OPFS, gravação em worker), abertos nesta sessão, conteúdo de .tme com alterações pendentes, e operações (copiar/mover/excluir).
- `diag.html`: diagnóstico da Etapa 0.
- `tests/`: `node tests/archive.test.mjs`, `node tests/write.test.mjs`, `node tests/text-dds.test.mjs`.

## Etapas
- [x] 0 · Diagnóstico. No iPhone: OPFS em worker ok; Baixar ok até 1 GB; Compartilhar trava acima de ~800 MB.
- [x] 1 · Interface: painel simples e duplo, navegação, responsividade, abrir .tme como pasta.
- [x] 2 · Seleção, menu de pressionar e segurar, renomear, copiar, mover, excluir, criar pasta, propriedades, favoritos.
- [x] 3 · Importar, persistir, exportar e compartilhar, backup.
- [x] 4 · Editar .tme com alterações pendentes e salvar como novo .tme (com conferência de CRC).
- [x] 5 · Editor de texto (busca, substituir, validação .tmc/.tmd, preserva codificação e CRLF).
- [x] 6 · Imagens (PNG/JPG/WebP/DDS), hex, compactar/extrair ZIP, ferramentas do Aerofly.

## Limitações conhecidas
- `.ttx` do Aerofly: só é exibido se tiver um DDS/PNG/JPEG embutido; outros formatos aparecem em hex até haver uma amostra para testar.
- Sem ZIP64: pacotes acima de 4 GB não são gravados.
- Alterações pendentes de um .tme ficam só na memória: salve antes de fechar o app.

## Créditos
Projeto desenvolvido por @alvesszfs. TikTok: [@alvesszfs](https://www.tiktok.com/@alvesszfs) · Discord: @matthsz1

## RAR
Arquivos .rar (RAR 3 e RAR 5, inclusive sólidos e com senha) abrem como pasta, só para leitura: dá para ver, copiar, extrair e exportar. O leitor é o unRAR oficial compilado para WebAssembly (`vendor/unrar`, de node-unrar-js, licença MIT + licença unRAR). O .rar inteiro é carregado na memória (limite de 700 MB) e .rar em várias partes (part1, part2…) não é suportado.

## Idioma e tema
Início › ⋯ › Idioma (Português, English, Español) e Tema (Escuro, Claro, Automático). As escolhas ficam salvas no aparelho.
