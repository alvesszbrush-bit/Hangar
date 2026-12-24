// Alv Preview: RGBA → Aerofly FS .ttx (plain container, ETC2 RGBA + EAC alpha, full mip chain).
// Written for this site from the public ETC2/EAC specification (Khronos) and the documented TTX layout.
(() => {
const MOD = [[2, 8, -2, -8], [5, 17, -5, -17], [9, 29, -9, -29], [13, 42, -13, -42], [18, 60, -18, -60], [24, 80, -24, -80], [33, 106, -33, -106], [47, 183, -47, -183]];
const EAC = [[-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12],
  [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10],
  [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9],
  [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8]];
const H = s => Uint8Array.from(s.match(/../g).map(x => parseInt(x, 16)));
const T_STR = H('626e73bd8c7628a4'), T_I32 = H('a223d13e723446c3'), T_LIST = H('9e76560202020202');
const N_OUTER = H('c3e386cb206d5fec'), N_NEST = H('ce25086b845bd426'), N_TYPE = H('7760d7aaef9e7abb'), N_TARGET = H('3843ed38abf750ef');
const N_W = H('8d2fb0411a10b566'), N_H = H('c6ef1dc0d6753c0b'), N_LAYERS = H('9e6f762f839d2bf2'), N_MIPS = H('51af1172e6fd50f9'), N_PIX = H('7fc676a557237c3d');
const MAGIC = H('a697e9acf9fcc17c');

// pixel k of a block (k = x*4+y, the ETC index order)
const blk = new Int32Array(64), wt = new Float32Array(16);
function gather(src, w, h, bx, by) {
  let opaque = 0, anyA = 0;
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
    const px = Math.min(w - 1, bx + x), py = Math.min(h - 1, by + y), i = (py * w + px) * 4, k = x * 4 + y;
    blk[k * 4] = src[i]; blk[k * 4 + 1] = src[i + 1]; blk[k * 4 + 2] = src[i + 2]; blk[k * 4 + 3] = src[i + 3];
    wt[k] = src[i + 3] > 0 ? 1 : 0; if (src[i + 3] > 0) anyA++; if (src[i + 3] === 255) opaque++;
  }
  return anyA;
}
const SUB = [[[], []], [[], []]];          // [flip][sub] -> pixel list
for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const k = x * 4 + y; SUB[0][x < 2 ? 0 : 1].push(k); SUB[1][y < 2 ? 0 : 1].push(k) }
const x4 = c => (c << 4) | c, x5 = c => (c << 3) | (c >> 2);
// best table + indices for one sub-block with base colour (r,g,b); returns error, writes idx
function fit(list, r, g, b, idx) {
  let best = 1e30, bt = 0;
  const tmp = new Int8Array(8);
  for (let t = 0; t < 8; t++) {
    const m = MOD[t]; let e = 0;
    for (let j = 0; j < 8; j++) {
      const k = list[j]; if (!wt[k]) { tmp[j] = 0; continue }
      const pr = blk[k * 4], pg = blk[k * 4 + 1], pb = blk[k * 4 + 2]; let be = 1e30, bi = 0;
      for (let s = 0; s < 4; s++) {
        const d = m[s], cr = Math.min(255, Math.max(0, r + d)) - pr, cg = Math.min(255, Math.max(0, g + d)) - pg, cb = Math.min(255, Math.max(0, b + d)) - pb;
        const q = cr * cr * 0.299 + cg * cg * 0.587 + cb * cb * 0.114; if (q < be) { be = q; bi = s }
      }
      tmp[j] = bi; e += be; if (e >= best) break;
    }
    if (e < best) { best = e; bt = t; idx.set(tmp) }
  }
  return [best, bt];
}
function mean(list) {
  let r = 0, g = 0, b = 0, n = 0;
  for (const k of list) if (wt[k]) { r += blk[k * 4]; g += blk[k * 4 + 1]; b += blk[k * 4 + 2]; n++ }
  return n ? [r / n, g / n, b / n] : [0, 0, 0];
}
const i0 = new Int8Array(8), i1 = new Int8Array(8), b0 = new Int8Array(8), b1 = new Int8Array(8);
function colorBlock(out, o) {
  let best = 1e30, word = null;
  for (let flip = 0; flip < 2; flip++) {
    const L0 = SUB[flip][0], L1 = SUB[flip][1], m0 = mean(L0), m1 = mean(L1);
    // differential (5-bit + 3-bit delta) when the two halves are close, else individual (4-bit)
    const q0 = m0.map(c => Math.round(c * 31 / 255)), q1 = m1.map(c => Math.round(c * 31 / 255));
    const dd = q1.map((c, i) => c - q0[i]);
    const tries = [];
    if (dd.every(d => d >= -4 && d <= 3)) tries.push(1);
    tries.push(0);
    for (const diff of tries) {
      let c0, c1;
      if (diff) { c0 = q0.map(x5); c1 = q1.map(x5) } else { c0 = m0.map(c => x4(Math.round(c * 15 / 255))); c1 = m1.map(c => x4(Math.round(c * 15 / 255))) }
      const [e0, t0] = fit(L0, c0[0], c0[1], c0[2], b0); if (e0 >= best) continue;
      const [e1, t1] = fit(L1, c1[0], c1[1], c1[2], b1);
      if (e0 + e1 < best) {
        best = e0 + e1; i0.set(b0); i1.set(b1);
        let hi;
        if (diff) hi = ((q0[0] << 27) | ((dd[0] & 7) << 24) | (q0[1] << 19) | ((dd[1] & 7) << 16) | (q0[2] << 11) | ((dd[2] & 7) << 8)) >>> 0;
        else { const a = m0.map(c => Math.round(c * 15 / 255)), z = m1.map(c => Math.round(c * 15 / 255)); hi = ((a[0] << 28) | (z[0] << 24) | (a[1] << 20) | (z[1] << 16) | (a[2] << 12) | (z[2] << 8)) >>> 0 }
        hi = (hi | (t0 << 5) | (t1 << 2) | (diff << 1) | flip) >>> 0;
        let msb = 0, lsb = 0;
        L0.forEach((k, j) => { const v = i0[j]; msb |= (v >> 1) << k; lsb |= (v & 1) << k });
        L1.forEach((k, j) => { const v = i1[j]; msb |= (v >> 1) << k; lsb |= (v & 1) << k });
        word = [hi, ((msb << 16) | lsb) >>> 0];
      }
    }
  }
  const dv = new DataView(out.buffer, out.byteOffset);
  dv.setUint32(o, word[0], false); dv.setUint32(o + 4, word[1], false);
}
function alphaBlock(out, o) {
  const dv = new DataView(out.buffer, out.byteOffset);
  let mn = 255, mx = 0;
  for (let k = 0; k < 16; k++) { const a = blk[k * 4 + 3]; if (a < mn) mn = a; if (a > mx) mx = a }
  if (mn === mx) { dv.setUint32(o, (mn << 24) >>> 0, false); dv.setUint32(o + 4, 0, false); return }   // multiplier 0: every pixel = base
  let best = 1e30, bw = null;
  const base0 = (mn + mx) >> 1;
  for (let t = 0; t < 16; t++) {
    const m = EAC[t], span = m[7] - m[3];
    const mul0 = Math.max(1, Math.min(15, Math.round((mx - mn) / span)));
    for (let mul = Math.max(1, mul0 - 1); mul <= Math.min(15, mul0 + 1); mul++)
      for (let db = -4; db <= 4; db += 2) {
        const base = Math.max(0, Math.min(255, base0 + db)); let e = 0; const id = [];
        for (let k = 0; k < 16; k++) {
          const a = blk[k * 4 + 3]; let be = 1e9, bi = 0;
          for (let s = 0; s < 8; s++) { const v = Math.max(0, Math.min(255, base + m[s] * mul)) - a, q = v * v; if (q < be) { be = q; bi = s } }
          id.push(bi); e += be; if (e >= best) break;
        }
        if (e < best) { best = e; bw = [base, mul, t, id] }
      }
  }
  const [base, mul, t, id] = bw;
  // 48 bits of indices, pixel 0 first (highest)
  let hiIdx = 0, loIdx = 0;
  for (let k = 0; k < 16; k++) { const bitpos = 45 - k * 3; if (bitpos >= 32) hiIdx |= id[k] << (bitpos - 32); else if (bitpos > 29) { hiIdx |= id[k] >> (32 - bitpos); loIdx |= (id[k] << bitpos) >>> 0 } else loIdx |= (id[k] << bitpos) >>> 0 }
  dv.setUint32(o, ((base << 24) | (mul << 20) | (t << 16) | (hiIdx & 0xffff)) >>> 0, false); dv.setUint32(o + 4, loIdx >>> 0, false);
}
function down(src, w, h) {
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), o = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const i = (Math.min(h - 1, y * 2 + dy) * w + Math.min(w - 1, x * 2 + dx)) * 4, al = src[i + 3];
      r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al; a += al;
    }
    const j = (y * nw + x) * 4; if (a) { o[j] = r / a; o[j + 1] = g / a; o[j + 2] = b / a } o[j + 3] = (a + 2) / 4;
  }
  return o;
}
async function encodeLevel(src, w, h, out, off, tick) {
  const bw = (w + 3) >> 2, bh = (h + 3) >> 2;
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const o = off + (by * bw + bx) * 16;
      if (!gather(src, w, h, bx * 4, by * 4)) continue;    // fully transparent: all zeros = alpha 0
      alphaBlock(out, o); colorBlock(out, o + 8);
    }
    if ((by & 15) === 15) await tick(by / bh);
  }
  return bw * bh * 16;
}
const u64 = (dv, o, v) => { dv.setUint32(o, v >>> 0, true); dv.setUint32(o + 4, Math.floor(v / 4294967296), true) };
function chunk(type, name, payload, size, hs) {
  size = size ?? 32 + payload.length; hs = hs ?? size;
  const b = new Uint8Array(Math.max(size, hs)); b.set(type); b.set(name, 8);
  const dv = new DataView(b.buffer); u64(dv, 16, size); u64(dv, 24, hs); b.set(payload, 32); return b;
}
function str(s, name) { const n = (8 + s.length + 7) & ~7, p = new Uint8Array(n); u64(new DataView(p.buffer), 0, s.length); for (let i = 0; i < s.length; i++) p[8 + i] = s.charCodeAt(i); return chunk(T_STR, name, p, 32 + n, 32 + n) }
function i32(v, name) { const p = new Uint8Array(4); new DataView(p.buffer).setUint32(0, v, true); return chunk(T_I32, name, p, 36, 40) }
function cat(list) { const n = list.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let k = 0; for (const b of list) { o.set(b, k); k += b.length } return o }
function wrap(name, inner) { const b = new Uint8Array(32 + inner.length); b.set(MAGIC); b.set(name, 8); const dv = new DataView(b.buffer); u64(dv, 16, b.length); u64(dv, 24, 32); b.set(inner, 32); return b }

