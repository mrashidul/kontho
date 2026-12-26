import { mkdir, copyFile } from 'node:fs/promises';
import { build } from 'esbuild';
await mkdir('dist', { recursive: true });
await copyFile('apps/web/index.html', 'dist/index.html');
await build({entryPoints:['apps/web/main.js'], bundle:true, outfile:'dist/main.js', format:'esm', platform:'browser', target:['es2020']});
