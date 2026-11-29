#!/usr/bin/env node
// Fails if React (or a React renderer) is anywhere in the installed tree (PLAN.md D1).
import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const banned = ['react', 'react-dom', '@astrojs/react', '@giscus/react', 'react-player', 'preact'];
const found = [];
(function scan(nm) {
  if (!existsSync(nm)) return;
  for (const name of readdirSync(nm)) {
    if (name.startsWith('.')) continue;
    if (name.startsWith('@')) {
      for (const sub of readdirSync(path.join(nm, name))) check(nm, `${name}/${sub}`);
    } else check(nm, name);
  }
})(path.join(root, 'node_modules'));
function check(nm, name) {
  if (banned.includes(name)) found.push(path.relative(root, path.join(nm, name)));
  const nested = path.join(nm, name, 'node_modules');
  if (existsSync(nested)) for (const n of readdirSync(nested)) if (!n.startsWith('.')) {
    if (n.startsWith('@')) for (const s of readdirSync(path.join(nested, n))) check(nested, `${n}/${s}`);
    else check(nested, n);
  }
}
if (found.length) {
  console.error(`React found in node_modules (not allowed):\n  ${found.join('\n  ')}`);
  process.exit(1);
}
console.log('check-no-react: ok');
