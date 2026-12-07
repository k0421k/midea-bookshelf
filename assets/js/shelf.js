/* ============================================================
 * shelf.js — 客户书架逻辑
 * ============================================================ */
(function () {
  const { $, escapeHtml, formatBytes, debounce, toast, Store } = window.App;
  const CFG = window.APP_CONFIG;

  let allBooks = [];
  let currentCategory = '全部';
  let keyword = '';

  $('#brand-title').textContent = CFG.shelfTitle;
  $('#brand-sub').textContent = CFG.shelfSubtitle;
  $('#footer-text').textContent = CFG.footerText;
  document.title = CFG.shelfTitle;

  function formatDate(d) {
    const dt = new Date(d);
    if (isNaN(dt)) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  }

  function renderChips() {
    const cats = ['全部', ...new Set(allBooks.map((b) => b.category || '未分类'))];
    $('#category-chips').innerHTML = cats.map((c) =>
      `<button class="chip ${c === currentCategory ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    ).join('');
  }

  function getFiltered() {
    const kw = keyword.trim().toLowerCase();
    return allBooks.filter((b) => {
      const catOk = currentCategory === '全部' || b.category === currentCategory;
      const kwOk = !kw ||
        (b.name || '').toLowerCase().includes(kw) ||
        (b.category || '').toLowerCase().includes(kw) ||
        (b.description || '').toLowerCase().includes(kw);
      return catOk && kwOk;
    });
  }

  function renderGrid() {
    const list = getFiltered();
    $('#result-count').textContent = `共 ${list.length} 本样册`;
    $('#empty-state').style.display = list.length ? 'none' : 'block';

    $('#book-grid').innerHTML = list.map((b) => `
      <div class="book-card" data-id="${escapeHtml(b.id)}">
        <div class="book-cover">
          <img src="${escapeHtml(b.coverUrl)}" alt="${escapeHtml(b.name)}" loading="lazy" />
          <span class="cat-tag">${escapeHtml(b.category || '未分类')}</span>
        </div>
        <div class="book-info">
          <div class="book-name">${escapeHtml(b.name)}</div>
          <div class="book-meta">
            <span>${formatBytes(b.size)}</span>
            <span>${formatDate(b.createdAt)}</span>
          </div>
          <div class="book-actions">
            <button class="mini-btn primary" data-action="read" data-id="${escapeHtml(b.id)}">在线阅读</button>
            <button class="mini-btn" data-action="open" data-id="${escapeHtml(b.id)}">新窗口打开</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  /* 事件委托：卡片点击 + 按钮 */
  $('#book-grid').addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      e.stopPropagation();
      const id = actionEl.dataset.id;
      const book = allBooks.find((x) => x.id === id);
      if (!book) return;
      if (actionEl.dataset.action === 'read') {
        location.href = 'reader.html?id=' + encodeURIComponent(id);
      } else {
        if (book.pdfUrl) {
          window.open(book.pdfUrl, '_blank');
        } else {
          toast('演示模式：配置 LeanCloud 后可打开原始 PDF', 'error');
        }
      }
      return;
    }
    const card = e.target.closest('.book-card');
    if (card) location.href = 'reader.html?id=' + encodeURIComponent(card.dataset.id);
  });

  $('#category-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    currentCategory = chip.dataset.cat;
    renderChips();
    renderGrid();
  });

  $('#search-input').addEventListener('input', debounce((e) => {
    keyword = e.target.value;
    renderGrid();
  }, 180));

  async function init() {
    try {
      allBooks = await Store.listBooks();
    } catch (err) {
      toast('数据加载失败：' + (err.message || err), 'error');
      allBooks = [];
    }
    renderChips();
    renderGrid();
  }

  init();
})();
