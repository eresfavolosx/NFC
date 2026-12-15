import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'tocaito-offline-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      // The first page load requests these files before the worker takes control.
      const publicFiles = ['manifest.json', 'logo.png', 'icons/favicon.svg',
        'icons/icon-192.png', 'icons/icon-512.png'];
      const assets = [...publicFiles, ...Object.keys(bundle).filter(name => name.startsWith('assets/')).sort()];
      const worker = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(worker).update(JSON.stringify(assets))
        .update(bundle['index.html'].source);
      // Public assets do not have Vite's content hash in their filenames.
      for (const name of publicFiles) hash.update(readFileSync(new URL('./public/' + name, import.meta.url)));
      const version = hash.digest('hex').slice(0, 16);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `self.__TOCAITO_SHELL__ = ${JSON.stringify({ version, assets })};\n${worker}`,
      });
    },
  }],
});
