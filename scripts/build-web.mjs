import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
await Promise.all(['index.html', 'main.js'].map(name => copyFile(`apps/web/${name}`, `dist/${name}`)));
