// Idiomas do Alv Files. O app é escrito em português; em inglês/espanhol cada texto que aparece
// na tela é traduzido na hora (frases inteiras e trechos). Nomes de arquivos não são traduzidos.
const KEY = 'hangar.lang';
export const LANGS = [['pt', 'Português'], ['en', 'English'], ['es', 'Español']];
function detect() { const l = (navigator.language || 'pt').slice(0, 2); return l === 'es' ? 'es' : l === 'en' ? 'en' : 'pt'; }
export const LANG = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || detect(); } catch (_) { return detect(); } })();
export const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[LANG];
export function setLang(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (_) {} location.reload(); }

// [português, inglês, espanhol]
const T = [
  // navegação e início
  ['Início', 'Home', 'Inicio'], ['Arquivos', 'Files', 'Archivos'], ['Abertos', 'Open', 'Abiertos'], ['Principal', 'Main', 'Principal'],
  ['Alv Files, início', 'Alv Files, home', 'Alv Files, inicio'],
  ['Gerenciador de arquivos · Aerofly FS', 'File manager · Aerofly FS', 'Gestor de archivos · Aerofly FS'],
  ['Arquivos .tme no iPhone e no iPad', '.tme files on iPhone and iPad', 'Archivos .tme en iPhone y iPad'],
  ['Abra, edite e salve seus mods sem tocar no original. Rápido, offline e direto do Safari.', 'Open, edit and save your mods without touching the original. Fast, offline and right in Safari.', 'Abre, edita y guarda tus mods sin tocar el original. Rápido, sin conexión y directo en Safari.'],
  ['Buscar arquivos e pastas…', 'Search files and folders…', 'Buscar archivos y carpetas…'], ['Buscar arquivos e pastas', 'Search files and folders', 'Buscar archivos y carpetas'],
  ['Buscando…', 'Searching…', 'Buscando…'], ['Nada encontrado para', 'Nothing found for', 'No se encontró nada para'],
  ['Ajustes e ferramentas', 'Settings and tools', 'Ajustes y herramientas'],
  ['Armazenamento', 'Storage', 'Almacenamiento'], ['Armazenamento do app', 'App storage', 'Almacenamiento de la app'],
  ['Abrir o armazenamento do app', 'Open app storage', 'Abrir el almacenamiento de la app'],
  ['Persistente · o Safari não apaga sozinho', 'Persistent · Safari won’t delete it on its own', 'Persistente · Safari no lo borra solo'],
  ['Toque em ⋯ para pedir armazenamento persistente', 'Tap ⋯ to request persistent storage', 'Toca ⋯ para pedir almacenamiento persistente'],
  ['Indisponível neste navegador', 'Unavailable in this browser', 'No disponible en este navegador'],
  ['em uso de', 'used of', 'en uso de'], ['em uso', 'used', 'en uso'],
  ['Abertos nesta sessão', 'Opened this session', 'Abiertos en esta sesión'], ['Ver todos os abertos', 'See all open files', 'Ver todos los abiertos'],
  ['Nenhum arquivo aberto ainda. Toque em "Abrir .tme" para começar.', 'No files open yet. Tap "Open .tme" to start.', 'Aún no hay archivos abiertos. Toca "Abrir .tme" para empezar.'],
  ['Favoritos', 'Favorites', 'Favoritos'], ['Ver armazenamento', 'See storage', 'Ver almacenamiento'],
  ['Pressione e segure uma pasta do armazenamento e escolha "Adicionar aos favoritos".', 'Press and hold a storage folder and choose "Add to favorites".', 'Mantén pulsada una carpeta del almacenamiento y elige "Añadir a favoritos".'],
  ['Projeto desenvolvido por', 'Project developed by', 'Proyecto desarrollado por'],
  ['Usuário do Discord @matthsz1 copiado. Cole na busca de amigos do Discord.', 'Discord user @matthsz1 copied. Paste it in Discord’s friend search.', 'Usuario de Discord @matthsz1 copiado. Pégalo en la búsqueda de amigos de Discord.'],
  ['Arquivos guardados no Alv Files', 'Files kept in Alv Files', 'Archivos guardados en Alv Files'],
  ['Nenhum ainda · use "Abrir .tme"', 'None yet · use "Open .tme"', 'Ninguno aún · usa "Abrir .tme"'],
  ['usados sem cópia', 'used without copying', 'usados sin copia'], ['Favorito', 'Favorite', 'Favorito'],
  ['Aberto nesta sessão', 'Opened this session', 'Abierto en esta sesión'],
  // barra de arquivos e painéis
  ['Abrir .tme', 'Open .tme', 'Abrir .tme'], ['Dois painéis', 'Two panes', 'Dos paneles'], ['Um painel', 'One pane', 'Un panel'],
  ['Empilhar', 'Stack', 'Apilar'], ['Lado a lado', 'Side by side', 'Lado a lado'],
  ['Dividir em cima e embaixo', 'Split top and bottom', 'Dividir arriba y abajo'], ['Dividir lado a lado', 'Split side by side', 'Dividir lado a lado'],
  ['Arraste para mudar o tamanho dos painéis (duplo toque: metade)', 'Drag to resize the panes (double tap: half)', 'Arrastra para cambiar el tamaño de los paneles (doble toque: mitad)'],
  ['Subir uma pasta', 'Up one folder', 'Subir una carpeta'], ['Subir', 'Up', 'Subir'], ['Caminho', 'Path', 'Ruta'], ['Ordenar', 'Sort', 'Ordenar'],
  ['Nome', 'Name', 'Nombre'], ['Tamanho', 'Size', 'Tamaño'], ['Data', 'Date', 'Fecha'],
  ['Mais opções desta pasta', 'More options for this folder', 'Más opciones de esta carpeta'],
  ['ATIVO · origem', 'ACTIVE · source', 'ACTIVO · origen'], ['destino', 'target', 'destino'],
  ['Carregando…', 'Loading…', 'Cargando…'], ['Pasta vazia.', 'Empty folder.', 'Carpeta vacía.'], ['vazia', 'empty', 'vacía'], ['abrir', 'open', 'abrir'],
  ['Nenhum arquivo aberto. Toque em "Abrir .tme" no topo.', 'No files open. Tap "Open .tme" at the top.', 'No hay archivos abiertos. Toca "Abrir .tme" arriba.'],
  ['O armazenamento do app está vazio. Use ⋯ → "Importar arquivos aqui", ou copie arquivos de um .tme para cá.', 'App storage is empty. Use ⋯ → "Import files here", or copy files from a .tme here.', 'El almacenamiento de la app está vacío. Usa ⋯ → "Importar archivos aquí", o copia archivos de un .tme aquí.'],
  ['O armazenamento do app está vazio.', 'App storage is empty.', 'El almacenamiento de la app está vacío.'],
  ['Alterado (pendente)', 'Changed (pending)', 'Modificado (pendiente)'],
  ['alterações pendentes', 'pending changes', 'cambios pendientes'], ['alteração pendente', 'pending change', 'cambio pendiente'],
  ['Salvar .tme', 'Save .tme', 'Guardar .tme'], ['Descartar', 'Discard', 'Descartar'],
  ['Colar aqui', 'Paste here', 'Pegar aquí'], ['Mover aqui', 'Move here', 'Mover aquí'], ['aqui', 'here', 'aquí'],
  ['Sair da seleção', 'Exit selection', 'Salir de la selección'], ['Selecionar tudo', 'Select all', 'Seleccionar todo'], ['Tudo', 'All', 'Todo'],
  ['Copiar', 'Copy', 'Copiar'], ['Mover', 'Move', 'Mover'], ['Excluir', 'Delete', 'Eliminar'], ['Mais', 'More', 'Más'],
  // menus
  ['Abrir', 'Open', 'Abrir'], ['Abrir como pasta', 'Open as folder', 'Abrir como carpeta'], ['Editar texto', 'Edit text', 'Editar texto'],
  ['Abrir como texto', 'Open as text', 'Abrir como texto'], ['Ver imagem', 'View image', 'Ver imagen'], ['Ver em hex', 'View in hex', 'Ver en hex'],
  ['Selecionar', 'Select', 'Seleccionar'], ['Copiar para o outro painel', 'Copy to the other pane', 'Copiar al otro panel'],
  ['Mover para o outro painel', 'Move to the other pane', 'Mover al otro panel'],
  ['Depois navegue até o destino e toque em "Colar aqui"', 'Then go to the destination and tap "Paste here"', 'Luego ve al destino y toca "Pegar aquí"'],
  ['Renomear', 'Rename', 'Renombrar'], ['Extrair aqui', 'Extract here', 'Extraer aquí'], ['Extrair para o outro painel', 'Extract to the other pane', 'Extraer al otro panel'],
  ['Extrair para o armazenamento do app', 'Extract to app storage', 'Extraer al almacenamiento de la app'],
  ['Compactar em .zip', 'Compress to .zip', 'Comprimir en .zip'], ['Importar para o app', 'Import to the app', 'Importar a la app'],
  ['Guarda uma cópia no armazenamento do app', 'Keeps a copy in app storage', 'Guarda una copia en el almacenamiento de la app'],
  ['Exportar (Baixar / Compartilhar)', 'Export (Download / Share)', 'Exportar (Descargar / Compartir)'], ['Exportar como .zip', 'Export as .zip', 'Exportar como .zip'],
  ['Exportar', 'Export', 'Exportar'], ['Validar estrutura', 'Validate structure', 'Validar estructura'],
  ['Adicionar aos favoritos', 'Add to favorites', 'Añadir a favoritos'], ['Remover dos favoritos', 'Remove from favorites', 'Quitar de favoritos'],
  ['Propriedades', 'Properties', 'Propiedades'], ['Fechar (tirar da lista)', 'Close (remove from list)', 'Cerrar (quitar de la lista)'],
  ['Nova pasta', 'New folder', 'Nueva carpeta'], ['Novo arquivo de texto', 'New text file', 'Nuevo archivo de texto'],
  ['Importar arquivos aqui', 'Import files here', 'Importar archivos aquí'],
  ['Entram no .tme como alteração pendente', 'They go into the .tme as a pending change', 'Entran en el .tme como cambio pendiente'],
  ['Copia do iPhone para o armazenamento do app', 'Copies from the iPhone to app storage', 'Copia del iPhone al almacenamiento de la app'],
  ['Salvar como novo .tme', 'Save as new .tme', 'Guardar como nuevo .tme'], ['Salvar como novo', 'Save as new', 'Guardar como nuevo'],
  ['Descartar alterações', 'Discard changes', 'Descartar cambios'], ['Verificar todos os CRC-32', 'Check all CRC-32', 'Verificar todos los CRC-32'],
  ['Exportar esta pasta como .zip', 'Export this folder as .zip', 'Exportar esta carpeta como .zip'], ['Atualizar', 'Refresh', 'Actualizar'],
  ['Exportar backup do app (.zip)', 'Export app backup (.zip)', 'Exportar copia de seguridad (.zip)'],
  ['Tudo o que está no armazenamento do app, num .zip', 'Everything in app storage, in one .zip', 'Todo lo que hay en el almacenamiento de la app, en un .zip'],
  ['Pedir armazenamento persistente', 'Request persistent storage', 'Pedir almacenamiento persistente'],
  ['Reduz o risco de o Safari apagar seus arquivos', 'Lowers the risk of Safari deleting your files', 'Reduce el riesgo de que Safari borre tus archivos'],
  ['Página de diagnóstico', 'Diagnostics page', 'Página de diagnóstico'], ['Sobre o Alv Files', 'About Alv Files', 'Acerca de Alv Files'],
  ['Idioma', 'Language', 'Idioma'], ['Tema', 'Theme', 'Tema'], ['Escuro', 'Dark', 'Oscuro'], ['Claro', 'Light', 'Claro'],
  ['Automático (igual ao iPhone)', 'Automatic (match iPhone)', 'Automático (igual que el iPhone)'],
  ['Cancelar', 'Cancel', 'Cancelar'], ['Fechar', 'Close', 'Cerrar'], ['OK', 'OK', 'OK'], ['Criar', 'Create', 'Crear'],
  // propriedades
  ['Nome original', 'Original name', 'Nombre original'], ['Modificado', 'Modified', 'Modificado'], ['Aberto em', 'Opened at', 'Abierto el'],
  ['Comprimido', 'Compressed', 'Comprimido'], ['Compressão', 'Compression', 'Compresión'], ['Sem compressão (stored)', 'No compression (stored)', 'Sin compresión (stored)'],
  ['menor', 'smaller', 'menor'], ['Criado (NTFS)', 'Created (NTFS)', 'Creado (NTFS)'], ['Arquivo .tme', '.tme file', 'Archivo .tme'],
  ['Entradas no ZIP', 'ZIP entries', 'Entradas del ZIP'], ['sim', 'yes', 'sí'], ['não', 'no', 'no'],
  ['Alterações pendentes', 'Pending changes', 'Cambios pendientes'], ['Itens nesta pasta', 'Items in this folder', 'Elementos en esta carpeta'],
  ['Arquivos dentro (total)', 'Files inside (total)', 'Archivos dentro (total)'], ['Tamanho descomprimido', 'Uncompressed size', 'Tamaño descomprimido'],
  ['Tamanho total', 'Total size', 'Tamaño total'], ['Itens', 'Items', 'Elementos'], ['Situação', 'Status', 'Estado'], ['Origem', 'Source', 'Origen'],
  ['Alterado, adicionado ou renomeado (pendente até salvar)', 'Changed, added or renamed (pending until saved)', 'Modificado, añadido o renombrado (pendiente hasta guardar)'],
  ['copiado de outro .tme (sem recomprimir)', 'copied from another .tme (not recompressed)', 'copiado de otro .tme (sin recomprimir)'],
  ['Local', 'Location', 'Ubicación'], ['Armazenamento do app (OPFS)', 'App storage (OPFS)', 'Almacenamiento de la app (OPFS)'], ['Em uso', 'Used', 'En uso'], ['Cota', 'Quota', 'Cuota'],
  ['Persistente', 'Persistent', 'Persistente'], ['sim (o Safari não apaga sozinho)', 'yes (Safari won’t delete it on its own)', 'sí (Safari no lo borra solo)'],
  ['não (o Safari pode apagar após muito tempo sem uso)', 'no (Safari may delete it after a long time unused)', 'no (Safari puede borrarlo tras mucho tiempo sin uso)'],
  ['Observação', 'Note', 'Nota'], ['Arquivos', 'Files', 'Archivos'],
  ['Usados direto do arquivo que você escolheu, sem cópia. Somem ao fechar o app. Para guardar, copie para o armazenamento do app.', 'Used straight from the file you picked, without copying. They go away when the app closes. To keep them, copy them to app storage.', 'Se usan directamente del archivo elegido, sin copia. Desaparecen al cerrar la app. Para guardarlos, cópialos al almacenamiento de la app.'],
  ['Pressionar e segurar', 'Press and hold', 'Mantener pulsado'], ['Abre o menu de ações de um item (copiar, mover, renomear, exportar…)', 'Opens an item’s action menu (copy, move, rename, export…)', 'Abre el menú de acciones de un elemento (copiar, mover, renombrar, exportar…)'],
  ['Onde ficam os arquivos', 'Where files are kept', 'Dónde se guardan los archivos'],
  ['No armazenamento privado do app, dentro do Safari. Para levar ao Aerofly, use Exportar → Salvar em Arquivos.', 'In the app’s private storage, inside Safari. To take them to Aerofly, use Export → Save to Files.', 'En el almacenamiento privado de la app, dentro de Safari. Para llevarlos a Aerofly, usa Exportar → Guardar en Archivos.'],
  ['Verificar CRC-32', 'Check CRC-32', 'Verificar CRC-32'], ['✓ CRC-32 confere', '✓ CRC-32 matches', '✓ CRC-32 correcto'],
  ['✗ CRC-32 NÃO confere (arquivo danificado)', '✗ CRC-32 does NOT match (damaged file)', '✗ CRC-32 NO coincide (archivo dañado)'],
  // diálogos e avisos
  ['Já existe no destino', 'Already exists at destination', 'Ya existe en el destino'], ['já existem na pasta de destino.', 'already exist in the destination folder.', 'ya existen en la carpeta de destino.'],
  ['já existe na pasta de destino.', 'already exists in the destination folder.', 'ya existe en la carpeta de destino.'], ['e mais', 'and', 'y'],
  ['Pular', 'Skip', 'Omitir'], ['Manter os dois', 'Keep both', 'Conservar ambos'], ['Substituir', 'Replace', 'Reemplazar'],
  ['Copiando', 'Copying', 'Copiando'], ['Movendo', 'Moving', 'Moviendo'], ['Copiado', 'Copied', 'Copiado'], ['Movido', 'Moved', 'Movido'], ['pulados', 'skipped', 'omitidos'],
  ['pendente até salvar o .tme', 'pending until the .tme is saved', 'pendiente hasta guardar el .tme'], ['Pendente até salvar o .tme.', 'Pending until the .tme is saved.', 'Pendiente hasta guardar el .tme.'],
  ['Cancelado.', 'Cancelled.', 'Cancelado.'], ['Cancelando…', 'Cancelling…', 'Cancelando…'], ['Operação cancelada.', 'Operation cancelled.', 'Operación cancelada.'],
  ['Excluído.', 'Deleted.', 'Eliminado.'], ['Fechado.', 'Closed.', 'Cerrado.'], ['Excluindo…', 'Deleting…', 'Eliminando…'], ['Renomeando…', 'Renaming…', 'Renombrando…'],
  ['Isso não pode ser desfeito.', 'This can’t be undone.', 'No se puede deshacer.'], ['do armazenamento do app?', 'from app storage?', 'del almacenamiento de la app?'],
  ['Fica pendente até você salvar; o .tme original não é alterado.', 'It stays pending until you save; the original .tme is not changed.', 'Queda pendiente hasta que guardes; el .tme original no cambia.'],
  ['da lista? O arquivo original no iPhone não é afetado.', 'from the list? The original file on the iPhone is not affected.', 'de la lista? El archivo original del iPhone no se ve afectado.'],
  ['Tirar', 'Remove', 'Quitar'], ['Remover', 'Remove', 'Quitar'], ['do .tme?', 'from the .tme?', 'del .tme?'],
  ['O nome não pode ficar vazio.', 'The name can’t be empty.', 'El nombre no puede estar vacío.'], ['Nome reservado.', 'Reserved name.', 'Nombre reservado.'],
  ['O nome não pode ter / nem \\.', 'The name can’t contain / or \\.', 'El nombre no puede tener / ni \\.'], ['Nome longo demais.', 'Name too long.', 'Nombre demasiado largo.'],
  ['Use a extensão .zip ou .tme.', 'Use the .zip or .tme extension.', 'Usa la extensión .zip o .tme.'],
  ['Já existe', 'Already exists:', 'Ya existe'], ['aqui.', 'here.', 'aquí.'], ['nesta pasta.', 'in this folder.', 'en esta carpeta.'],
  ['Compactar', 'Compress', 'Comprimir'], ['Compactando', 'Compressing', 'Comprimiendo'], ['Criado:', 'Created:', 'Creado:'],
  ['Preparando a lista de arquivos…', 'Preparing the file list…', 'Preparando la lista de archivos…'], ['Preparando', 'Preparing', 'Preparando'],
  ['Pronto para exportar', 'Ready to export', 'Listo para exportar'], ['Arquivo', 'File', 'Archivo'],
  ['Acima de ~800 MB a folha de Compartilhar do iPhone trava. Use Baixar: o arquivo vai para Arquivos › Downloads, e de lá você move para a pasta do Aerofly.', 'Above ~800 MB the iPhone Share sheet freezes. Use Download: the file goes to Files › Downloads, and from there you move it to the Aerofly folder.', 'Por encima de ~800 MB la hoja de Compartir del iPhone se bloquea. Usa Descargar: el archivo va a Archivos › Descargas, y de ahí lo mueves a la carpeta de Aerofly.'],
  ['Compartilhar → "Salvar em Arquivos" deixa você escolher a pasta (por exemplo, a do Aerofly). Baixar salva em Arquivos › Downloads.', 'Share → "Save to Files" lets you choose the folder (for example, Aerofly’s). Download saves to Files › Downloads.', 'Compartir → "Guardar en Archivos" te deja elegir la carpeta (por ejemplo, la de Aerofly). Descargar guarda en Archivos › Descargas.'],
  ['Compartilhar', 'Share', 'Compartir'], ['Baixar', 'Download', 'Descargar'],
  ['Download iniciado. Veja em Arquivos › Downloads.', 'Download started. See Files › Downloads.', 'Descarga iniciada. Mira en Archivos › Descargas.'],
  ['Compartilhar não existe neste navegador. Use Baixar.', 'Sharing isn’t available in this browser. Use Download.', 'Compartir no existe en este navegador. Usa Descargar.'],
  ['O Safari recusou compartilhar este arquivo. Use Baixar.', 'Safari refused to share this file. Use Download.', 'Safari se negó a compartir este archivo. Usa Descargar.'],
  ['Gerando backup…', 'Creating backup…', 'Creando copia de seguridad…'], ['Extraindo', 'Extracting', 'Extrayendo'], ['Extraído em', 'Extracted to', 'Extraído en'],
  ['Extraído no armazenamento do app, na pasta', 'Extracted to app storage, in the folder', 'Extraído en el almacenamiento de la app, en la carpeta'],
  ['Importado para o armazenamento do app.', 'Imported to app storage.', 'Importado al almacenamiento de la app.'],
  ['arquivos importados.', 'files imported.', 'archivos importados.'], ['arquivo importado.', 'file imported.', 'archivo importado.'],
  ['Armazenamento persistente', 'Persistent storage', 'Almacenamiento persistente'], ['Este navegador não oferece essa opção.', 'This browser doesn’t offer that option.', 'Este navegador no ofrece esa opción.'],
  ['Concedido: o Safari não deve apagar seus arquivos sozinho.', 'Granted: Safari shouldn’t delete your files on its own.', 'Concedido: Safari no debería borrar tus archivos solo.'],
  ['O Safari negou por enquanto. Instalar o app na Tela de Início ajuda. De todo modo, exporte um backup de vez em quando.', 'Safari declined for now. Installing the app on the Home Screen helps. Either way, export a backup now and then.', 'Safari lo negó por ahora. Instalar la app en la pantalla de inicio ayuda. De todos modos, exporta una copia de vez en cuando.'],
  ['Gravando no armazenamento do app', 'Writing to app storage', 'Grabando en el almacenamiento de la app'], ['Gravando', 'Writing', 'Grabando'],
  ['Conferindo o CRC-32 de cada arquivo', 'Checking each file’s CRC-32', 'Verificando el CRC-32 de cada archivo'], ['Conferindo o CRC-32', 'Checking CRC-32', 'Verificando el CRC-32'], ['Conferindo', 'Checking', 'Verificando'],
  ['Salvo ✓', 'Saved ✓', 'Guardado ✓'], ['foi gravado no armazenamento do app', 'was written to app storage', 'se grabó en el almacenamiento de la app'], ['com', 'with', 'con'],
  ['arquivos conferem (CRC-32). O original não foi alterado.', 'files match (CRC-32). The original was not changed.', 'archivos coinciden (CRC-32). El original no se modificó.'],
  ['Atenção: conferência falhou', 'Warning: check failed', 'Atención: la verificación falló'],
  ['Não use este arquivo. O original está intacto.', 'Don’t use this file. The original is intact.', 'No uses este archivo. El original está intacto.'],
  ['Substituir?', 'Replace?', '¿Reemplazar?'], ['já existe no armazenamento do app. Substituir?', 'already exists in app storage. Replace?', 'ya existe en el almacenamiento de la app. ¿Reemplazar?'],
  ['Esse é o arquivo original. Escolha outro nome: o original nunca é sobrescrito.', 'That’s the original file. Choose another name: the original is never overwritten.', 'Ese es el archivo original. Elige otro nombre: el original nunca se sobrescribe.'],
  ['Descartar alterações?', 'Discard changes?', '¿Descartar cambios?'], ['serão perdidas.', 'will be lost.', 'se perderán.'], ['As', 'The', 'Los'],
  ['Conferência interrompida', 'Check interrupted', 'Verificación interrumpida'], ['✓ Tudo confere', '✓ Everything matches', '✓ Todo coincide'], ['✗ Problemas encontrados', '✗ Problems found', '✗ Problemas encontrados'],
  ['conferidos em', 'checked in', 'verificados en'], ['arquivo(s) com CRC divergente:', 'file(s) with mismatched CRC:', 'archivo(s) con CRC distinto:'],
  ['Abrir no editor', 'Open in editor', 'Abrir en el editor'], ['Nada selecionado.', 'Nothing selected.', 'Nada seleccionado.'],
  ['Este local é só leitura.', 'This location is read-only.', 'Esta ubicación es de solo lectura.'], ['O destino é só leitura.', 'The destination is read-only.', 'El destino es de solo lectura.'],
  ['é só leitura: use Copiar.', 'is read-only: use Copy.', 'es de solo lectura: usa Copiar.'], ['é só leitura.', 'is read-only.', 'es de solo lectura.'],
  ['Vá até a pasta de destino e toque em', 'Go to the destination folder and tap', 'Ve a la carpeta de destino y toca'], ['Pronto para mover', 'Ready to move', 'Listo para mover'],
  ['Copiado:', 'Copied:', 'Copiado:'], ['Colar', 'Paste', 'Pegar'],
  ['Nenhum .tme/.zip na seleção. Os arquivos estão em "Abertos nesta sessão".', 'No .tme/.zip in the selection. The files are in "Opened this session".', 'No hay .tme/.zip en la selección. Los archivos están en "Abiertos en esta sesión".'],
  ['outro(s) arquivo(s) em "Abertos nesta sessão".', 'other file(s) in "Opened this session".', 'otro(s) archivo(s) en "Abiertos en esta sesión".'],
  ['Lendo o diretório de', 'Reading the directory of', 'Leyendo el directorio de'], ['Abrindo', 'Opening', 'Abriendo'], ['Salvando…', 'Saving…', 'Guardando…'],
  ['Adicionado aos favoritos (aparece no Início).', 'Added to favorites (shown on Home).', 'Añadido a favoritos (aparece en Inicio).'],
  ['Adicionado aos favoritos.', 'Added to favorites.', 'Añadido a favoritos.'], ['Removido dos favoritos.', 'Removed from favorites.', 'Quitado de favoritos.'],
  ['Não foi possível abrir', 'Couldn’t open', 'No se pudo abrir'], ['Não foi possível compactar', 'Couldn’t compress', 'No se pudo comprimir'],
  ['Não foi possível concluir', 'Couldn’t finish', 'No se pudo completar'], ['Não foi possível copiar', 'Couldn’t copy', 'No se pudo copiar'],
  ['Não foi possível criar a pasta', 'Couldn’t create the folder', 'No se pudo crear la carpeta'], ['Não foi possível criar o arquivo', 'Couldn’t create the file', 'No se pudo crear el archivo'],
  ['Não foi possível excluir', 'Couldn’t delete', 'No se pudo eliminar'], ['Não foi possível exportar', 'Couldn’t export', 'No se pudo exportar'],
  ['Não foi possível extrair', 'Couldn’t extract', 'No se pudo extraer'], ['Não foi possível gerar o backup', 'Couldn’t create the backup', 'No se pudo crear la copia'],
  ['Não foi possível mostrar', 'Couldn’t show', 'No se pudo mostrar'], ['Não foi possível mover', 'Couldn’t move', 'No se pudo mover'],
  ['Não foi possível renomear', 'Couldn’t rename', 'No se pudo renombrar'], ['Não foi possível salvar', 'Couldn’t save', 'No se pudo guardar'],
  ['Não dá para mover uma pasta para dentro dela mesma.', 'You can’t move a folder into itself.', 'No se puede mover una carpeta dentro de sí misma.'],
  ['Arquivo grande demais.', 'File too large.', 'Archivo demasiado grande.'], ['Arquivo grande', 'Large file', 'Archivo grande'],
  // editor e visualizadores
  ['Buscar', 'Search', 'Buscar'], ['Validar', 'Validate', 'Validar'], ['Salvar', 'Save', 'Guardar'], ['Salvar cópia', 'Save copy', 'Guardar copia'],
  ['Substituir por', 'Replace with', 'Reemplazar por'], ['Trocar todos', 'Replace all', 'Reemplazar todos'], ['Próximo', 'Next', 'Siguiente'],
  ['encontrado(s)', 'found', 'encontrado(s)'], ['nada encontrado', 'nothing found', 'nada encontrado'], ['trocado(s)', 'replaced', 'reemplazado(s)'],
  ['linhas', 'lines', 'líneas'], ['Linha', 'Line', 'Línea'], ['salvo', 'saved', 'guardado'], ['● não salvo', '● not saved', '● sin guardar'],
  ['só leitura · salvar cria cópia', 'read-only · saving makes a copy', 'solo lectura · guardar crea una copia'],
  ['Parece binário', 'Looks binary', 'Parece binario'], ['tem bytes nulos e pode não ser texto. Editar como texto pode estragar o arquivo.', 'has null bytes and may not be text. Editing it as text can break the file.', 'tiene bytes nulos y puede no ser texto. Editarlo como texto puede dañar el archivo.'],
  ['Abrir mesmo assim', 'Open anyway', 'Abrir de todos modos'], ['Estrutura com problemas', 'Structure has problems', 'Estructura con problemas'],
  ['Salvar mesmo assim', 'Save anyway', 'Guardar de todos modos'], ['O validador encontrou', 'The validator found', 'El validador encontró'],
  ['problema(s) (veja a lista). O Aerofly pode não carregar este arquivo. Salvar mesmo assim?', 'problem(s) (see the list). Aerofly may not load this file. Save anyway?', 'problema(s) (mira la lista). Aerofly puede no cargar este archivo. ¿Guardar de todos modos?'],
  ['Salvo no .tme como alteração pendente. Use "Salvar .tme" para gerar o arquivo.', 'Saved into the .tme as a pending change. Use "Save .tme" to create the file.', 'Guardado en el .tme como cambio pendiente. Usa "Guardar .tme" para generar el archivo.'],
  ['Salvo.', 'Saved.', 'Guardado.'], ['Este local é só leitura. Cópia salva no armazenamento do app:', 'This location is read-only. Copy saved to app storage:', 'Esta ubicación es de solo lectura. Copia guardada en el almacenamiento de la app:'],
  ['✓ Estrutura válida:', '✓ Valid structure:', '✓ Estructura válida:'], ['blocos "<…>", profundidade máxima', '"<…>" blocks, max depth', 'bloques "<…>", profundidad máxima'],
  ['blocos, profundidade máxima', 'blocks, max depth', 'bloques, profundidad máxima'], ['problema(s) na estrutura:', 'problem(s) in the structure:', 'problema(s) en la estructura:'],
  ['problema(s):', 'problem(s):', 'problema(s):'], ['Aviso · linha', 'Warning · line', 'Aviso · línea'], ['col', 'col', 'col'],
  ['"<" aberto aqui nunca foi fechado.', '"<" opened here was never closed.', '"<" abierto aquí nunca se cerró.'], ['">" sem "<" correspondente.', '">" without a matching "<".', '">" sin "<" correspondiente.'],
  ['"]" sem "[" correspondente.', '"]" without a matching "[".', '"]" sin "[" correspondiente.'], ['Colchete "[" nunca foi fechado.', 'Bracket "[" was never closed.', 'El corchete "[" nunca se cerró.'],
  ['Colchete "[" aberto continua na linha seguinte.', 'Open bracket "[" continues on the next line.', 'El corchete "[" abierto sigue en la línea siguiente.'],
  ['O editor de texto aceita até 8 MB. Abrir no visualizador hex?', 'The text editor accepts up to 8 MB. Open in the hex viewer?', 'El editor de texto acepta hasta 8 MB. ¿Abrir en el visor hex?'],
  ['Fundo', 'Background', 'Fondo'], ['Toque na imagem para alternar entre ajustar à tela e tamanho real.', 'Tap the image to switch between fit to screen and actual size.', 'Toca la imagen para alternar entre ajustar a la pantalla y tamaño real.'],
  ['nível(is) de mip', 'mip level(s)', 'nivel(es) de mip'], ['DDS embutido a partir do byte', 'DDS embedded from byte', 'DDS incrustado desde el byte'], ['embutido no byte', 'embedded at byte', 'incrustado en el byte'],
  ['Ir para offset (ex.: 0x1F00 ou 8000)', 'Go to offset (e.g. 0x1F00 or 8000)', 'Ir al offset (ej.: 0x1F00 u 8000)'], ['Página', 'Page', 'Página'], ['de', 'of', 'de'], ['Lendo…', 'Reading…', 'Leyendo…'],
  ['Arquivo comprimido grande: páginas longe do início demoram um pouco mais para abrir.', 'Large compressed file: pages far from the start take a bit longer to open.', 'Archivo comprimido grande: las páginas lejos del inicio tardan un poco más en abrir.'],
  ['ainda não reconhecido. O Alv Files só mostra o que já foi testado com arquivos reais; me mande uma amostra para eu adicionar o suporte.', 'not recognized yet. Alv Files only shows what has been tested with real files; send a sample so support can be added.', 'aún no reconocido. Alv Files solo muestra lo que ya se probó con archivos reales; envía una muestra para añadir soporte.'],
  ['Cabeçalho (64 bytes):', 'Header (64 bytes):', 'Cabecera (64 bytes):'], ['Formato', 'Format', 'Formato'],
  ['Arquivo grande demais para abrir aqui', 'File too large to open here', 'Archivo demasiado grande para abrir aquí'], ['Imagem grande demais para abrir', 'Image too large to open', 'Imagen demasiado grande para abrir'],
  ['O Safari não conseguiu decodificar esta imagem.', 'Safari couldn’t decode this image.', 'Safari no pudo decodificar esta imagen.'],
  // erros de baixo nível
  ['Este navegador não oferece armazenamento de arquivos (OPFS). Abra pelo endereço HTTPS do app.', 'This browser doesn’t offer file storage (OPFS). Open the app from its HTTPS address.', 'Este navegador no ofrece almacenamiento de archivos (OPFS). Abre la app desde su dirección HTTPS.'],
  ['Este arquivo não está mais aberto. Abra de novo pelo botão "Abrir .tme".', 'This file is no longer open. Open it again with the "Open .tme" button.', 'Este archivo ya no está abierto. Ábrelo de nuevo con el botón "Abrir .tme".'],
  ['Sem espaço no armazenamento do app (gravou 0 bytes).', 'No space left in app storage (0 bytes written).', 'Sin espacio en el almacenamiento de la app (0 bytes grabados).'],
  ['Caminho não existe dentro do arquivo:', 'Path doesn’t exist inside the file:', 'La ruta no existe dentro del archivo:'], ['Arquivo não encontrado:', 'File not found:', 'Archivo no encontrado:'],
  ['Diretório central corrompido na entrada', 'Central directory corrupted at entry', 'Directorio central dañado en la entrada'],
  ['Assinatura de ZIP (fim do diretório central) não encontrada. Este arquivo não é um .tme/ZIP válido.', 'ZIP signature (end of central directory) not found. This is not a valid .tme/ZIP file.', 'Firma ZIP (fin del directorio central) no encontrada. Este archivo no es un .tme/ZIP válido.'],
  ['Arquivo pequeno demais para ser um ZIP/.tme.', 'File too small to be a ZIP/.tme.', 'Archivo demasiado pequeño para ser un ZIP/.tme.'],
  ['O pacote passaria de 4 GB, e o Alv Files ainda não grava ZIP64.', 'The package would exceed 4 GB, and Alv Files can’t write ZIP64 yet.', 'El paquete superaría 4 GB, y Alv Files aún no graba ZIP64.'],
  ['Já existe um arquivo com esse nome.', 'A file with that name already exists.', 'Ya existe un archivo con ese nombre.'], ['Já existe uma pasta com esse nome:', 'A folder with that name already exists:', 'Ya existe una carpeta con ese nombre:'],
  ['Gostou do Alv Files?', 'Enjoying Alv Files?', '¿Te gusta Alv Files?'],
  ['O app é gratuito e feito com carinho. Se ele te ajudou, considere apoiar no Patreon para eu continuar melhorando.', 'The app is free and made with care. If it helped you, consider supporting it on Patreon so I can keep improving it.', 'La app es gratuita y hecha con cariño. Si te ayudó, considera apoyarla en Patreon para que pueda seguir mejorándola.'],
  ['Apoiar no Patreon', 'Support on Patreon', 'Apoyar en Patreon'], ['Agora não', 'Not now', 'Ahora no'], ['Não mostrar mais', 'Don’t show again', 'No mostrar más'],
  ['Carregando Alv Files', 'Loading Alv Files', 'Cargando Alv Files'],
  ['Este .rar tem senha', 'This .rar has a password', 'Este .rar tiene contraseña'], ['Senha incorreta. Tente de novo', 'Wrong password. Try again', 'Contraseña incorrecta. Inténtalo de nuevo'], ['Senha', 'Password', 'Contraseña'],
  ['Com senha', 'Password protected', 'Con contraseña'], ['Sólido', 'Solid', 'Sólido'], ['Somente leitura', 'Read-only', 'Solo lectura'], ['Arquivo .rar', '.rar file', 'Archivo .rar'], ['Entradas', 'Entries', 'Entradas'],
  ['Para mudar algo, extraia para o armazenamento do app e depois compacte em .zip/.tme', 'To change something, extract it to app storage and then compress it into .zip/.tme', 'Para cambiar algo, extráelo al almacenamiento de la app y luego comprímelo en .zip/.tme'],
  ['O .rar está danificado (cabeçalho ou dados corrompidos).', 'The .rar is damaged (corrupted header or data).', 'El .rar está dañado (cabecera o datos corruptos).'],
  ['Este arquivo não é um .rar válido.', 'This file is not a valid .rar.', 'Este archivo no es un .rar válido.'], ['Formato de .rar desconhecido.', 'Unknown .rar format.', 'Formato de .rar desconocido.'],
  ['Memória insuficiente para abrir este .rar.', 'Not enough memory to open this .rar.', 'Memoria insuficiente para abrir este .rar.'],
  ['Este .rar faz parte de um conjunto de volumes (part1, part2…). Junte as partes num único .rar no computador.', 'This .rar is part of a multi-volume set (part1, part2…). Join the parts into a single .rar on a computer.', 'Este .rar es parte de un conjunto de volúmenes (part1, part2…). Une las partes en un solo .rar en el ordenador.'],
  ['Não foi possível ler o .rar até o fim. Se ele for parte de um conjunto (part1, part2…), junte as partes num único .rar no computador.', 'Couldn’t read the .rar to the end. If it is part of a set (part1, part2…), join the parts into a single .rar on a computer.', 'No se pudo leer el .rar hasta el final. Si es parte de un conjunto (part1, part2…), une las partes en un solo .rar en el ordenador.'],
  ['Senha incorreta.', 'Wrong password.', 'Contraseña incorrecta.'], ['Este .rar tem senha.', 'This .rar has a password.', 'Este .rar tiene contraseña.'],
  ['Não foi possível carregar o leitor de RAR.', 'Couldn’t load the RAR reader.', 'No se pudo cargar el lector de RAR.'], ['Caminho não existe dentro do .rar:', 'Path doesn’t exist inside the .rar:', 'La ruta no existe dentro del .rar:'],
  ['Muda o nome no app; o original no iPhone fica igual', 'Changes the name in the app; the original on the iPhone stays the same', 'Cambia el nombre en la app; el original en el iPhone no cambia'], ['nesta lista.', 'in this list.', 'en esta lista.'],
  ['Pasta criada:', 'Folder created:', 'Carpeta creada:'],
  ['Pasta inexistente.', 'Folder doesn’t exist.', 'La carpeta no existe.'], ['Não é uma pasta:', 'Not a folder:', 'No es una carpeta:'],
];
// contagens: "3 itens", "1 arquivo"…
const COUNTS = [
  ['itens', 'items', 'elementos'], ['item', 'item', 'elemento'], ['arquivos', 'files', 'archivos'], ['arquivo', 'file', 'archivo'],
  ['pastas', 'folders', 'carpetas'], ['pasta', 'folder', 'carpeta'], ['arquivos (', 'files (', 'archivos ('],
];

