// node minify.mjs <dir>: minifies <dir>/index.html (inline CSS + JS) and <dir>/whoop-lab.js in place
import fs from 'fs'; import path from 'path'; import { minify } from 'terser'; import { transform } from 'lightningcss';
const dir = process.argv[2];
const jsOpt = { ecma: 2022, compress: { passes: 1, keep_fargs: true, keep_fnames: true, keep_infinity: true }, mangle: { keep_fnames: true }, format: { comments: false }, toplevel: false };
const js = async src => { const r = await minify(src, jsOpt); if (!r.code) throw new Error('terser gave nothing'); return r.code; };
const css = src => transform({ filename: 'a.css', code: Buffer.from(src), minify: true }).code.toString();
let h = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); const before = h.length;
const parts = []; let i = 0;
for (const m of h.matchAll(/<style>([\s\S]*?)<\/style>|<script>([\s\S]*?)<\/script>/g)) {
  parts.push(h.slice(i, m.index));
  parts.push(m[1] != null ? '<style>' + css(m[1]) + '</style>' : '<script>' + await js(m[2]) + '</script>');
  i = m.index + m[0].length;
}
parts.push(h.slice(i)); h = parts.join('');
fs.writeFileSync(path.join(dir, 'index.html'), h);
const lp = path.join(dir, 'whoop-lab.js'), l0 = fs.readFileSync(lp, 'utf8'), l1 = await js(l0); fs.writeFileSync(lp, l1);
console.log(`index ${before} -> ${h.length}, whoop-lab ${l0.length} -> ${l1.length}`);
for (const f of ['pipelines.js','insights.js']) { const pp = path.join(dir, f); if (fs.existsSync(pp)) { const p0 = fs.readFileSync(pp, 'utf8'), p1 = await js(p0); fs.writeFileSync(pp, p1); console.log(`${f} ${p0.length} -> ${p1.length}`); } }
