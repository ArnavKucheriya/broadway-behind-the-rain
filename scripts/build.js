import {cp, mkdir, rm, readFile, writeFile} from 'node:fs/promises';

await rm('dist', {recursive: true, force: true});
await mkdir('dist');
for (const item of ['index.html', 'src', 'assets']) {
  await cp(item, `dist/${item}`, {recursive: true});
}

const [html, css, svg, ...modules] = await Promise.all([
  readFile('index.html', 'utf8'),
  readFile('src/style.css', 'utf8'),
  readFile('assets/blueprint.svg'),
  ...['simulation', 'components', 'renderer', 'presentation', 'app'].map(name => readFile(`src/${name}.js`, 'utf8'))
]);
const code = modules.join('\n')
  .replace(/^\s*import\s*\{[^}]+\}\s*from\s*['"][^'"]+['"];?/gm, '')
  .replace(/^export\s+(?=(const|function|class)\b)/gm, '');
const standalone = html
  .replace('<link rel="stylesheet" href="./src/style.css">', () => `<style>${css}</style>`)
  .replaceAll('./assets/blueprint.svg', `data:image/svg+xml;base64,${svg.toString('base64')}`)
  .replace('<script type="module" src="./src/app.js"></script>', () => `<script type="module">${code}</script>`);
await writeFile('dist/standalone.html', standalone);
console.log('Static production build and standalone HTML ready in dist/');
