// Testes de texto (.tmc/.tmd) e DDS. Rodar: node tests/text-dds.test.mjs
import { decodeText, encodeText, validateTmc, looksBinary, lineStart } from '../core/text.js';
import { decodeDDS, ddsInfo } from '../core/dds.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

console.log('Texto');
{
  const crlf = new TextEncoder().encode('<[file][][]\r\n  <[string8][Type][repaint]>\r\n>\r\n');
  const d = decodeText(crlf); ok(d.eol === '\r\n' && !d.text.includes('\r'), 'detecta CRLF e normaliza');
  ok(eq(encodeText(d.text, d), crlf), 'regrava idêntico (CRLF)');
  const lat = new Uint8Array([0x63, 0x61, 0x66, 0xE9, 0x0A]); const dl = decodeText(lat);
  ok(dl.encoding === 'windows-1252' && dl.text === 'café\n', 'detecta Windows-1252');
  ok(eq(encodeText(dl.text, dl), lat), 'regrava idêntico (Windows-1252)');
  let t = false; try { encodeText('€ 漢', dl); } catch (_) { t = true; } ok(t, 'avisa caractere impossível na codificação original');
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF, 0x41]); const db = decodeText(bom); ok(db.bom && eq(encodeText(db.text, db), bom), 'preserva BOM');
  ok(looksBinary(new Uint8Array([1, 0, 2])) && !looksBinary(crlf), 'detecta binário');
  ok(lineStart('a\nbb\nccc', 3) === 5, 'início de linha');
}
console.log('Validação .tmc/.tmd');
{
  const good = '<[file][][]\n  <[list_tmsimulator_controls][Controls][]\n    <[string8][Name][a > b]>\n  >\n>\n';
  const v = validateTmc(good); ok(v.ok && v.tags === 3 && v.maxDepth === 3, 'arquivo correto: 3 tags, profundidade 3 (">" dentro de [] ignorado)');
  const bad1 = validateTmc('<[file][][]\n  <[string8][Type][repaint]\n>\n'); ok(!bad1.ok && bad1.errors[0].line === 1, '"<" sem fechar aponta a linha 1');
  const bad2 = validateTmc('<[file][][]>\n>\n'); ok(!bad2.ok && bad2.errors[0].line === 2, '">" sobrando aponta a linha 2');
  const bad3 = validateTmc('<[file][x][]>\n<[a][b>\n'); ok(!bad3.ok, 'colchete sem fechar');
}
console.log('DDS');
{
  const hdr = (w, h, four, flags = 4, bits = 0, masks = [0, 0, 0, 0]) => { const b = new Uint8Array(128), dv = new DataView(b.buffer); dv.setUint32(0, 0x20534444, true); dv.setUint32(4, 124, true); dv.setUint32(12, h, true); dv.setUint32(16, w, true); dv.setUint32(28, 1, true); dv.setUint32(76, 32, true); dv.setUint32(80, flags, true); if (four) for (let i = 0; i < 4; i++) b[84 + i] = four.charCodeAt(i); dv.setUint32(88, bits, true); masks.forEach((m, i) => dv.setUint32(92 + i * 4, m, true)); return b; };
  const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  // DXT1: c0 vermelho, c1 azul; índices: linha 0 = 0, linha 1 = 1
  const d1 = decodeDDS(cat(hdr(4, 4, 'DXT1'), new Uint8Array([0x00, 0xF8, 0x1F, 0x00, 0x00, 0x55, 0x00, 0x00])));
  ok(d1.format === 'DXT1' && d1.rgba[0] === 255 && d1.rgba[2] === 0 && d1.rgba[16 + 2] === 255 && d1.rgba[16] === 0, 'DXT1: vermelho em cima, azul na linha 2');
  // DXT5: alpha a0=255 a1=0, todos índice 1 (=0) ; cor vermelha
  const ab = new Uint8Array(8); ab[0] = 255; ab[1] = 0; let bits = 0n; for (let i = 0; i < 16; i++) bits |= 1n << BigInt(3 * i); for (let k = 0; k < 6; k++) ab[2 + k] = Number((bits >> BigInt(8 * k)) & 255n);
  const d5 = decodeDDS(cat(hdr(4, 4, 'DXT5'), ab, new Uint8Array([0x00, 0xF8, 0x1F, 0x00, 0, 0, 0, 0])));
  ok(d5.rgba[0] === 255 && d5.rgba[3] === 0, 'DXT5: cor e alfa');
  const raw = decodeDDS(cat(hdr(1, 1, null, 0x41, 32, [0xFF0000, 0xFF00, 0xFF, 0xFF000000]), new Uint8Array([10, 20, 30, 40])));
  ok(raw.rgba[0] === 30 && raw.rgba[1] === 20 && raw.rgba[2] === 10 && raw.rgba[3] === 40, 'sem compressão BGRA 32 bits');
  ok(ddsInfo(cat(hdr(8, 8, 'ATI2'), new Uint8Array(64))).format.startsWith('FourCC'), 'formato desconhecido é informado, não inventado');
  let t = false; try { decodeDDS(new Uint8Array(200)); } catch (_) { t = true; } ok(t, 'rejeita o que não é DDS');
}
console.log(fails ? fails + ' falha(s)' : 'Tudo certo.'); process.exit(fails ? 1 : 0);
