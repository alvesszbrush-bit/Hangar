# Hangar
Gerenciador de arquivos para mods do Aerofly FS (.tme) no iPhone/iPad, como app web instalável (PWA).

Publicado pelo GitHub Pages (branch `main`, pasta raiz). Sem etapa de build: os arquivos do repositório são o app.

## Estrutura
- `index.html` + `ui/`: interface (painéis, navegação, propriedades).
- `core/zip.js`: leitor/escritor ZIP e CRC-32 (validado com .tme real).
- `vfs/`: provedores de arquivos: armazenamento do app (OPFS), abertos nesta sessão (por referência) e conteúdo de um .tme.
- `diag.html`: diagnóstico da Etapa 0.
- `tests/`: teste automático da lógica (`node tests/archive.test.mjs`).

## Etapas
- [x] 0 · Diagnóstico. Resultado no iPhone: OPFS em worker ok; exportar do disco ok até 1 GB por **Baixar**; **Compartilhar** trava acima de ~800 MB (o app vai avisar e oferecer Baixar).
- [x] 1 · Interface: painel simples e duplo, navegação, responsividade, abrir .tme como pasta.
- [ ] 2 · Seleção, menu de pressionar e segurar, renomear, copiar, mover, excluir, criar pasta, propriedades, favoritos.
- [ ] 3 · Importar, persistir, exportar e compartilhar.
- [ ] 4 · Archive Viewer com alterações pendentes e salvar como novo .tme.
- [ ] 5 · Editor de texto.
- [ ] 6 · Imagens, ZIP, hex e ferramentas do Aerofly.
