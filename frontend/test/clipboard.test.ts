import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText } from '../src/services/clipboard';

const globals = globalThis as Record<string, unknown>;

test('copyText usa la API asíncrona cuando está disponible', async () => {
  const calls: string[] = [];
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (value: string) => { calls.push(value); } } },
  });
  try {
    assert.equal(await copyText('código'), true);
    assert.deepEqual(calls, ['código']);
    assert.equal(await copyText(''), false);
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else delete globals.navigator;
  }
});

test('copyText recurre a execCommand y conserva el texto íntegro en móvil', async () => {
  const calls: string[] = [];
  const area = {
    value: '',
    style: {} as Record<string, string>,
    attrs: {} as Record<string, string>,
    setAttribute(key: string, value: string) { this.attrs[key] = value; },
    focus() { calls.push('focus'); },
    select() { calls.push('select'); },
    setSelectionRange(start: number, end: number) { calls.push(`range:${start}-${end}`); },
    remove() { calls.push('remove'); },
  };
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async () => { throw new Error('denied'); } } },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      activeElement: null,
      getSelection: () => null,
      createElement: () => area,
      body: { appendChild: () => { calls.push('append'); } },
      execCommand: (command: string) => { calls.push(command); return true; },
    },
  });
  const payload = 'const x = 1;\nconst y = 2;';
  try {
    assert.equal(await copyText(payload), true);
    assert.equal(area.value, payload);
    assert.ok(calls.includes('append'));
    assert.ok(calls.includes('select'));
    assert.ok(calls.includes(`range:0-${payload.length}`));
    assert.ok(calls.includes('copy'));
    assert.ok(calls.includes('remove'));
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else delete globals.navigator;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globals.document;
  }
});

test('copyText informa el fallo cuando ningún método puede copiar', async () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async () => { throw new Error('denied'); } } },
  });
  try {
    assert.equal(await copyText('texto'), false);
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else delete globals.navigator;
  }
});
