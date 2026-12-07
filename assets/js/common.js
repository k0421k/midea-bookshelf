/* ============================================================
 * common.js — 通用工具 + 数据层（LeanCloud / 本地演示双实现）
 * ============================================================ */
(function () {
  const CFG = window.APP_CONFIG;
  const LC_CFG = CFG.leancloud;
  const isDemo = !LC_CFG || !LC_CFG.appId;
  // 项目根 URL（common.js 位于 assets/js/，上两级即根）
  const ROOT_URL = new URL('../../', document.currentScript.src);

  /* ---------- 工具函数 ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (bytes == null || isNaN(bytes)) return '—';
    if (bytes < 1024) return bytes + ' B';
    const units = ['KB', 'MB', 'GB'];
    let v = bytes / 1024, i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return v.toFixed(v >= 10 ? 0 : 1) + ' ' + units[i];
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  let toastTimer;
  function toast(msg, type) {
    let el = $('#app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      document.body.appendChild(el);
    }
    el.className = 'app-toast show ' + (type || '');
    el.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------- 程序化 SVG 封面（演示/无封面兜底） ---------- */
  const COVER_THEMES = [
    ['#1d6fe0', '#0a3d86'], ['#0a8f8c', '#065250'],
    ['#e8730c', '#9c4306'], ['#6a48c7', '#3a2378'],
    ['#b32764', '#6b1338'], ['#2f8f3e', '#15521f']
  ];

  function hashIndex(str, mod) {
    let h = 0;
    for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) >>> 0;
    return h % mod;
  }

  function makeSvgCover(name, category) {
    const [c1, c2] = COVER_THEMES[hashIndex(name || 'midea', COVER_THEMES.length)];
    const safe = escapeHtml(name || '样册');
    const cat = escapeHtml(category || '产品资料');
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` +
      `</linearGradient></defs>` +
      `<rect width="300" height="400" fill="url(#g)"/>` +
      `<circle cx="260" cy="40" r="90" fill="#ffffff" opacity="0.08"/>` +
      `<circle cx="30" cy="360" r="120" fill="#ffffff" opacity="0.08"/>` +
      `<rect x="28" y="28" width="46" height="6" rx="3" fill="#ffffff" opacity="0.85"/>` +
      `<text x="28" y="300" font-size="26" font-weight="700" fill="#ffffff" ` +
      `font-family="Microsoft YaHei, PingFang SC, sans-serif">` +
      wrapSvgText(safe, 11) + `</text>` +
      `<rect x="28" y="330" width="110" height="28" rx="14" fill="#ffffff" opacity="0.18"/>` +
      `<text x="83" y="349" font-size="14" fill="#ffffff" text-anchor="middle" ` +
      `font-family="Microsoft YaHei, PingFang SC, sans-serif">${cat}</text>` +
      `<text x="28" y="378" font-size="12" fill="#ffffff" opacity="0.75" ` +
      `font-family="Arial, sans-serif">MIDEA HVAC</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function wrapSvgText(text, maxChars) {
    const lines = [];
    let s = text;
    while (s.length > maxChars) { lines.push(s.slice(0, maxChars)); s = s.slice(maxChars); }
    if (s) lines.push(s);
    return lines.slice(0, 2).map((line, i) =>
      `<tspan x="28" dy="${i === 0 ? 0 : 34}">${line}</tspan>`).join('');
  }

  /* ---------- PDF.js 加载与封面生成 ---------- */
  let pdfjsPromise;
  function loadPdfJs() {
    if (pdfjsPromise) return pdfjsPromise;
    pdfjsPromise = import(new URL('vendor/pdfjs/build/pdf.min.mjs', ROOT_URL)).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/build/pdf.worker.min.mjs', ROOT_URL).href;
      return lib;
    });
    return pdfjsPromise;
  }

  async function renderPdfCover(file) {
    const pdfjsLib = await loadPdfJs();
    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    pdf.destroy();
    return new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', 0.85));
  }

  /* ---------- LeanCloud 初始化 ---------- */
  let AV = null;
  if (!isDemo) {
    AV = window.AV;
    AV.init({ appId: LC_CFG.appId, appKey: LC_CFG.appKey, serverURL: LC_CFG.serverURL });
  }

  /* ---------- 数据层：云端实现 ---------- */
  const LcStore = {
    async login(username, password) {
      const u = await AV.User.logIn(username, password);
      return { username: u.getUsername() };
    },
    logout() { AV.User.logOut(); },
    currentUser() {
      const u = AV.User.current();
      return u ? { username: u.getUsername() } : null;
    },

    async listBooks() {
      const q = new AV.Query('Book');
      q.addAscending('order').addDescending('createdAt');
      const list = await q.find();
      return list.map((x) => {
        const pdf = x.get('pdf');
        const cover = x.get('cover');
        return {
          id: x.id,
          name: x.get('name'),
          category: x.get('category') || '未分类',
          description: x.get('description') || '',
          order: x.get('order') || 0,
          size: x.get('size'),
          coverUrl: cover ? cover.url() : makeSvgCover(x.get('name'), x.get('category')),
          pdfUrl: pdf ? pdf.url() : '',
          pdfId: pdf ? pdf.id : null,
          coverId: cover ? cover.id : null,
          createdAt: x.createdAt
        };
      });
    },

    async saveBook(payload) {
      const { data, pdfFile, coverBlob, onProgress } = payload;
      const pdf = new AV.File(safeFileName(pdfFile.name), pdfFile);
      await pdf.save({ onprogress: (e) => onProgress && onProgress(e.percent || 0) });
      let cover = null;
      if (coverBlob) {
        cover = new AV.File('cover-' + Date.now() + '.jpg', coverBlob);
        await cover.save();
      }
      const book = new AV.Object('Book');
      book.set({
        name: data.name, category: data.category || '未分类',
        description: data.description || '', order: Number(data.order) || 0,
        size: pdfFile.size, pdf, cover
      });
      await book.save();
      return book.id;
    },

    async updateBook(id, payload) {
      const { data, newPdfFile, coverBlob, oldPdfId, oldCoverId, onProgress } = payload;
      const book = AV.Object.createWithoutData('Book', id);
      book.set({
        name: data.name, category: data.category || '未分类',
        description: data.description || '', order: Number(data.order) || 0
      });
      if (newPdfFile) {
        const pdf = new AV.File(safeFileName(newPdfFile.name), newPdfFile);
        await pdf.save({ onprogress: (e) => onProgress && onProgress(e.percent || 0) });
        book.set({ pdf, size: newPdfFile.size });
      }
      if (coverBlob) {
        const cover = new AV.File('cover-' + Date.now() + '.jpg', coverBlob);
        await cover.save();
        book.set('cover', cover);
      }
      await book.save();
      const trash = [];
      if (newPdfFile && oldPdfId) trash.push(oldPdfId);
      if (coverBlob && oldCoverId) trash.push(oldCoverId);
      for (const fid of trash) {
        try { await AV.File.createWithoutData(fid).destroy(); } catch (e) { /* 忽略 */ }
      }
    },

    async deleteBook(book) {
      await AV.Object.createWithoutData('Book', book.id).destroy();
      for (const fid of [book.pdfId, book.coverId]) {
        if (!fid) continue;
        try { await AV.File.createWithoutData(fid).destroy(); } catch (e) { /* 忽略 */ }
      }
    }
  };

  /* ---------- 数据层：本地演示实现 ---------- */
  const DEMO_KEY = 'demo_books_v1';
  const DEMO_USER_KEY = 'demo_admin_user';

  function seedDemo() {
    const seeds = [
      { name: 'MDV 多联机产品选型手册', category: '多联机', description: '全系列多联机型号与参数', order: 1, size: 18 * 1024 * 1024 },
      { name: '美的风管机工程样册', category: '风管机', description: '商用风管机机型参数与安装尺寸', order: 2, size: 9 * 1024 * 1024 },
      { name: '空气源热泵机组资料', category: '热泵', description: '采暖热泵系列选型资料', order: 3, size: 12 * 1024 * 1024 }
    ];
    const list = seeds.map((s, i) => ({
      id: 'demo-' + (i + 1),
      ...s,
      coverUrl: makeSvgCover(s.name, s.category),
      pdfUrl: '', demoPdf: true,
      createdAt: new Date(Date.now() - i * 86400000).toISOString()
    }));
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    return list;
  }

  function demoLoad() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (!raw) return seedDemo();
      return JSON.parse(raw);
    } catch (e) { return seedDemo(); }
  }

  const DemoStore = {
    async login() {
      const user = { username: '演示管理员' };
      sessionStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
      return user;
    },
    logout() { sessionStorage.removeItem(DEMO_USER_KEY); },
    currentUser() {
      try { return JSON.parse(sessionStorage.getItem(DEMO_USER_KEY)); } catch (e) { return null; }
    },

    async listBooks() {
      return demoLoad().sort((a, b) => (a.order - b.order) ||
        new Date(b.createdAt) - new Date(a.createdAt));
    },

    async saveBook(payload) {
      const { data, coverBlob } = payload;
      const list = demoLoad();
      let coverUrl = makeSvgCover(data.name, data.category);
      if (coverBlob) coverUrl = await blobToDataUrl(coverBlob);
      const book = {
        id: 'demo-' + Date.now(),
        name: data.name, category: data.category || '未分类',
        description: data.description || '', order: Number(data.order) || 0,
        size: payload.pdfFile ? payload.pdfFile.size : 0,
        coverUrl, pdfUrl: '', demoPdf: true,
        createdAt: new Date().toISOString()
      };
      list.push(book);
      localStorage.setItem(DEMO_KEY, JSON.stringify(list));
      return book.id;
    },

    async updateBook(id, payload) {
      const { data, coverBlob } = payload;
      const list = demoLoad();
      const book = list.find((x) => x.id === id);
      if (!book) throw new Error('记录不存在');
      Object.assign(book, {
        name: data.name, category: data.category || '未分类',
        description: data.description || '', order: Number(data.order) || 0
      });
      if (payload.newPdfFile) book.size = payload.newPdfFile.size;
      if (coverBlob) book.coverUrl = await blobToDataUrl(coverBlob);
      localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    },

    async deleteBook(book) {
      const list = demoLoad().filter((x) => x.id !== book.id);
      localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    }
  };

  function safeFileName(name) {
    return String(name).replace(/[\\/:*?"<>|]/g, '_');
  }

  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  window.App = {
    isDemo,
    $, $$, escapeHtml, formatBytes, debounce, toast,
    makeSvgCover, renderPdfCover, loadPdfJs,
    Store: isDemo ? DemoStore : LcStore
  };
})();
