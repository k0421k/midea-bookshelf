/* ============================================================
 * admin.js — 样册管理后台逻辑
 * ============================================================ */
(function () {
  const App = window.App;
  const { $, escapeHtml, formatBytes, toast, Store, makeSvgCover, renderPdfCover } = App;

  let books = [];
  let tableKeyword = '';

  /* 模态框状态 */
  let editing = null;
  let pdfFile = null;
  let coverBlob = null;
  let existingCoverUrl = null;
  let nameTouched = false;

  /* ---------------- 登录 / 登出 ---------------- */
  if (App.isDemo) {
    $('#auth-tip').textContent = '演示模式：任意用户名和密码即可进入体验';
  }

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#login-username').value.trim();
    const password = $('#login-password').value;
    const btn = $('#login-btn');
    btn.disabled = true;
    btn.textContent = '登录中…';
    try {
      const user = App.isDemo
        ? await Store.login()
        : await Store.login(username, password);
      enterAdmin(user);
    } catch (err) {
      toast('登录失败：' + (err.message || '账号或密码错误'), 'error');
      btn.disabled = false;
      btn.textContent = '登 录';
    }
  });

  $('#btn-logout').addEventListener('click', () => {
    Store.logout();
    location.reload();
  });

  async function enterAdmin(user) {
    const u = user || Store.currentUser();
    $('#auth-view').style.display = 'none';
    $('#admin-view').style.display = 'block';
    if (App.isDemo) $('#demo-banner').style.display = 'block';
    $('#user-name').textContent = u.username;
    $('#user-avatar').textContent = (u.username || '管').slice(0, 1);
    await loadBooks();
  }

  async function loadBooks() {
    try {
      books = await Store.listBooks();
    } catch (err) {
      toast('列表加载失败：' + (err.message || err), 'error');
      books = [];
    }
    renderRows();
  }

  /* ---------------- 列表 ---------------- */
  function formatDate(d) {
    const dt = new Date(d);
    if (isNaN(dt)) return '—';
    const pad = (n) => String(n).padStart(2, '0');
    return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  }

  function renderRows() {
    const kw = tableKeyword;
    const list = books.filter((b) =>
      !kw || (b.name || '').toLowerCase().includes(kw) ||
      (b.category || '').toLowerCase().includes(kw));

    $('#admin-tbody').innerHTML = list.length ? list.map((b) => `
      <tr>
        <td>
          <div class="cell-book">
            <img class="t-cover" src="${escapeHtml(b.coverUrl)}" alt="" />
            <div>
              <div class="t-name">${escapeHtml(b.name)}</div>
              <div class="t-desc">${escapeHtml(b.description || '—')}</div>
            </div>
          </div>
        </td>
        <td>${escapeHtml(b.category || '未分类')}</td>
        <td>${formatBytes(b.size)}</td>
        <td>${escapeHtml(b.order)}</td>
        <td>${formatDate(b.createdAt)}</td>
        <td>
          <div class="op-btns">
            <button class="link-btn" data-action="edit" data-id="${escapeHtml(b.id)}">编辑/替换</button>
            <button class="link-btn danger" data-action="delete" data-id="${escapeHtml(b.id)}">删除</button>
          </div>
        </td>
      </tr>
    `).join('') : `<tr><td colspan="6" style="text-align:center;color:#98a2b0;padding:36px">暂无样册，点击右上角「上传新样册」开始</td></tr>`;
  }

  $('#admin-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const b = books.find((x) => x.id === btn.dataset.id);
    if (!b) return;
    if (btn.dataset.action === 'edit') openEditor(b);
    if (btn.dataset.action === 'delete') askDelete(b);
  });

  $('#table-search').addEventListener('input', (e) => {
    tableKeyword = e.target.value.trim().toLowerCase();
    renderRows();
  });

  $('#btn-add').addEventListener('click', () => openEditor(null));

  /* ---------------- 新增 / 编辑模态框 ---------------- */
  function openEditor(book) {
    editing = book;
    pdfFile = null;
    coverBlob = null;
    nameTouched = false;
    existingCoverUrl = book ? book.coverUrl : null;

    const categories = [...new Set(books.map((x) => x.category).filter(Boolean))];
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `
      <div class="modal">
        <div class="modal-head">
          <h3>${book ? '编辑 / 替换样册' : '上传新样册'}</h3>
          <button class="modal-close" data-close>×</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>PDF 文件 ${book ? '（不选择则保留原文件）' : '（必选）'}</label>
            <div class="upload-zone" id="upload-zone">
              <div class="u-icon">📄</div>
              <div>点击选择 PDF，或将文件拖拽到此处</div>
              <div class="u-hint">支持 .pdf，建议单个文件不超过 100MB</div>
            </div>
            <input type="file" id="pdf-input" accept="application/pdf,.pdf" hidden />
            <div id="file-info"></div>
            <div class="progress" id="progress"><div class="progress-bar" id="progress-bar"></div></div>
            <div class="progress-text" id="progress-text"></div>
          </div>

          <div class="form-group">
            <label>封面</label>
            <div class="cover-row">
              <img class="cover-preview" id="cover-preview" src="${escapeHtml(existingCoverUrl || makeSvgCover('', ''))}" alt="封面预览" />
              <div class="cover-actions">
                <button type="button" class="btn btn-ghost" id="btn-cover-upload">更换封面图片</button>
                <input type="file" id="cover-input" accept="image/*" hidden />
                <button type="button" class="btn btn-ghost" id="btn-cover-auto">使用默认封面</button>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label>样册名称 *</label>
            <input class="form-control" id="f-name" maxlength="60"
              value="${escapeHtml(book ? book.name : '')}" placeholder="例如：MDV 多联机选型手册" />
          </div>

          <div class="form-group">
            <label>分类</label>
            <input class="form-control" id="f-category" list="category-list" maxlength="20"
              value="${escapeHtml(book ? book.category : '')}" placeholder="例如：多联机 / 风管机 / 热泵" />
            <datalist id="category-list">
              ${categories.map((c) => `<option value="${escapeHtml(c)}">`).join('')}
            </datalist>
          </div>

          <div class="form-group">
            <label>描述</label>
            <textarea class="form-control" id="f-desc" maxlength="200" placeholder="可选，简要说明样册内容">${escapeHtml(book ? book.description : '')}</textarea>
          </div>

          <div class="form-group">
            <label>排序值（数字越小越靠前）</label>
            <input class="form-control" id="f-order" type="number" min="0"
              value="${book ? escapeHtml(book.order) : books.length + 1}" />
          </div>

          <div class="modal-foot">
            <button class="btn btn-ghost" data-close>取消</button>
            <button class="btn btn-primary" id="btn-save">保 存</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(mask);

    const close = () => mask.remove();
    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('[data-close]')) close();
    });

    const uploadZone = $('#upload-zone', mask);
    const pdfInput = $('#pdf-input', mask);
    const fileInfo = $('#file-info', mask);
    const coverPreview = $('#cover-preview', mask);

    uploadZone.addEventListener('click', () => pdfInput.click());
    pdfInput.addEventListener('change', () => {
      if (pdfInput.files[0]) handlePdf(pdfInput.files[0]);
    });

    /* 拖拽上传 */
    ['dragenter', 'dragover'].forEach((ev) =>
      uploadZone.addEventListener(ev, (e) => {
        e.preventDefault();
        uploadZone.classList.add('dragover');
      }));
    ['dragleave', 'drop'].forEach((ev) =>
      uploadZone.addEventListener(ev, (e) => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
      }));
    uploadZone.addEventListener('drop', (e) => {
      const f = e.dataTransfer.files[0];
      if (f) handlePdf(f);
    });

    async function handlePdf(file) {
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        toast('请选择 PDF 格式文件', 'error');
        return;
      }
      pdfFile = file;
      fileInfo.innerHTML = `
        <div class="selected-file">
          <span>📎</span>
          <span class="sf-name">${escapeHtml(file.name)}</span>
          <span>${formatBytes(file.size)}</span>
        </div>`;

      if (!nameTouched) {
        $('#f-name', mask).value = file.name.replace(/\.pdf$/i, '');
      }

      try {
        coverBlob = await renderPdfCover(file);
        coverPreview.src = URL.createObjectURL(coverBlob);
      } catch (e) {
        toast('封面自动生成失败，可手动上传封面', 'error');
      }
    }

    /* 封面手动上传 / 默认封面 */
    const coverInput = $('#cover-input', mask);
    $('#btn-cover-upload', mask).addEventListener('click', () => coverInput.click());
    coverInput.addEventListener('change', () => {
      const f = coverInput.files[0];
      if (!f) return;
      coverBlob = f;
      coverPreview.src = URL.createObjectURL(f);
    });
    $('#btn-cover-auto', mask).addEventListener('click', () => {
      coverBlob = null;
      const name = $('#f-name', mask).value;
      const cat = $('#f-category', mask).value;
      coverPreview.src = existingCoverUrl || makeSvgCover(name, cat);
    });

    $('#f-name', mask).addEventListener('input', () => { nameTouched = true; });

    /* 保存 */
    $('#btn-save', mask).addEventListener('click', async () => {
      const data = {
        name: $('#f-name', mask).value.trim(),
        category: $('#f-category', mask).value.trim(),
        description: $('#f-desc', mask).value.trim(),
        order: $('#f-order', mask).value
      };
      if (!data.name) { toast('请填写样册名称', 'error'); return; }
      if (!editing && !pdfFile) { toast('请先选择要上传的 PDF 文件', 'error'); return; }

      const bar = $('#progress-bar', mask);
      const wrap = $('#progress', mask);
      const txt = $('#progress-text', mask);
      const saveBtn = $('#btn-save', mask);
      saveBtn.disabled = true;
      saveBtn.textContent = '保存中…';
      wrap.classList.add('show');
      txt.classList.add('show');

      const onProgress = (pct) => {
        bar.style.width = Math.floor(pct) + '%';
        txt.textContent = '上传进度 ' + Math.floor(pct) + '%';
      };

      try {
        if (editing) {
          await Store.updateBook(editing.id, {
            data,
            newPdfFile: pdfFile,
            coverBlob,
            oldPdfId: editing.pdfId,
            oldCoverId: editing.coverId,
            onProgress
          });
        } else {
          await Store.saveBook({ data, pdfFile, coverBlob, onProgress });
        }
        toast('保存成功', 'success');
        close();
        await loadBooks();
      } catch (err) {
        toast('保存失败：' + (err.message || err), 'error');
        saveBtn.disabled = false;
        saveBtn.textContent = '保 存';
      }
    });
  }

  /* ---------------- 删除确认 ---------------- */
  function askDelete(book) {
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `
      <div class="modal" style="max-width:420px">
        <div class="modal-head"><h3>删除确认</h3></div>
        <div class="modal-body">
          <p style="color:#5b6675;font-size:14px">
            确定删除样册「<strong>${escapeHtml(book.name)}</strong>」吗？<br/>
            对应的 PDF 和封面文件将一并删除，且不可恢复。
          </p>
          <div class="modal-foot">
            <button class="btn btn-ghost" data-cancel>取消</button>
            <button class="btn btn-danger" data-confirm>确认删除</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(mask);
    mask.addEventListener('click', async (e) => {
      if (e.target === mask || e.target.closest('[data-cancel]')) {
        mask.remove();
        return;
      }
      if (e.target.closest('[data-confirm]')) {
        try {
          await Store.deleteBook(book);
          toast('已删除', 'success');
          await loadBooks();
        } catch (err) {
          toast('删除失败：' + (err.message || err), 'error');
        }
        mask.remove();
      }
    });
  }

  /* ---------------- 启动：已登录则直接进入 ---------------- */
  const current = Store.currentUser();
  if (current) enterAdmin(current);
})();
