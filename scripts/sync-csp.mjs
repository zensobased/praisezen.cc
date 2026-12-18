// Self-healing CSP: compute the sha256 hash of EVERY executable inline
// script in dist/index.html and rewrite the script-src hashes in
// dist/_headers + vercel.json.
//
// Why: the CSP whitelists inline bootstrap scripts by content hash. Any
// edit to those scripts (or a build-env difference that changes what gets
// injected) silently invalidates the hash and the site blocks its own boot
// code. This script runs after `vite build` and keeps the policies in sync
// with whatever the build actually produced.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const html = readFileSync('dist/index.html', 'utf8');

const hashes = [];
for (const match of html.matchAll(
  /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g,
)) {
  const attrs = match[1];
  const body = match[2];
  // JSON-LD + importmaps are data blocks (never executed, not CSP-enforced).
  // Speculation rules ARE CSP-enforced (script-src) — hash them too.
  if (/ld\+json|importmap/i.test(attrs)) continue;
  if (body.trim() === '') continue;
  hashes.push(
    "'sha256-" + createHash('sha256').update(body).digest('base64') + "'",
  );
}

if (hashes.length === 0) {
  console.warn('[sync-csp] no inline scripts found — CSP left untouched');
  process.exit(0);
}

const hashList = hashes.join(' ');
console.log(`[sync-csp] ${hashes.length} inline script(s): ${hashList}`);

function patchScriptSrc(file) {
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  let changed = false;
  // Rebuild: strip ALL existing sha256 tokens, then re-insert the fresh set
  // right after `script-src 'self'` (order in CSP is irrelevant).
  const withoutOld = content.replace(/ ?'sha256-[^']*'/g, '');
  const fresh = ' ' + [...new Set(hashes)].join(' ');
  // Both dist/_headers (a header line) and vercel.json (a JSON string value)
  // contain the token `script-src 'self'` verbatim — the JSON form has no
  // inner double quotes, so one pattern patches both.
  const out = withoutOld.replace(
    /script-src 'self'/g,
    `script-src 'self'${fresh}`,
  );
  if (out !== content) {
    writeFileSync(file, out);
    changed = true;
  }
  return changed;
}

const a = patchScriptSrc('dist/_headers');
const b = patchScriptSrc('vercel.json');
// Keep the source template in sync too: a build that dies before this script
// would otherwise deploy a CSP that blocks the resolver + theme bootstrap.
const c = patchScriptSrc('public/_headers');
console.log(
  `[sync-csp] dist/_headers updated: ${a} | vercel.json updated: ${b} | public/_headers updated: ${c}`,
);

// GitHub Pages ignores _headers/vercel.json, so mirror the policy in a meta tag
// on every built document. frame-ancestors is not valid in meta CSP and is
// dropped (GitHub Pages cannot set X-Frame-Options anyway).
const headerCsp = readFileSync('dist/_headers', 'utf8')
  .split(/\r?\n/)
  .find((line) => /^\s*Content-Security-Policy:/i.test(line));
if (headerCsp) {
  const metaCsp = headerCsp
    .replace(/^\s*Content-Security-Policy:\s*/i, '')
    .trim()
    .replace(/\s*frame-ancestors\s+[^;]*;?/i, '')
    .replace(/\s*;\s*;\s*/g, '; ')
    .replace(/\s*;\s*$/, '');
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${metaCsp}" />`;
  let htmlChanged = 0;
  const walkHtml = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkHtml(full);
        continue;
      }
      if (!entry.name.endsWith('.html')) continue;
      const html = readFileSync(full, 'utf8');
      const out = /<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i.test(html)
        ? html.replace(
            /<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i,
            metaTag,
          )
        : html.replace(/<head[^>]*>/i, (head) => `${head}\n    ${metaTag}`);
      if (out !== html) {
        writeFileSync(full, out);
        htmlChanged++;
      }
    }
  };
  walkHtml('dist');
  console.log(`[sync-csp] dist HTML CSP meta updated: ${htmlChanged}`);
}
