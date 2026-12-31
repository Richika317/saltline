// 隊員の体（assets/model）に、遠くで使う粗い形を足す：node tools/make_lod.mjs。make_girls.py のあとに毎回実行する。
// 頂点はそのまま使い、三角形の選び方（idx）だけを2段階足す。数は1人あたりの三角形の上限（服を作り込んでも、離れたときの重さが変わらないように、割合ではなく数で決める）
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { readFileSync, writeFileSync } from 'fs';
await S.ready; const KEEP = [4, 5, 6, 12], F = 'assets/model/', m = JSON.parse(readFileSync(F + 'body.json')); let b = readFileSync(F + 'body.bin');
for (const c in m.chars) { const d = m.chars[c], at = (C, o, n) => new C(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * C.BYTES_PER_ELEMENT)), q = at(Int16Array, d.pos, d.nv * 3), p = new Float32Array(d.nv * 3), I = new Uint32Array(at(Uint32Array, d.idx, d.ni)), K = at(Uint8Array, d.kind, d.nv);
  for (let i = 0; i < p.length; i++) p[i] = d.lo[i % 3] + (q[i] + 32768) / 65535 * (d.hi[i % 3] - d.lo[i % 3]);
  d.lod = []; for (const [k, e] of [[32000, .03], [10500, .08]]) { // 目、まつげ、口は間引くと崩れるので、そのまま残す（いちばん粗い形では口だけ省く）
    const hold = [], rest = []; for (let i = 0; i < I.length; i += 3) { const kd = K[I[i]], t = [I[i], I[i + 1], I[i + 2]]; if (KEEP.includes(kd)) { if (k > 2e4 || kd != 12) hold.push(...t) } else rest.push(...t) }
    const [r0, err] = S.simplify(new Uint32Array(rest), p, 3, Math.min(rest.length, k * 3), e), r = new Uint32Array(r0.length + hold.length); r.set(r0); r.set(hold, r0.length); while (b.length % 4) b = Buffer.concat([b, Buffer.alloc(1)]); d.lod.push([b.length, r.length]); b = Buffer.concat([b, Buffer.from(new Uint32Array(r).buffer)]); console.log(c, k, I.length / 3, '->', r.length / 3, err.toFixed(4)) } }
writeFileSync(F + 'body.bin', b); writeFileSync(F + 'body.json', JSON.stringify(m)); console.log('bytes', b.length);
