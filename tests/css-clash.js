// Style clash check: finds a selector that is styled in two places with different values
// for a layout property. That is how PR #210 broke the match card: a new ".mrow" rule
// for the owner-card meters turned every match row into one squashed line.
// Run before every release:  node tests/css-clash.js   (or node tests/css-clash.js some/other.html)
// A clash that is on purpose (a later rule that restyles on purpose) goes in ALLOW below, with a reason.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const styleStart = html.slice(0, html.indexOf('<style')).split('\n').length;

// properties that decide how a box lays out its children or where it sits
const LAYOUT = new Set(['display', 'flex-direction', 'flex-wrap', 'grid-template-columns', 'grid-template-rows', 'grid-template-areas', 'position', 'float', 'width', 'height', 'align-items', 'justify-content', 'white-space', 'overflow']);

// selectors allowed to be restyled later on purpose: 'selector|property': 'why'
const ALLOW = {
  '.belt-sm|width': 'the bigger belt size replaced the first one right under it',
  '.seg-ctl button|white-space': 'phone text fit pass: long labels wrap instead of running off the screen',
  '.tag|white-space': 'phone text fit pass: long labels wrap instead of running off the screen',
  '.todo input[type=checkbox]|width': 'bigger tap target for to-do ticks',
  '.todo input[type=checkbox]|height': 'bigger tap target for to-do ticks',
};

// walk the CSS, skipping comments, keeping only top-level rules (rules inside @media/@supports are meant to override)
const clean = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
const rules = [];
let depth = 0, atDepth = [], buf = '', i = 0, line = styleStart;
for (; i < clean.length; i++) {
  const ch = clean[i];
  if (ch === '\n') line++;
  if (ch === '{') {
    const head = buf.trim();
    if (head.startsWith('@')) { atDepth.push(depth); depth++; buf = ''; continue; }
    const end = clean.indexOf('}', i), body = clean.slice(i + 1, end);
    if (!atDepth.length) rules.push({ sels: head.split(',').map(s => s.trim().replace(/\s+/g, ' ')), body, line: line - (buf.match(/\n/g) || []).length + (buf.match(/^\s*/)[0].match(/\n/g) || []).length });
    line += (body.match(/\n/g) || []).length; i = end; buf = ''; continue;
  }
  if (ch === '}') { depth--; if (atDepth.length && atDepth[atDepth.length - 1] === depth) atDepth.pop(); buf = ''; continue; }
  buf += ch;
}

const seen = new Map(), clashes = [];
for (const r of rules) {
  const props = {};
  for (const d of r.body.split(';')) { const k = d.indexOf(':'); if (k < 0) continue; const p = d.slice(0, k).trim().toLowerCase(), v = d.slice(k + 1).replace(/!important/, '').trim(); if (LAYOUT.has(p)) props[p] = v; }
  for (const sel of r.sels) {
    for (const [p, v] of Object.entries(props)) {
      const key = sel + '|' + p, prev = seen.get(key);
      if (prev && prev.v !== v && !ALLOW[key]) clashes.push(`${sel} { ${p} } is "${prev.v}" at line ${prev.line} and "${v}" at line ${r.line}`);
      seen.set(key, { v, line: r.line });
    }
  }
}
if (clashes.length) {
  console.error(`Style clash: ${clashes.length} selector${clashes.length > 1 ? 's are' : ' is'} given a different layout in two places.\nThis usually means a new feature reused a class name that is already taken. Rename the new class.\nIf the later rule is on purpose, add it to ALLOW in tests/css-clash.js with a reason.\n`);
  for (const c of clashes) console.error(' - ' + c);
  process.exit(1);
}
console.log(`No style clashes (${rules.length} rules checked).`);
