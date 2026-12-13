// ═══════════════════════════════════════════════
// DOM — tiny element builder. Text always goes
// through textContent (never innerHTML), so data
// from the network can't inject markup.
// ═══════════════════════════════════════════════

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(node, c);
    else node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// Symbol glyphs (★ ✈ ✦) rendered in a symbol-capable font next to pixel text
export const ico = (sym) => el('span', { class: 'ico', 'aria-hidden': 'true', text: sym });

// "Travel「رحلات」Journal" → Latin + isolated RTL run, so the Arabic shapes correctly
export function bidiTitle(title, cls = '') {
  const m = String(title).match(/^(.*?)「(.*?)」(.*)$/);
  if (!m) return el('span', { class: cls, text: title });
  // the corner brackets stay in the Latin run so they keep their order
  return el('span', { class: cls }, m[1], el('span', { class: 'ar-quote' }, '「', el('bdi', { class: 'ar', lang: 'ar', dir: 'rtl', text: m[2] }), '」'), m[3]);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * An original interface icon on the 24 grid: rounded 2.25 stroke in
 * currentColor (or a filled shape with `fill: true`). `d` is one path
 * string or an array of them. Built with createElementNS, never markup.
 */
export function svgIcon(d, { width = 2.25, fill = false, size = 24, cls = 'ui-icon' } = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', fill ? 'currentColor' : 'none');
  if (!fill) {
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', String(width));
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
  }
  for (const p of Array.isArray(d) ? d : [d]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', p);
    svg.append(path);
  }
  return svg;
}

/** Shared icon paths (24 grid), so screens draw the same objects. */
export const ICONS = {
  map: ['M3.6 6.4 8.8 4.3l6.4 2.3 5.2-2.1v13.1l-5.2 2.1-6.4-2.3-5.2 2.1Z', 'M8.8 4.3v13.1M15.2 6.6v3.6'],
  case: ['M3.4 9.9a2.5 2.5 0 0 1 2.5-2.5h12.2a2.5 2.5 0 0 1 2.5 2.5v7.4a2.5 2.5 0 0 1-2.5 2.5H5.9a2.5 2.5 0 0 1-2.5-2.5Z', 'M9.2 7.4V5.9c0-.9.7-1.6 1.6-1.6h2.4c.9 0 1.6.7 1.6 1.6v1.5M3.4 12.4h17.2'],
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  back: 'M19.5 12H5.2M10.6 6.4 5 12l5.6 5.6',
  next: 'M6.5 9.5 12 15l5.5-5.5',
  chevronRight: 'M9.5 6.5 15 12l-5.5 5.5',
  check: 'M5 12.5l4.4 4.4L19 7.3',
  camera: ['M4.6 8h2.9l1.6-2.4h5.8L16.5 8h2.9c.9 0 1.6.7 1.6 1.6v8c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6v-8C3 8.7 3.7 8 4.6 8Z', 'M15.4 13.4a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0Z'],
  magnet: ['M4.2 8.8a3.4 3.4 0 0 1 3.4-3.4h8.8a3.4 3.4 0 0 1 3.4 3.4v6.4a3.4 3.4 0 0 1-3.4 3.4H7.6a3.4 3.4 0 0 1-3.4-3.4Z', 'M4.2 9.6h15.6'],
  journal: ['M6 4.2h10.4c1 0 1.8.8 1.8 1.8v13.8H7.6A1.8 1.8 0 0 1 5.8 18V4.4', 'M9.2 8.4h5.6M9.2 11.8h5.6'],
  photo: ['M4.2 6.2h15.6v11.6H4.2Z', 'M4.2 15l4.4-4.2 3.6 3.4 2.4-2.2 5.2 4.6'],
  person: ['M15.6 8.2a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0Z', 'M5.2 19.6c.8-3.4 3.6-5.4 6.8-5.4s6 2 6.8 5.4'],
  star: 'M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.3-4.8-2.5-4.8 2.5.9-5.3-3.9-3.8 5.4-.8Z',
};
