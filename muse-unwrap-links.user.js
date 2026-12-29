// ==UserScript==
// @name         Muse: unwrap l.meta.ai links
// @namespace    muse-unwrap-links
// @version      1.2.0
// @description  muse.ai上の l.meta.ai リンクを元のURLに戻します。外部通信はしません。
// @match        https://muse.ai/*
// @grant        none
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/Rabbit-Beef/muse-unwrap-links/main/muse-unwrap-links.user.js
// @downloadURL  https://raw.githubusercontent.com/Rabbit-Beef/muse-unwrap-links/main/muse-unwrap-links.user.js
// ==/UserScript==

(() => {
  'use strict';

  const WRAPPER_HOST = 'l.meta.ai';
  const PARAM_NAMES = ['u', 'url', 'target', 'destination', 'redirect', 'to'];
  let warned = false;

  function destinationOf(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    if (url.hostname !== WRAPPER_HOST) return null;

    for (const name of PARAM_NAMES) {
      const value = url.searchParams.get(name);
      if (!value) continue;
      try {
        const parsed = new URL(value);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.href;
        }
      } catch {
        // 次のパラメータを試す
      }
    }
    return null;
  }

  function isWrapped(href) {
    try {
      return new URL(href).hostname === WRAPPER_HOST;
    } catch {
      return false;
    }
  }

  function warnUnknownFormat() {
    if (warned || !document.body) return;
    warned = true;
    const box = document.createElement('div');
    box.textContent = 'リンクの形式が変わったみたいです。スクリプトの更新が必要です。';
    box.style.cssText = [
      'position:fixed', 'right:12px', 'bottom:12px', 'z-index:2147483647',
      'max-width:320px', 'padding:10px 12px', 'border-radius:10px',
      'background:#333', 'color:#fff', 'font-size:13px', 'line-height:1.5',
      'box-shadow:0 4px 16px rgba(0,0,0,.35)', 'cursor:pointer',
    ].join(';');
    box.title = 'クリックで閉じる';
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 30000);
  }

  function unwrapAnchor(anchor) {
    const href = anchor.getAttribute('href');
    if (!href || !isWrapped(href)) return;

    const destination = destinationOf(href);
    if (!destination) {
      warnUnknownFormat();
      return;
    }

    anchor.setAttribute('href', destination);

    // 遷移先へ muse.ai をリファラーとして渡さない。
    const rel = new Set((anchor.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
    rel.add('noopener');
    rel.add('noreferrer');
    anchor.setAttribute('rel', [...rel].join(' '));
  }

  function scan(root) {
    if (root instanceof HTMLAnchorElement) unwrapAnchor(root);
    if (root.querySelectorAll) {
      root.querySelectorAll('a[href]').forEach((anchor) => {
        if (isWrapped(anchor.getAttribute('href') || '')) unwrapAnchor(anchor);
      });
    }
  }

  // hrefが書き戻されていた場合の保険: クリック時に元のURLへ送る。
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    if (!isWrapped(href)) return;
    const destination = destinationOf(href);
    if (!destination) {
      warnUnknownFormat();
      return;
    }
    event.preventDefault();
    if (anchor.target === '_blank') {
      window.open(destination, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(destination);
    }
  }, true);

  scan(document.documentElement);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && mutation.target instanceof HTMLAnchorElement) {
        unwrapAnchor(mutation.target);
      }
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) scan(node);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href'],
  });
})();
