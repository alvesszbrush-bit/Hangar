// Provedor "Abertos nesta sessão": arquivos escolhidos no seletor do iPhone, usados por referência
// (sem copiar para o armazenamento). Somem quando o app é fechado. Só leitura; "excluir" aqui = fechar.

const files = [];
const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());

export function addSessionFile(file) {
  const old = files.find(f => f.file === file); if (old) return old.name;
  let name = file.name || 'sem_nome.tme', n = 2;
  const base = name.replace(/(\.[^.]*)?$/, ''), ext = name.slice(base.length);
  while (files.some(f => f.name === name)) name = base + ' (' + n++ + ')' + ext;
  files.push({ name, file, added: new Date() }); notify();
  return name;
}
export const sessionCount = () => files.length;
export const onSessionChange = fn => listeners.add(fn);

const find = path => { const f = files.find(x => x.name === path); if (!f) throw new Error('Este arquivo não está mais aberto. Abra de novo pelo botão "Abrir .tme".'); return f; };

export const sessionProvider = {
  kind: 'session', label: 'Abertos nesta sessão', writable: false, closable: true, renamable: true,
  async list(path) { if (path) throw new Error('Pasta inexistente.'); return files.map(f => ({ name: f.name, path: f.name, isDir: false, size: f.file.size, mtime: f.file.lastModified ? new Date(f.file.lastModified) : f.added })); },
  async stat(path) { if (!path) return { isDir: true }; const f = files.find(x => x.name === path); return f ? { isDir: false, size: f.file.size } : null; },
  async getFile(path) { return find(path).file; },
  async source(path) { const f = find(path).file; return { size: f.size, mtime: f.lastModified ? new Date(f.lastModified) : new Date(), blob: f }; },
  // Renomeia só o nome mostrado no app (o arquivo original no iPhone não muda). Vale ao exportar/importar.
  async moveTo(path, dstDir, name) {
    if (dstDir) return false;
    const f = find(path); if (files.some(x => x !== f && x.name === name)) throw new Error('Já existe "' + name + '" nesta lista.');
    f.name = name; notify(); return true;
  },
  async remove(path) { const i = files.findIndex(x => x.name === path); if (i >= 0) { files.splice(i, 1); notify(); } },
  async info(path) {
    if (!path) return [['Local', 'Abertos nesta sessão'], ['Arquivos', String(files.length)], ['Observação', 'Usados direto do arquivo que você escolheu, sem cópia. Somem ao fechar o app. Para guardar, copie para o armazenamento do app.']];
    const f = find(path); return [['Nome', f.name], ['Nome original', f.file.name], ['Tamanho', f.file.size], ['Modificado', f.file.lastModified ? new Date(f.file.lastModified) : '—'], ['Aberto em', f.added]];
  },
};
