// Texto: decodificar/codificar preservando codificação e quebras de linha; validar .tmc/.tmd do Aerofly.

const L1 = (() => { try { const d = new TextDecoder('windows-1252'); const map = new Map(); const bytes = new Uint8Array(256).map((_, i) => i); const s = d.decode(bytes); for (let i = 0; i < 256; i++) map.set(s[i], i); return { d, map }; } catch (_) { return null; } })();

export function looksBinary(u8) { const n = Math.min(u8.length, 8192); for (let i = 0; i < n; i++) if (u8[i] === 0) return true; return false; }

export function decodeText(u8) {
  let bom = false, body = u8;
  if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) { bom = true; body = u8.subarray(3); }
  let text, encoding = 'utf-8';
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(body); }
  catch (_) { if (!L1) throw new Error('Codificação de texto não reconhecida.'); text = L1.d.decode(body); encoding = 'windows-1252'; }
  const crlf = (text.match(/\r\n/g) || []).length, lf = (text.match(/(^|[^\r])\n/g) || []).length;
  const eol = crlf > lf ? '\r\n' : '\n';
  return { text: text.replace(/\r\n/g, '\n'), encoding, bom, eol };
}

export function encodeText(text, meta = { encoding: 'utf-8', bom: false, eol: '\n' }) {
  if (meta.eol === '\r\n') text = text.replace(/\r?\n/g, '\r\n');
  if (meta.encoding === 'windows-1252' && L1) {
    const out = new Uint8Array(text.length), bad = new Set();
    for (let i = 0; i < text.length; i++) { const b = L1.map.get(text[i]); if (b == null) { bad.add(text[i]); out[i] = 63; } else out[i] = b; }
    if (bad.size) throw new Error('Estes caracteres não existem na codificação original (Windows-1252): ' + [...bad].slice(0, 10).join(' '));
    return out;
  }
  const u = new TextEncoder().encode(text);
  if (!meta.bom) return u;
  const o = new Uint8Array(u.length + 3); o.set([0xEF, 0xBB, 0xBF]); o.set(u, 3); return o;
}

// Validação estrutural de .tmc/.tmd: cada "<" fecha com ">", e cada "[" fecha com "]" na mesma linha.
export function validateTmc(text) {
  const errors = [], warnings = [], stack = [];
  let line = 1, col = 0, inBr = false, brLine = 0, brCol = 0, tags = 0, maxDepth = 0;
  const err = (l, c, m) => { if (errors.length < 30) errors.push({ line: l, col: c, msg: m }); };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') { if (inBr && brLine === line) warnings.push({ line, col: brCol, msg: 'Colchete "[" aberto continua na linha seguinte.' }); line++; col = 0; continue; }
    col++;
    if (inBr) { if (ch === ']') inBr = false; continue; }
    if (ch === '[') { inBr = true; brLine = line; brCol = col; }
    else if (ch === ']') err(line, col, '"]" sem "[" correspondente.');
    else if (ch === '<') { stack.push({ line, col }); tags++; if (stack.length > maxDepth) maxDepth = stack.length; }
    else if (ch === '>') { if (!stack.length) err(line, col, '">" sem "<" correspondente.'); else stack.pop(); }
  }
  if (inBr) err(brLine, brCol, 'Colchete "[" nunca foi fechado.');
  for (const s of stack.slice(-5).reverse()) err(s.line, s.col, '"<" aberto aqui nunca foi fechado.');
  errors.sort((a, b) => a.line - b.line || a.col - b.col);
  return { ok: !errors.length, errors, warnings: warnings.slice(0, 30), tags, maxDepth, lines: line };
}

// Posição (índice no texto) do início de uma linha.
export function lineStart(text, n) { let i = 0; for (let l = 1; l < n; l++) { const j = text.indexOf('\n', i); if (j < 0) return text.length; i = j + 1; } return i; }
