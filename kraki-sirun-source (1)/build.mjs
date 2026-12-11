// Ստատիկ build CrazyGames-ի (կամ ցանկացած host-ի) համար → dist/
// Օգտագործում: npm run build [-- --server wss://քո-սերվերը/ws]
import { build } from 'esbuild';
import fs from 'node:fs';

const i = process.argv.indexOf('--server');
const server = i > 0 ? process.argv[i + 1] : '';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['client/js/main.js'], bundle: true, minify: true, format: 'esm',
  outfile: 'dist/game.js', target: 'es2020',
  define: server ? {} : {},
});
let html = fs.readFileSync('client/index.html', 'utf8')
  .replace(/<script type="importmap">.*?<\/script>\n?/s, '')
  .replace('<script type="module" src="js/main.js"></script>',
    (server ? `<script>window.KS_SERVER_URL=${JSON.stringify(server)}</script>\n` : '') +
    '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n<script type="module" src="game.js"></script>');
fs.writeFileSync('dist/index.html', html);
fs.copyFileSync('client/style.css', 'dist/style.css');
fs.cpSync('client/sounds', 'dist/sounds', { recursive: true });
fs.copyFileSync('CREDITS.md', 'dist/CREDITS.md');
console.log('dist/ պատրաստ է', server ? `(սերվեր՝ ${server})` : '');