const idx = LANG === 'en' ? 1 : LANG === 'es' ? 2 : 0;
const exact = new Map(T.map(r => [r[0], r[idx]]));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B = '(?<![\\p{L}\\p{N}_])', E = '(?![\\p{L}\\p{N}_])';
const frags = T.filter(r => r[0].length > 3 && r[0] !== r[idx]).sort((a, b) => b[0].length - a[0].length).map(r => [new RegExp(B + esc(r[0]) + E, 'gu'), r[idx], r[0]]);
const prefixes = T.filter(r => r[0].length > 8 && r[0] !== r[idx]).sort((a, b) => b[0].length - a[0].length).map(r => [r[0], r[idx]]);
const counts = COUNTS.map(r => [new RegExp('(\\d+) ' + esc(r[0]) + E, 'gu'), '$1 ' + r[idx]]);

export function tr(s, mode = 'full') {
  if (!idx || !s) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
  if (!core) return s;
  const hit = exact.get(core);
  if (hit != null) return m[1] + hit + m[3];
  if (mode === 'exact') { // títulos como "Não foi possível abrir x.tme": traduz só a frase do começo
    for (const [p, t] of prefixes) if (core.startsWith(p + ' ')) return m[1] + t + core.slice(p.length) + m[3];
    return s;
  }
  let out = core;
  for (const [re, rep] of counts) out = out.replace(re, rep);
  for (const [re, rep, plain] of frags) if (out.includes(plain)) out = out.replace(re, () => rep);
  return m[1] + out + m[3];
}

