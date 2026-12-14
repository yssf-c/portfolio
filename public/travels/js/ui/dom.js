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
  const m = String(title).match(/^(.*?)(「.*?」)(.*)$/);
  if (!m) return el('span', { class: cls, text: title });
  return el('span', { class: cls }, m[1], el('bdi', { class: 'ar', lang: 'ar', dir: 'rtl', text: m[2] }), m[3]);
}