// rgba: straight RGBA8 (Uint8ClampedArray from getImageData), flipped vertically like the converter's "Flip vertically"
async function encode(rgba, w, h, onProgress) {
  let src = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) src.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  const lv = []; let cw = w, ch = h; for (;;) { lv.push([cw, ch]); if (Math.max(cw, ch) <= 4) break; cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1) }
  const sizes = lv.map(([a, b]) => ((a + 3) >> 2) * ((b + 3) >> 2) * 16), total = sizes.reduce((a, b) => a + b, 0);
  const pix = new Uint8Array(total); let off = 0, done = 0;
  for (let i = 0; i < lv.length; i++) {
    if (i) src = down(src, lv[i - 1][0], lv[i - 1][1]);
    const [a, b] = lv[i];
    await encodeLevel(src, a, b, pix, off, async f => { onProgress?.((done + f * sizes[i]) / total); await new Promise(r => setTimeout(r, 0)) });
    off += sizes[i]; done += sizes[i];
  }
  onProgress?.(1);
  const dsize = 32 + pix.length, props = cat([str('type_rgba_etc2', N_TYPE), str('target_2d', N_TARGET), i32(w, N_W), i32(h, N_H), i32(1, N_LAYERS), i32(lv.length, N_MIPS), chunk(T_LIST, N_PIX, pix, dsize, (dsize + 7) & ~7)]);
  return wrap(N_OUTER, wrap(N_NEST, props));
}
self.AlvTTX = { encode };
})();