// Onde ficam nomes de arquivos: só traduz se o texto inteiro for uma frase conhecida.
const NAMEY = '.nm,.crumb,.rname,.ttxt b,.sr-txt b,.ftitle,.props dd,.mtitle,.sheet h2,.plabel,.brand-name';
const SKIP = 'textarea,input,.hexv,.editor,script,style';
const ATTRS = ['placeholder', 'aria-label', 'title'];
const done = new WeakMap();
function trText(n) {
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  if (done.get(n) === n.nodeValue) return;
  const v = tr(n.nodeValue, p.closest(NAMEY) ? 'exact' : 'full');
  if (v !== n.nodeValue) n.nodeValue = v;
  done.set(n, n.nodeValue);
}
function trEl(e) {
  if (e.closest && e.closest(SKIP) && !(e.matches && e.matches('input,textarea'))) return;
  for (const a of ATTRS) if (e.hasAttribute && e.hasAttribute(a)) { const v = e.getAttribute(a), t = tr(v); if (t !== v) e.setAttribute(a, t); }
}
function walk(root) {
  if (root.nodeType === 3) return trText(root);
  if (root.nodeType !== 1) return;
  trEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? trText(n) : trEl(n);
}
export function startI18n() {
  document.documentElement.lang = LOCALE;
  if (!idx) return;
  walk(document.body);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trEl(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
