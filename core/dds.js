// Leitor de .dds: decodifica o primeiro nível (mip 0) para RGBA.
// Suporta DXT1 (BC1), DXT3 (BC2), DXT5 (BC3) e sem compressão de 24/32 bits (incl. DX10 com esses formatos).

const FOURCC = s => s.charCodeAt(0) | (s.charCodeAt(1) << 8) | (s.charCodeAt(2) << 16) | (s.charCodeAt(3) << 24);
const DXGI = { 71: 'DXT1', 72: 'DXT1', 74: 'DXT3', 75: 'DXT3', 77: 'DXT5', 78: 'DXT5', 28: 'RGBA8', 29: 'RGBA8', 87: 'BGRA8', 91: 'BGRA8', 88: 'BGRX8' };

export function ddsInfo(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 128 || dv.getUint32(0, true) !== 0x20534444) throw new Error('Não é um arquivo DDS (assinatura "DDS " ausente).');
  const height = dv.getUint32(12, true), width = dv.getUint32(16, true), mips = Math.max(1, dv.getUint32(28, true));
  const pfFlags = dv.getUint32(80, true), four = dv.getUint32(84, true), bits = dv.getUint32(88, true);
  const masks = [92, 96, 100, 104].map(o => dv.getUint32(o, true));
  let format = null, offset = 128;
  if (pfFlags & 4) {
    if (four === FOURCC('DXT1')) format = 'DXT1'; else if (four === FOURCC('DXT3')) format = 'DXT3'; else if (four === FOURCC('DXT5')) format = 'DXT5';
    else if (four === FOURCC('DX10')) { const g = dv.getUint32(128, true); format = DXGI[g] || 'DXGI ' + g; offset = 148; }
    else format = 'FourCC ' + String.fromCharCode(four & 255, (four >> 8) & 255, (four >> 16) & 255, (four >> 24) & 255);
  } else if (pfFlags & 0x40) format = bits === 32 ? 'RGB32' : bits === 24 ? 'RGB24' : 'RGB' + bits;
  return { width, height, mips, format, offset, bits, masks, pfFlags };
}

function c565(c) { return [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0]; }
function colorBlock(u8, o, out, w, x0, y0, h, mode, alpha) {
  const a = u8[o] | (u8[o + 1] << 8), b = u8[o + 2] | (u8[o + 3] << 8), ca = c565(a), cb = c565(b), pal = [ca.concat(255), cb.concat(255)];
  if (a > b || mode !== 'DXT1') { pal.push([0, 1, 2].map(k => (2 * ca[k] + cb[k]) / 3 | 0).concat(255), [0, 1, 2].map(k => (ca[k] + 2 * cb[k]) / 3 | 0).concat(255)); }
  else { pal.push([0, 1, 2].map(k => (ca[k] + cb[k]) / 2 | 0).concat(255), [0, 0, 0, 0]); }
  const bitsv = u8[o + 4] | (u8[o + 5] << 8) | (u8[o + 6] << 16) | (u8[o + 7] << 24);
  for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) {
    const x = x0 + px, y = y0 + py; if (x >= w || y >= h) continue;
    const i = py * 4 + px, p = pal[(bitsv >>> (2 * i)) & 3], d = (y * w + x) * 4;
    out[d] = p[0]; out[d + 1] = p[1]; out[d + 2] = p[2]; out[d + 3] = alpha ? alpha[i] : p[3];
  }
}
function alphaDXT3(u8, o) { const a = new Uint8Array(16); for (let i = 0; i < 16; i++) a[i] = ((u8[o + (i >> 1)] >> ((i & 1) * 4)) & 15) * 17; return a; }
function alphaDXT5(u8, o) {
  const a0 = u8[o], a1 = u8[o + 1], pal = [a0, a1];
  if (a0 > a1) for (let i = 1; i < 7; i++) pal.push(((7 - i) * a0 + i * a1) / 7 | 0);
  else { for (let i = 1; i < 5; i++) pal.push(((5 - i) * a0 + i * a1) / 5 | 0); pal.push(0, 255); }
  const a = new Uint8Array(16); let bits = 0n; for (let k = 0; k < 6; k++) bits |= BigInt(u8[o + 2 + k]) << BigInt(8 * k);
  for (let i = 0; i < 16; i++) a[i] = pal[Number((bits >> BigInt(3 * i)) & 7n)];
  return a;
}

export function decodeDDS(u8, maxPixels = 16384 * 16384) {
  const inf = ddsInfo(u8), { width: w, height: h, format } = inf;
  if (!w || !h || w * h > maxPixels) throw new Error('Dimensões inválidas ou grandes demais: ' + w + '×' + h);
  const out = new Uint8ClampedArray(w * h * 4); let o = inf.offset;
  if (format === 'DXT1' || format === 'DXT3' || format === 'DXT5') {
    const bs = format === 'DXT1' ? 8 : 16, need = Math.ceil(w / 4) * Math.ceil(h / 4) * bs;
    if (u8.length < o + need) throw new Error('Arquivo DDS truncado.');
    for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
      let alpha = null;
      if (format === 'DXT3') alpha = alphaDXT3(u8, o); else if (format === 'DXT5') alpha = alphaDXT5(u8, o);
      colorBlock(u8, o + (bs - 8), out, w, bx, by, h, format, alpha); o += bs;
    }
  } else if (format === 'RGBA8' || format === 'BGRA8' || format === 'BGRX8') {
    if (u8.length < o + w * h * 4) throw new Error('Arquivo DDS truncado.');
    for (let i = 0; i < w * h; i++, o += 4) { const d = i * 4; if (format === 'RGBA8') { out[d] = u8[o]; out[d + 1] = u8[o + 1]; out[d + 2] = u8[o + 2]; } else { out[d] = u8[o + 2]; out[d + 1] = u8[o + 1]; out[d + 2] = u8[o]; } out[d + 3] = format === 'BGRX8' ? 255 : u8[o + 3]; }
  } else if (format === 'RGB32' || format === 'RGB24') {
    const bpp = format === 'RGB32' ? 4 : 3; if (u8.length < o + w * h * bpp) throw new Error('Arquivo DDS truncado.');
    const sh = m => { if (!m) return [0, 0]; let s = 0; while (!((m >>> s) & 1)) s++; let n = 0; while ((m >>> (s + n)) & 1) n++; return [s, (1 << n) - 1]; };
    const [rm, gm, bm, am] = inf.masks, R = sh(rm), G = sh(gm), B = sh(bm), A = sh(am), hasA = !!(inf.pfFlags & 1) && am;
    for (let i = 0; i < w * h; i++, o += bpp) {
      const v = bpp === 4 ? (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0 : u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16);
      const d = i * 4, f = (m, S) => S[1] ? (((v & m) >>> S[0]) * 255 / S[1]) | 0 : 0;
      out[d] = f(rm, R); out[d + 1] = f(gm, G); out[d + 2] = f(bm, B); out[d + 3] = hasA ? f(am, A) : 255;
    }
  } else throw new Error('Formato DDS ainda não suportado: ' + format);
  return { ...inf, rgba: out };
}
