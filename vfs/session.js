// Provedor "Abertos nesta sessão": arquivos escolhidos no seletor do iPhone, usados por referência
// (sem copiar para o armazenamento). Somem quando o app é fechado.

const files = [];
const listeners = new Set();

export function addSessionFile(file) {
  let name = file.name || 'sem_nome.tme', n = 2;
  const base = name.replace(/(\.[^.]*)?$/, ''), ext = name.slice(base.length);
  while (files.some(f => f.name === name && f.file !== file)) name = base + ' (' + n++ + ')' + ext;
  const old = files.find(f => f.file === file);
  if (!old) files.push({ name, file, added: new Date() });
  listeners.forEach(fn => fn());
  return old ? old.name : name;
}
export const sessionCount = () => files.length;
export const onSessionChange = fn => listeners.add(fn);

const find = path => { const f = files.find(x => x.name === path); if (!f) throw new Error('Este arquivo não está mais aberto. Abra de novo pelo botão "Abrir .tme".'); return f; };

export const sessionProvider = {
  kind: 'session', label: 'Abertos nesta sessão', writable: false,
  async list(path) { if (path) throw new Error('Pasta inexistente.'); return files.map(f => ({ name: f.name, path: f.name, isDir: false, size: f.file.size, mtime: f.file.lastModified ? new Date(f.file.lastModified) : f.added })); },
  async getFile(path) { return find(path).file; },
  async info(path) {
    if (!path) return [['Local', 'Abertos nesta sessão'], ['Arquivos', String(files.length)], ['Observação', 'Usados direto do arquivo que você escolheu, sem cópia. Somem ao fechar o app.']];
    const f = find(path); return [['Nome', f.name], ['Nome original', f.file.name], ['Tamanho', f.file.size], ['Modificado', f.file.lastModified ? new Date(f.file.lastModified) : '—'], ['Aberto em', f.added]];
  },
};
