// Testes do gravador ZIP, das alterações pendentes no .tme e das operações. Rodar: node tests/write.test.mjs
import { buildZip, openZip, verifyEntry } from '../core/zip.js';
import { writeZip, memorySink } from '../core/zipwrite.js';
import { openArchive } from '../vfs/archive.js';
import { transfer, renameItem, removeAll, uniqueName } from '../vfs/ops.js';

let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ✓ ' : '  ✗ ') + msg); if (!c) fails++; };
const enc = s => new TextEncoder().encode(s);
const mk = (name, data, method = 8) => ({ name, isDir: false, size: data.length, mtimeMs: Date.now(), method, attr: 0x20, ntfs: true, getBlob: async () => new Blob([data]) });
const dir = name => ({ name, isDir: true, size: 0, mtimeMs: Date.now(), method: 0, attr: 0x10, ntfs: true });
const big = new Uint8Array(5 * 1048576); for (let i = 0; i < big.length; i++) big[i] = (i * 13 + (i >> 11)) & 255;
const src = [dir('pkg/'), mk('pkg/option.tmc', enc('<[file][][]\n  <[string8][Type][repaint]>\n>\n'), 0), mk('pkg/tex/body.ttx', big), mk('pkg/tex/wing.ttx', big.subarray(0, 70000)), mk('pkg/readme.txt', enc('olá'))];
const orig = new File([await buildZip(src, src)], 'orig.tme');

async function allOk(blob) { const z = await openZip(blob); let bad = 0; for (const e of z.entries) if (!e.isDir && !(await verifyEntry(blob, e)).ok) bad++; return { z, bad }; }
async function text(arc, p) { return new TextDecoder().decode(await (await arc.getBlob(p)).arrayBuffer()); }

console.log('Gravador ZIP em fluxo');
{
  const arc = await openArchive(orig);
  const sink = memorySink(); await writeZip(sink, arc.saveItems());
  const out = sink.blob(), { z, bad } = await allOk(out);
  ok(z.entries.length === 5 && !bad, 'regravar sem alterações: 5 entradas, todos os CRC conferem');
  const a = (await openZip(orig)).entries.find(e => e.name === 'pkg/tex/body.ttx'), b = z.entries.find(e => e.name === 'pkg/tex/body.ttx');
  ok(a.csize === b.csize && a.crc === b.crc, 'entrada intacta copiada sem recomprimir (mesmo tamanho comprimido e CRC)');
  ok(z.entries.find(e => e.name === 'pkg/option.tmc').method === 0, 'método original preservado (stored)');
  ok(!!z.entries.find(e => e.name === 'pkg/tex/body.ttx').ntfs, 'datas NTFS preservadas');
}
console.log('Alterações pendentes no .tme');
{
  const arc = await openArchive(orig);
  await arc.writeFrom('pkg/option.tmc', { blob: new Blob([enc('<[file][][]>\n')]) });
  await arc.mkdir('pkg/sounds');
  await arc.writeFrom('pkg/sounds/novo.wav', { blob: new Blob([big.subarray(0, 1000)]) });
  await arc.moveTo('pkg/readme.txt', 'pkg/sounds', 'leia.txt');
  await arc.remove('pkg/tex/wing.ttx');
  ok(arc.dirty && arc.changeCount === 5, 'contador de alterações = 5');
  ok((await arc.list('pkg/tex')).length === 1, 'removido some da lista');
  ok(await text(arc, 'pkg/sounds/leia.txt') === 'olá', 'renomeado/movido mantém o conteúdo');
  ok((await arc.list('pkg/sounds')).find(i => i.name === 'novo.wav').changed, 'item novo marcado como alterado');
  let threw = false; try { await arc.moveTo('pkg', 'pkg/tex', 'x'); } catch (_) { threw = true; } ok(threw, 'impede mover pasta para dentro dela mesma');
  const sink = memorySink(); await writeZip(sink, arc.saveItems());
  const out = new File([sink.blob()], 'out.tme'), { z, bad } = await allOk(out);
  ok(!bad, 'novo .tme: todos os CRC conferem');
  const names = z.entries.map(e => e.name).sort();
  ok(JSON.stringify(names) === JSON.stringify(['pkg/', 'pkg/option.tmc', 'pkg/sounds/', 'pkg/sounds/leia.txt', 'pkg/sounds/novo.wav', 'pkg/tex/body.ttx']), 'novo .tme tem exatamente as entradas esperadas');
  const re = await openArchive(out);
  ok(await text(re, 'pkg/option.tmc') === '<[file][][]>\n', 'texto editado gravado');
  ok(z.entries.find(e => e.name === 'pkg/option.tmc').method === 0, 'substituído mantém o método do original');
  ok((await openArchive(orig)).changeCount === 0 && (await allOk(orig)).bad === 0, 'original intacto');
  arc.discard(); ok(!arc.dirty && (await arc.list('pkg/tex')).length === 2, 'descartar volta ao original');
}
console.log('Arquivo grande (duas passadas, > 32 MB)');
{
  const huge = new Uint8Array(40 * 1048576); for (let i = 0; i < huge.length; i += 4096) huge[i] = i & 255;
  const sink = memorySink(); await writeZip(sink, [{ name: 'g.bin', isDir: false, mtime: new Date(), src: { kind: 'blob', blob: new Blob([huge]) } }]);
  const { z, bad } = await allOk(sink.blob()); ok(!bad && z.entries[0].usize === huge.length && z.entries[0].csize < huge.length / 10, '40 MB comprimido em fluxo, CRC confere');
}
console.log('Copiar/mover entre .tme e pastas');
{
  const a = await openArchive(orig), bx = [mk('x.txt', enc('x'))], b = await openArchive(new File([await buildZip(bx, bx)], 'b.tme'));
  const items = (await a.list('pkg')).filter(i => i.name === 'tex');
  await transfer({ items, src: a, dst: b, dstDir: '' });
  ok((await b.list('tex')).length === 2, 'pasta copiada de um .tme para outro');
  ok((await b.source('tex/body.ttx')).entry, 'cópia entre .tme sem recomprimir (bytes originais)');
  const r = await transfer({ items, src: a, dst: b, dstDir: '', resolveConflict: async () => 'keep' });
  ok((await b.list('')).some(i => i.name === 'tex (2)'), 'conflito "manter os dois" cria "tex (2)"');
  await transfer({ items: (await b.list('')).filter(i => i.name === 'x.txt'), src: b, dst: b, dstDir: 'tex', move: true });
  ok((await b.list('tex')).some(i => i.name === 'x.txt') && !(await b.list('')).some(i => i.name === 'x.txt'), 'mover dentro do mesmo .tme');
  await renameItem(b, (await b.list('')).find(i => i.name === 'tex'), 'texturas');
  ok((await b.list('')).some(i => i.name === 'texturas'), 'renomear pasta');
  await removeAll(b, (await b.list('')).filter(i => i.name === 'tex (2)'));
  ok(!(await b.list('')).some(i => i.name === 'tex (2)'), 'excluir');
  ok(await uniqueName(b, '', 'texturas') === 'texturas (2)', 'nome único');
  const sink = memorySink(); await writeZip(sink, b.saveItems()); ok((await allOk(sink.blob())).bad === 0, 'resultado grava e confere');
  ok(r.copied >= 1, 'resultado da transferência');
}
console.log(fails ? fails + ' falha(s)' : 'Tudo certo.');
process.exit(fails ? 1 : 0);
