// Operações entre provedores: copiar, mover, excluir, nomes únicos. Tudo em fluxo, arquivo a arquivo.

export const join = (d, n) => d ? d + '/' + n : n;
export const baseName = p => p.slice(p.lastIndexOf('/') + 1);
export const dirName = p => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
export function validName(n) {
  n = (n || '').trim();
  if (!n) return 'O nome não pode ficar vazio.';
  if (n === '.' || n === '..') return 'Nome reservado.';
  if (/[\/\\]/.test(n)) return 'O nome não pode ter / nem \\.';
  if (n.length > 200) return 'Nome longo demais.';
  return null;
}
export async function uniqueName(prov, dir, name) {
  if (!(await prov.stat(join(dir, name)))) return name;
  const i = name.lastIndexOf('.'), base = i > 0 ? name.slice(0, i) : name, ext = i > 0 ? name.slice(i) : '';
  const b = base.replace(/ \(\d+\)$/, '');
  for (let n = 2; n < 1000; n++) { const c = b + ' (' + n + ')' + ext; if (!(await prov.stat(join(dir, c)))) return c; }
  throw new Error('Não achei um nome livre para ' + name);
}
async function walk(prov, path, out) {
  for (const it of await prov.list(path)) { out.push(it); if (it.isDir) await walk(prov, it.path, out); }
  return out;
}
const abortErr = () => new DOMException('Operação cancelada.', 'AbortError');

// items: [{ path, name, isDir, size }]. resolveConflict(names[]) → 'replace' | 'keep' | 'skip'
export async function transfer({ items, src, dst, dstDir, move = false, onProgress, signal, resolveConflict }) {
  if (!dst.writable) throw new Error('O destino "' + dst.label + '" é só leitura.');
  if (move && !src.writable && !src.closable) throw new Error('"' + src.label + '" é só leitura: use Copiar.');
  const same = src === dst;
  for (const it of items) if (same && it.isDir && (dstDir === it.path || dstDir.startsWith(it.path + '/'))) throw new Error('Não dá para ' + (move ? 'mover' : 'copiar') + ' a pasta "' + it.name + '" para dentro dela mesma.');

  // conflitos de nome no destino
  const plan = [];
  const clash = [];
  for (const it of items) {
    const target = join(dstDir, it.name);
    if (same && target === it.path) { if (move) continue; plan.push({ it, name: await uniqueName(dst, dstDir, it.name) }); continue; }
    const ex = await dst.stat(target);
    plan.push({ it, name: it.name, exists: !!ex, exIsDir: ex && ex.isDir });
    if (ex) clash.push(it.name);
  }
  let policy = 'replace';
  if (clash.length) policy = resolveConflict ? await resolveConflict(clash) : 'keep';
  if (!policy) throw abortErr();

  // total de bytes (para a barra)
  let total = 0; const lists = new Map();
  for (const p of plan) {
    if (p.it.isDir) { const l = await walk(src, p.it.path, []); lists.set(p.it.path, l); total += l.reduce((s, x) => s + (x.isDir ? 0 : x.size || 0), 0); }
    else total += p.it.size || 0;
  }
  let done = 0; const tick = (n, label) => { done += n; if (onProgress) onProgress(done, total || 1, label); };
  const result = { copied: 0, skipped: 0 };

  const copyFile = async (path, to, label) => {
    if (signal && signal.aborted) throw abortErr();
    const s = await src.source(path); let sent = 0;
    await dst.writeFrom(to, s, n => { sent += n; tick(n, label); });
    if (sent < (s.size || 0)) tick(s.size - sent, label);
    result.copied++;
  };
  for (const p of plan) {
    if (signal && signal.aborted) throw abortErr();
    let name = p.name;
    if (p.exists) {
      if (policy === 'skip') { result.skipped++; tick(p.it.isDir ? 0 : p.it.size || 0); continue; }
      if (policy === 'keep') name = await uniqueName(dst, dstDir, name);
      else if (p.exIsDir !== p.it.isDir || p.it.isDir) await dst.remove(join(dstDir, name));
    }
    const to = join(dstDir, name);
    // mover dentro do mesmo lugar: rápido, sem copiar bytes
    if (move && same && dst.moveTo) {
      if (p.exists && policy === 'replace' && !p.it.isDir) await dst.remove(to);
      if (await dst.moveTo(p.it.path, dstDir, name)) { tick(p.it.isDir ? lists.get(p.it.path).reduce((s, x) => s + (x.isDir ? 0 : x.size || 0), 0) : p.it.size || 0); result.copied++; continue; }
    }
    if (p.it.isDir) {
      await dst.mkdir(to);
      for (const c of lists.get(p.it.path)) {
        const rel = c.path.slice(p.it.path.length + 1), cto = join(to, rel);
        if (c.isDir) await dst.mkdir(cto); else await copyFile(c.path, cto, c.name);
      }
    } else await copyFile(p.it.path, to, p.it.name);
    if (move) await src.remove(p.it.path);
  }
  return result;
}

export async function removeAll(prov, items, signal) {
  for (const it of items) { if (signal && signal.aborted) throw abortErr(); await prov.remove(it.path); }
}

export async function renameItem(prov, it, newName) {
  const err = validName(newName); if (err) throw new Error(err);
  newName = newName.trim(); if (newName === it.name) return;
  const dir = dirName(it.path);
  const ex = await prov.stat(join(dir, newName));
  if (ex && newName.toLowerCase() !== it.name.toLowerCase()) throw new Error('Já existe "' + newName + '" nesta pasta.');
  if (prov.moveTo && await prov.moveTo(it.path, dir, newName)) return;
  // sem move nativo: copia com o novo nome e só então apaga o antigo
  const to = join(dir, newName);
  if (it.isDir) {
    const list = await walk(prov, it.path, []);
    await prov.mkdir(to);
    for (const c of list) { const cto = join(to, c.path.slice(it.path.length + 1)); if (c.isDir) await prov.mkdir(cto); else await prov.writeFrom(cto, await prov.source(c.path)); }
  } else await prov.writeFrom(to, await prov.source(it.path));
  await prov.remove(it.path);
}
