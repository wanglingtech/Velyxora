/*
 * Isolated SVG preview runtime.
 *
 * Runs inside an opaque sandbox iframe. The editor sends the sanitized SVG and
 * the scripts/external-resources policy over a nonce-authenticated
 * MessageChannel. This frame applies the same policy again as defence in
 * depth, imports the SVG DOM and only recreates script elements when the user
 * explicitly enabled scripts for this isolated preview.
 */
(() => {
  if (parent === window || window.origin !== 'null' || !location.hash) return;

  const nonce = location.hash.slice(1);
  const { port1: channel, port2 } = new MessageChannel();
  const EXTERNAL = /^\s*(?:https?:|\/\/|ftp:)/i;
  const ACTIVE_URL = /^\s*(?:javascript:|vbscript:|data:(?:text\/html|image\/svg\+xml))/i;
  const URL_TARGETS = /^(?:href|xlink:href|src|poster|action|formaction)$/i;
  const ACTIVE_TAGS = new Set(['iframe', 'object', 'embed', 'base', 'meta', 'link']);
  const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'poster', 'action', 'formaction']);
  const CSS_URL_ATTRS = new Set([
    'style', 'fill', 'stroke', 'filter', 'clip-path', 'mask',
    'marker-start', 'marker-mid', 'marker-end', 'cursor',
  ]);
  let size = { width: 0, height: 0 };
  let logCount = 0;

  function emit(level, args) {
    if (++logCount > 150) return;
    const text = args.slice(0, 10).map((value) => {
      try {
        return typeof value === 'object' ? JSON.stringify(value) : String(value);
      } catch {
        return '[objeto]';
      }
    }).join(' ').slice(0, 2000);
    channel.postMessage({ type: 'log', level, text });
  }

  for (const level of ['log', 'debug', 'info', 'warn', 'error']) {
    console[level] = (...args) => emit(level, args);
  }
  addEventListener('error', (event) => {
    emit('error', [event.message, event.lineno ? `· línea ${event.lineno}` : ''].filter(Boolean));
  });
  addEventListener('unhandledrejection', (event) => emit('error', [String(event.reason)]));

  function stripUrls(value) {
    return value
      .replace(/@import\s+(?:url\(\s*)?(['"]?)[^;)]*\1\s*;?/gi, '')
      .replace(/url\([^)]*\)/gi, (match) => {
        const inner = match.slice(4, -1).trim().replace(/^["'\s]+/, '');
        return EXTERNAL.test(inner) ? 'none' : match;
      });
  }

  function sanitize(doc, options) {
    for (const element of [...doc.querySelectorAll('*')]) {
      const tag = element.localName.toLowerCase();
      if (ACTIVE_TAGS.has(tag) || (!options.allowScripts && (tag === 'script' || tag === 'handler'))) {
        element.remove();
        continue;
      }
      if (/^(?:set|animate|animatemotion|animatetransform)$/.test(tag) && !options.allowScripts) {
        const target = (element.getAttribute('attributeName') || '').trim();
        const animatedValues = [...element.attributes].map((attribute) => attribute.value).join(' ');
        if (/^on/i.test(target) || URL_TARGETS.test(target) || ACTIVE_URL.test(animatedValues)
            || /\b(?:javascript|vbscript)\s*:/i.test(animatedValues)) {
          element.remove();
          continue;
        }
      }
      for (const attribute of [...element.attributes]) {
        const name = attribute.name.toLowerCase();
        if (!options.allowScripts) {
          if (name.startsWith('on')) {
            element.removeAttributeNode(attribute);
            continue;
          }
          if (URL_ATTRS.has(name) && ACTIVE_URL.test(attribute.value)) {
            element.removeAttributeNode(attribute);
            continue;
          }
          if (name === 'style' && /(?:javascript|expression)\s*[:(]/i.test(attribute.value)) {
            element.removeAttributeNode(attribute);
            continue;
          }
        }
        if (!options.allowExternal) {
          if (URL_ATTRS.has(name) && EXTERNAL.test(attribute.value)) {
            element.removeAttributeNode(attribute);
            continue;
          }
          if (name === 'xml:base') {
            element.removeAttributeNode(attribute);
            continue;
          }
          if (CSS_URL_ATTRS.has(name) && EXTERNAL.test(attribute.value)) {
            attribute.value = stripUrls(attribute.value);
          }
        }
      }
      if (!options.allowExternal && tag === 'style') {
        element.textContent = stripUrls(element.textContent || '');
      }
    }
    if (!options.allowExternal) {
      for (const node of [...doc.childNodes]) {
        if (node.nodeType === 7 && node.target && node.target.toLowerCase() === 'xml-stylesheet') node.remove();
      }
    }
    return doc;
  }

  function measure(root) {
    const positive = (value) => {
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    };
    const parts = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const viewBoxWidth = parts.length === 4 && parts[2] > 0 ? parts[2] : null;
    const viewBoxHeight = parts.length === 4 && parts[3] > 0 ? parts[3] : null;
    const widthAttr = positive(root.getAttribute('width'));
    const heightAttr = positive(root.getAttribute('height'));
    let width = widthAttr || viewBoxWidth || 300;
    let height = heightAttr || viewBoxHeight || 150;
    if (!widthAttr && !viewBoxWidth && heightAttr) width = heightAttr;
    if (!heightAttr && !viewBoxHeight && widthAttr) height = widthAttr;
    return { width: Math.max(1, width), height: Math.max(1, height) };
  }

  function applyZoom(zoom) {
    const svg = document.querySelector('#stage > svg');
    if (!svg || !size.width) return;
    svg.style.width = `${size.width * zoom}px`;
    svg.style.height = `${size.height * zoom}px`;
    svg.style.maxWidth = 'none';
  }

  function render(payload) {
    const stage = document.getElementById('stage');
    stage.replaceChildren();
    logCount = 0;
    size = { width: 0, height: 0 };
    const options = {
      allowScripts: Boolean(payload.allowScripts),
      allowExternal: Boolean(payload.allowExternal),
    };
    const doc = new DOMParser().parseFromString(String(payload.svg || ''), 'image/svg+xml');
    if (doc.querySelector('parsererror') || !doc.documentElement || doc.documentElement.localName !== 'svg') {
      channel.postMessage({ type: 'error', message: 'XML no válido. Corrige los errores antes de previsualizar.' });
      return;
    }
    sanitize(doc, options);
    const scripts = [];
    if (options.allowScripts) {
      for (const script of [...doc.querySelectorAll('script')]) {
        scripts.push(script.textContent || '');
        script.remove();
      }
    }
    const svg = document.importNode(doc.documentElement, true);
    stage.appendChild(svg);
    if (options.allowScripts) {
      for (const source of scripts) {
        const script = document.createElement('script');
        script.textContent = source;
        document.body.appendChild(script);
      }
    }
    size = measure(svg);
    const zoom = Math.min(4, Math.max(0.25, Number(payload.zoom) || 1));
    applyZoom(zoom);
    channel.postMessage({ type: 'rendered', width: size.width, height: size.height, zoom });
  }

  channel.onmessage = (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'render') {
      if (typeof data.svg !== 'string' || data.svg.length > 1024 * 1024) {
        channel.postMessage({ type: 'error', message: 'El SVG supera el límite de 1 MiB.' });
        return;
      }
      render(data);
    } else if (data.type === 'zoom') {
      const zoom = Math.min(4, Math.max(0.25, Number(data.zoom) || 1));
      applyZoom(zoom);
      channel.postMessage({ type: 'rendered', width: size.width, height: size.height, zoom });
    }
  };

  parent.postMessage({ svgStudio: nonce }, location.origin, [port2]);
})();
