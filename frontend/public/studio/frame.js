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
    doc.querySelectorAll('script,link,base,meta[http-equiv]').forEach(node => node.remove());
    document.documentElement.lang = doc.documentElement.lang || 'es';
    for (const node of doc.head.querySelectorAll('style,title')) document.head.append(node);
    document.body.replaceWith(doc.body);

    const styles = document.createElement('style');
    styles.textContent = css;
    document.head.append(styles);

    for (const source of [...libraries, js]) {
      const script = document.createElement('script');
      script.textContent = source;
      document.body.append(script);
    }
  };

  // The parent has a normal HTTPS origin; the sandbox itself is opaque.
  parent.postMessage({ studio: location.hash.slice(1) }, location.origin, [port2]);
})();
