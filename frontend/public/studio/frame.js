/*
 * Isolated preview runtime.
 *
 * This file is loaded only inside an opaque sandbox iframe. It receives the
 * prototype sources over a nonce-authenticated MessageChannel and never gives
 * the prototype access to the host origin, cookies or real localStorage.
 */
(() => {
  if (parent === window || window.origin !== 'null' || !location.hash) return;

  const { port1: channel, port2 } = new MessageChannel();

  channel.onmessage = event => {
    channel.onmessage = ({data}) => {
      if(typeof data?.expression !== 'string') return;
      const script=document.createElement('script');
      script.textContent=`console.log((${data.expression}\n))`;
      document.body.append(script);
      script.remove();
    };
    let count = 0;

    function output(level, args) {
      if (++count > 200) return;
      const text = args.slice(0, 12).map(value => {
        try {
          return typeof value === 'object' ? JSON.stringify(value) : String(value);
        } catch {
          return '[objeto]';
        }
      }).join(' ').slice(0, 2000);
      channel.postMessage({ level, text });
    }

    for (const level of ['log', 'debug', 'info', 'warn', 'error']) {
      console[level] = (...args) => output(level, args);
    }
    addEventListener('error', event => output('error', [event.message, '· línea', event.lineno]));
    addEventListener('unhandledrejection', event => output('error', [String(event.reason)]));

    const { html, css, js, libraries } = event.data;

    // Prototype storage is an in-memory map owned by this sandbox. It is sent
    // back to the editor between runs, but never reaches the host origin.
    const records = new Map(JSON.parse(event.data.storage));

    function persist(next) {
      const storage = JSON.stringify([...next]);
      if (new Blob([storage]).size > 524288) {
        throw new DOMException('Límite de 512 KiB', 'QuotaExceededError');
      }
      records.clear();
      next.forEach((value, key) => records.set(key, value));
      channel.postMessage({ storage });
    }

    Object.defineProperty(window, 'localStorage', {
      value: {
        get length() {
          return records.size;
        },
        key(index) {
          return [...records.keys()][index] ?? null;
        },
        getItem(key) {
          return records.get(String(key)) ?? null;
        },
        setItem(key, value) {
          persist(new Map(records).set(String(key), String(value)));
        },
        removeItem(key) {
          const next = new Map(records);
          next.delete(String(key));
          persist(next);
        },
        clear() {
          persist(new Map());
        },
      },
    });

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const embedded = [];
    for (const node of Array.from(doc.querySelectorAll('script'))) {
      if (node.hasAttribute('src')) continue;
      const type = (node.getAttribute('type') || '').trim().toLowerCase();
      if (type && !['text/javascript', 'application/javascript', 'module'].includes(type)) continue;
      embedded.push({ source: node.textContent || '', module: type === 'module' });
    }
    doc.querySelectorAll('script,link,base,meta[http-equiv]').forEach(node => node.remove());
    const allowed = new Set(['class', 'style', 'lang', 'dir']);
    for (const target of [document.documentElement, document.body]) {
      for (const attribute of [...target.attributes]) {
        if (!allowed.has(attribute.name)) target.removeAttribute(attribute.name);
      }
    }
    for (const attribute of Array.from(doc.documentElement.attributes)) {
      if (allowed.has(attribute.name)) document.documentElement.setAttribute(attribute.name, attribute.value);
    }
    document.documentElement.lang ||= 'es';
    for (const attribute of Array.from(doc.body.attributes)) {
      if (allowed.has(attribute.name)) document.body.setAttribute(attribute.name, attribute.value);
    }
    if (doc.title) document.title = doc.title;
    for (const node of doc.head.querySelectorAll('style,meta[name="viewport"]')) document.head.append(node.cloneNode(true));
    document.body.replaceChildren(...doc.body.childNodes);

    const styles = document.createElement('style');
    styles.textContent = css;
    document.head.append(styles);

    function run(source, module = false) {
      const script = document.createElement('script');
      if (module) script.type = 'module';
      script.textContent = source;
      document.body.append(script);
    }
    for (const source of libraries) run(source);
    for (const script of embedded) run(script.source, script.module);
    run(js);
    // Extracted scripts run after parsing. Notify code that waits for load events.
    document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
    window.dispatchEvent(new Event('load'));
  };

  // The parent has a normal HTTPS origin; the sandbox itself is opaque.
  parent.postMessage({ studio: location.hash.slice(1) }, location.origin, [port2]);
})();
