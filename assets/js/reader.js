/* ============================================================
 * reader.js — PDF 在线阅读（懒加载 + 失败兜底）
 * ============================================================ */
(function () {
  const { $, escapeHtml, toast, loadPdfJs, Store } = window.App;

  const id = new URLSearchParams(location.search).get('id');
  const body = $('#reader-body');

  let book;

  $('#btn-back').addEventListener('click', () => location.href = 'index.html');
  $('#btn-open').addEventListener('click', () => {
    if (book && book.pdfUrl) window.open(book.pdfUrl, '_blank');
  });

  function showFallback(title, msg) {
    body.innerHTML = `
      <div class="reader-fallback">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(msg)}</p>
        ${book && book.pdfUrl
          ? `<button class="btn btn-primary btn-block" id="fallback-open">直接打开 PDF</button>`
          : `<a class="btn btn-primary btn-block" href="index.html">返回书架</a>`}
      </div>`;
    const fb = $('#fallback-open');
    if (fb) fb.addEventListener('click', () => window.open(book.pdfUrl, '_blank'));
  }

  async function start() {
    const list = await Store.listBooks();
    book = list.find((x) => x.id === id);
    if (!book) {
      showFallback('样册不存在', '链接可能已失效，请返回书架重新选择。');
      return;
    }
    $('#reader-title').textContent = book.name;
    document.title = book.name;

    if (!book.pdfUrl) {
      showFallback('演示样册', '当前为本地演示模式，配置 LeanCloud 并上传真实 PDF 后即可在线阅读。');
      return;
    }

    const pdfjsLib = await loadPdfJs();
    const cMapUrl = new URL('vendor/pdfjs/cmaps/', location.href).href;
    const standardFontDataUrl = new URL('vendor/pdfjs/standard_fonts/', location.href).href;

    let pdfDoc;
    try {
      pdfDoc = await pdfjsLib.getDocument({
        url: book.pdfUrl,
        cMapUrl,
        cMapPacked: true,
        standardFontDataUrl,
        isEvalSupported: false,
        disableAutoFetch: true
      }).promise;
    } catch (err) {
      showFallback('在线阅读加载失败', '可能是网络或跨域限制，可点击下方按钮直接打开或下载 PDF。');
      return;
    }

    body.innerHTML = '';
    const slots = [];
    for (let n = 1; n <= pdfDoc.numPages; n++) {
      const slot = document.createElement('div');
      slot.className = 'page-slot';
      slot.dataset.page = n;
      slot.style.minHeight = '340px';
      slot.innerHTML = `<div class="page-loading">第 ${n} 页</div>`;
      body.appendChild(slot);
      slots.push(slot);
    }

    async function renderSlot(slot, num) {
      const page = await pdfDoc.getPage(num);
      const cssW = slot.clientWidth || (document.body.clientWidth - 24);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: (cssW / base.width) * dpr });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = cssW + 'px';
      const ctx = canvas.getContext('2d');
      slot.innerHTML = '';
      slot.style.minHeight = 'auto';
      slot.appendChild(canvas);
      await page.render({ canvasContext: ctx, viewport }).promise;
    }

    /* 懒加载：提前 400px 预渲染 */
    const lazyIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        lazyIO.unobserve(en.target);
        renderSlot(en.target, Number(en.target.dataset.page)).catch(() => {
          en.target.innerHTML = '<div class="page-loading">本页渲染失败</div>';
        });
      });
    }, { rootMargin: '400px 0px' });
    slots.forEach((s) => lazyIO.observe(s));

    /* 当前页码指示 */
    const indicator = $('#page-indicator');
    const pageIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          indicator.textContent = en.target.dataset.page + ' / ' + pdfDoc.numPages;
        }
      });
    }, { root: body, rootMargin: '-15% 0px -75% 0px' });
    slots.forEach((s) => pageIO.observe(s));

    window.addEventListener('resize', debounceResize);
    function debounceResize() { clearTimeout(window.__rt); window.__rt = setTimeout(() => {
      slots.forEach((s) => {
        if (s.querySelector('canvas')) {
          s.innerHTML = `<div class="page-loading">第 ${s.dataset.page} 页</div>`;
          s.style.minHeight = '340px';
          renderSlot(s, Number(s.dataset.page)).catch(() => {});
        }
      });
    }, 250); }
  }

  start().catch((err) => {
    toast('加载异常：' + (err.message || err), 'error');
    showFallback('加载异常', '请稍后重试，或返回书架重新打开。');
  });
})();
