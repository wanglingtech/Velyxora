import type { Plugin } from 'vite';
import { randomUUID } from 'node:crypto';

export function releasePlugin(): Plugin {
  const build = randomUUID();
  return {
    name: 'velyxora-release',
    apply: 'build',
    transformIndexHtml() {
      return [{tag:'meta',attrs:{name:'velyxora-build',content:build},injectTo:'head'}];
    },
    generateBundle() {
      this.emitFile({type:'asset',fileName:'release.json',source:JSON.stringify({build})});
    },
  };
}
