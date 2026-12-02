// Generates src/theme-dark.css from Tailwind's default palette, emitting rules only for the
// utility classes that are used in src/. Run from ClientApplicationV3:
//   node scripts/generate-dark-theme.mjs
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const themeCss = readFileSync(resolve(root, 'node_modules/tailwindcss/theme.css'), 'utf8');

const palette = {};
for (const [, name, shade, value] of themeCss.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) {
  (palette[name] ??= {})[shade] = value.trim();
}

const usedTokens = new Set();
const collectTokens = directory => {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      collectTokens(path);
    } else if (/\.(ts|html)$/.test(entry) && !/\.spec\.ts$/.test(entry)) {
      for (const token of readFileSync(path, 'utf8').split(/[\s"'`{}()<>=,;]+/)) usedTokens.add(token);
    }
  }
};
collectTokens(resolve(root, 'src/app'));
const isUsed = token => usedTokens.has(token);
const isPrefixUsed = prefix => [...usedTokens].some(token => token.startsWith(prefix));

const neutrals = ['gray', 'slate', 'zinc', 'neutral', 'stone'];
const colors = ['red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
  'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];

// Components marked with the theme-light host class keep the light theme.
const scope = 'html.dark app-main-layout';
const notLight = ':not(.theme-light):not(.theme-light *)';

const surface = '#1e293b';
const neutralBg = { 50: '#0f172a', 100: '#273449', 200: '#334155', 300: '#475569' };
const neutralHoverBg = { 50: '#1a2538', 100: '#273449', 200: '#334155' };
const neutralText = { 900: '#f8fafc', 800: '#f8fafc', 700: '#e2e8f0', 600: '#cbd5e1', 500: '#94a3b8' };
const neutralBorder = { 100: '#263247', 200: '#334155', 300: '#475569' };

function escape(value) {
  return value.replace(/:/g, '\\:').replace(/\//g, '\\/');
}

const rules = [];
// entries: [utility class token, selector suffix applied after the escaped class]
const rule = (entries, declarations) => {
  const selectors = entries
    .filter(([token]) => isUsed(token))
    .map(([token, suffix = '']) => `${scope} .${escape(token)}${suffix}${notLight}`);
  if (selectors.length) rules.push(`${selectors.join(',\n')} {\n  ${declarations}\n}`);
};
const attributeRule = (prefix, declarations) => {
  if (isPrefixUsed(prefix)) rules.push(`${scope} [class*="${prefix}"]${notLight} {\n  ${declarations}\n}`);
};
const gradient = (kind, token, value) => rule([[`${kind}-${token}`]], `--tw-gradient-${kind}: ${value};`);

for (const [shade, color] of Object.entries(neutralBg)) {
  rule(neutrals.map(name => [`bg-${name}-${shade}`]), `background-color: ${color};`);
}
for (const [shade, color] of Object.entries(neutralHoverBg)) {
  rule(neutrals.map(name => [`hover:bg-${name}-${shade}`, ':hover']), `background-color: ${color};`);
}
for (const [shade, color] of Object.entries(neutralText)) {
  rule(neutrals.map(name => [`text-${name}-${shade}`]), `color: ${color};`);
}
for (const [shade, color] of Object.entries(neutralBorder)) {
  rule(neutrals.map(name => [`border-${name}-${shade}`]), `border-color: ${color};`);
  rule(neutrals.map(name => [`divide-${name}-${shade}`, ' > :not(:last-child)']), `border-color: ${color};`);
}
rule(neutrals.flatMap(name => [[`hover:text-${name}-800`, ':hover'], [`hover:text-${name}-900`, ':hover']]),
  'color: #ffffff;');

rule([['bg-white']], `background-color: ${surface};`);
attributeRule('bg-white/', `background-color: color-mix(in srgb, ${surface} 88%, transparent);`);
rule([['hover:bg-white', ':hover']], `background-color: ${neutralHoverBg[100]};`);
rule([['text-black']], 'color: #f8fafc;');
rules.push(`${scope} :is(input, textarea)${notLight}::placeholder {\n  color: #64748b;\n}`);

for (const kind of ['from', 'via', 'to']) {
  gradient(kind, 'white', surface);
  for (const [shade, color] of Object.entries(neutralBg).filter(([shade]) => shade !== '300')) {
    for (const name of neutrals) gradient(kind, `${name}-${shade}`, color);
  }
}

for (const name of colors) {
  const tones = palette[name];
  if (!tones) continue;
  const backgrounds = { 50: tones[950], 100: tones[900], 200: tones[800] };
  const texts = { 600: tones[400], 700: tones[300], 800: tones[200], 900: tones[100] };
  const borders = { 100: tones[900], 200: tones[800], 300: tones[700] };

  for (const [shade, color] of Object.entries(backgrounds)) {
    rule([[`bg-${name}-${shade}`]], `background-color: ${color};`);
    rule([[`hover:bg-${name}-${shade}`, ':hover']], `background-color: ${color};`);
    for (const kind of ['from', 'via', 'to']) gradient(kind, `${name}-${shade}`, color);
  }
  for (const shade of ['50', '100']) {
    attributeRule(`bg-${name}-${shade}/`,
      `background-color: color-mix(in srgb, ${backgrounds[shade]} 70%, transparent);`);
  }
  for (const [shade, color] of Object.entries(texts)) {
    rule([[`text-${name}-${shade}`]], `color: ${color};`);
  }
  for (const [shade, color] of Object.entries(borders)) {
    rule([[`border-${name}-${shade}`]], `border-color: ${color};`);
  }
}

const header = `/* Generated by scripts/generate-dark-theme.mjs. Do not edit by hand.
   Dark mode applies inside the dashboard layout only. Components with the theme-light host class
   (the dynamic form grid and the dynamic form, including its popups) keep the light theme. */

html.dark app-main-layout {
  color-scheme: dark;
  color: #e2e8f0;
}

html.dark app-main-layout .theme-light {
  color-scheme: light;
  color: CanvasText;
}

`;

writeFileSync(resolve(root, 'src/theme-dark.css'), `${header}${rules.join('\n\n')}\n`);
console.log(`Generated ${rules.length} rules.`);
