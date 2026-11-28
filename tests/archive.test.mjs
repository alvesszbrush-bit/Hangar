// Teste da lógica de "abrir .tme como pasta". Rodar: node tests/archive.test.mjs [caminho/para/arquivo.tme]
import { buildZip } from '../core/zip.js';
import { openArchive, buildTree } from '../vfs/archive.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ✓ ' : '  ✗ ') + msg); if (!c) fails++; };

const mk = (name, data, method = 8) => ({ name, isDir: false, size: data.length, mtimeMs: Date.now(), method, attr: 0x20, ntfs: true, getBlob: async () => new Blob([data]) });
const dir = name => ({ name, isDir: true, size: 0, mtimeMs: Date.now(), method: 0, attr: 0x10, ntfs: true });
const big = new Uint8Array(3 * 1048576); for (let i = 0; i < big.length; i++) big[i] = (i * 31 + (i >> 9)) & 255;
const items = [
  dir('aircraft/'), mk('aircraft/a321xlr/option.tmc', new TextEncoder().encode('<[file][][]>\n'), 0),
  mk('aircraft/a321xlr/textures/body.ttx', big), mk('aircraft/a321xlr/textures/Wing 2.ttx', big.subarray(0, 4096)),
  mk('aircraft/a321xlr/textures/wing 10.ttx', big.subarray(0, 100)), mk('readme.txt', new TextEncoder().encode('oi')),
];
console.log('ZIP sintético');
const blob = await buildZip(items, items);
const arc = await openArchive(new File([blob], 'teste.tme'));
const root = await arc.list('');
ok(root.length === 2 && root.some(i => i.name === 'aircraft' && i.isDir) && root.some(i => i.name === 'readme.txt'), 'raiz tem aircraft/ e readme.txt');
const tex = await arc.list('aircraft/a321xlr/textures');
ok(tex.length === 3, 'pasta textures tem 3 arquivos');
ok((await arc.list('aircraft/a321xlr')).find(i => i.name === 'textures').count === 3, 'contagem de itens da pasta');
const r = await arc.verify('aircraft/a321xlr/textures/body.ttx');
ok(r.ok && r.size === big.length, 'CRC-32 confere no arquivo comprimido de 3 MB');
ok((await arc.verify('aircraft/a321xlr/option.tmc')).ok, 'CRC-32 confere no arquivo sem compressão');
const info = await arc.info('aircraft/a321xlr/textures/body.ttx');
ok(info.some(([k, v]) => k === 'Compressão' && /Deflate/.test(v)), 'propriedades mostram a compressão');
let threw = false; try { await arc.list('nao/existe'); } catch (_) { threw = true; } ok(threw, 'caminho inexistente gera erro claro');

console.log('Pastas implícitas e barras invertidas');
const t = buildTree([{ name: 'a\\b\\c.txt', isDir: false, usize: 5 }, { name: 'a/d/', isDir: true }, { name: 'x.txt', isDir: false, usize: 1 }]);
ok(t.children.get('a').children.get('b').children.get('c.txt').size === 5, 'a\\b\\c.txt vira a/b/c.txt');
ok(t.children.get('a').children.get('d').isDir, 'pasta explícita vazia aparece');
ok(t.size === 6 && t.files === 2, 'totais da raiz');

const real = process.argv[2];
if (real) {
  console.log('Arquivo real: ' + real);
  const f = new File([readFileSync(real)], real.split('/').pop());
  const t0 = performance.now(); const a = await openArchive(f);
  ok(true, 'diretório lido em ' + (performance.now() - t0).toFixed(0) + ' ms · ' + a.zip.count + ' entradas');
  const all = []; const walk = async p => { for (const i of await a.list(p)) i.isDir ? await walk(i.path) : all.push(i); }; await walk('');
  let bad = 0; for (const i of all) if (!(await a.verify(i.path)).ok) bad++;
  ok(!bad, all.length + ' arquivos verificados, ' + bad + ' com CRC divergente');
}
console.log(fails ? fails + ' falha(s)' : 'Tudo certo.');
process.exit(fails ? 1 : 0);
