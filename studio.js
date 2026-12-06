/* 方寸工坊 · 交互式图像工作台
 * photo-editor / screenshot-studio 深度实现
 * 全部本地处理，不上传任何文件
 */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = s => window.toast && window.toast(s);
  const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
  const readData = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  const toBlob = (c, type = 'image/png', q = .92) => new Promise(res => c.toBlob(res, type, q));

  // ============ 通用：调整引擎 ============
  // 非破坏性参数，作用在原图像素上；返回新 canvas
  function applyAdjust(src, p) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    const exp = Math.pow(2, p.exposure / 100), bright = p.brightness, contrast = (p.contrast + 100) / 100;
    const hi = p.highlights / 100, sh = p.shadows / 100, sat = (p.saturation + 100) / 100;
    const vib = p.vibrance / 100, temp = p.temperature / 100, tint = p.tint / 100;
    const sharp = p.sharpness / 100, blur = p.blur, vig = p.vignette / 100, grain = p.grain / 100;
    const cx = c.width / 2, cy = c.height / 2, maxR = Math.sqrt(cx * cx + cy * cy);
    for (let i = 0; i < a.length; i += 4) {
      let r = a[i], g = a[i + 1], b = a[i + 2];
      // 曝光 + 亮度
      r *= exp; g *= exp; b *= exp;
      r += bright; g += bright; b += bright;
      // 高光 / 阴影（按亮度加权）
      const lum = (r * .299 + g * .587 + b * .114) / 255;
      const hl = Math.max(0, (lum - .5) * 2), sl = Math.max(0, (.5 - lum) * 2);
      r += 255 * hi * hl * .3; g += 255 * hi * hl * .3; b += 255 * hi * hl * .3;
      r += 255 * sh * sl * .3; g += 255 * sh * sl * .3; b += 255 * sh * sl * .3;
      // 对比度
      r = (r - 128) * contrast + 128; g = (g - 128) * contrast + 128; b = (b - 128) * contrast + 128;
      // 饱和度 + 自然度
      let l = r * .299 + g * .587 + b * .114;
      r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
      const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      const vibK = 1 + vib * chroma * .8;
      r = l + (r - l) * vibK; g = l + (g - l) * vibK; b = l + (b - l) * vibK;
      // 色温 / 色调
      r += temp * 26; g += temp * 5; b -= temp * 26;
      r += tint * 18; b += tint * 18; g -= tint * 12;
      // 锐化（简单邻域卷积的近似：提升局部对比）
      if (sharp > 0) { const edge = (r - l) * sharp * .35; r += edge; g -= edge * .12; b -= edge * .12; }
      // 暗角
      if (vig) {
        const px = (i / 4) % c.width, py = Math.floor((i / 4) / c.width);
        const dist = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2) / maxR;
        const k = 1 - vig * Math.pow(clamp((dist - .35) / .65, 0, 1), 1.6) * .9;
        r *= k; g *= k; b *= k;
      }
      // 颗粒
      if (grain) { const n = (Math.random() - .5) * 255 * grain * .16; r += n; g += n; b += n; }
      a[i] = clamp(r, 0, 255); a[i + 1] = clamp(g, 0, 255); a[i + 2] = clamp(b, 0, 255);
    }
    x.putImageData(d, 0, 0);
    if (blur > 0) {
      const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
      t.getContext('2d').drawImage(c, 0, 0);
      x.clearRect(0, 0, c.width, c.height);
      x.filter = `blur(${blur * .32}px)`; x.drawImage(t, 0, 0); x.filter = 'none';
    }
    return c;
  }
  const ADJ_DEFAULTS = { exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, sharpness: 0, blur: 0, vignette: 0, grain: 0 };
  const ADJ_GROUPS = [
    { name: '光线', items: [['exposure', '曝光', -100, 100], ['brightness', '亮度', -100, 100], ['contrast', '对比度', -100, 100], ['highlights', '高光', -100, 100], ['shadows', '阴影', -100, 100]] },
    { name: '色彩', items: [['saturation', '饱和度', -100, 100], ['vibrance', '自然度', -100, 100], ['temperature', '色温', -100, 100], ['tint', '色调', -100, 100]] },
    { name: '细节', items: [['sharpness', '锐化', 0, 100], ['blur', '模糊', 0, 100]] },
    { name: '效果', items: [['vignette', '暗角', 0, 100], ['grain', '颗粒', 0, 100]] }
  ];
  const FILTERS = {
    '原图': {}, '电影': { contrast: 14, saturation: -10, temperature: -8, vignette: 18 },
    '暖调': { temperature: 26, saturation: 10, brightness: 4 }, '冷调': { temperature: -26, saturation: 4 },
    '复古': { saturation: -22, temperature: 18, contrast: -8, grain: 24, vignette: 22 }, '黑白': { saturation: -100, contrast: 14 },
    '褪色': { contrast: -25, saturation: -32, brightness: 8 }, '戏剧': { contrast: 38, saturation: 16, vignette: 30 },
    '单色': { saturation: -100, contrast: 6 }, '怀旧': { temperature: 20, saturation: -12, grain: 16, vignette: 12 },
    '胶片': { contrast: 10, grain: 20, temperature: 6, vignette: 14 }, '哑光': { contrast: -18, saturation: -14, shadows: 20 }
  };
  const FILTER_THUMB = { '原图': '#4a76b8', '电影': '#28548f', '暖调': '#d08b4a', '冷调': '#2a7fa8', '复古': '#7b7568', '黑白': '#3a3a3a', '褪色': '#8b93a8', '戏剧': '#1c3f6e', '单色': '#555', '怀旧': '#8a7548', '胶片': '#3f6a8a', '哑光': '#8192ad' };
  const ASPECTS = [['自由', 0], ['原始', -1], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 1.5], ['16:9', 16 / 9], ['4:5', .8], ['9:16', 9 / 16]];

  // ============ 图片编辑器 ============
  function mountPhotoEditor(root) {
    const state = {
      img: null, fileName: '', adj: { ...ADJ_DEFAULTS }, filter: '原图',
      crop: null, cropRatio: 0, straighten: 0, perspectiveV: 0, perspectiveH: 0,
      tool: 'select', zoom: 1, objects: [], selected: null, undo: [], redo: [],
      frame: 'none', frameColor: '#ffffff', radius: 0, drawing: false
    };
    const TOOLS = [
      ['select', '选择移动', '↖'], ['crop', '裁剪旋转', '⛏'], ['adjust', '调整', '☷'], ['filter', '滤镜', '◈'],
      ['text', '文字', 'T'], ['rect', '矩形', '□'], ['ellipse', '椭圆', '○'], ['arrow', '箭头', '↗'],
      ['line', '直线', '╱'], ['brush', '画笔', '✎'], ['eraser', '橡皮', '⌫'], ['frame', '边框', '▣'], ['layers', '图层', '▤']
    ];
    root.innerHTML = `
      <div class="studio" id="studio">
        <div class="studio-top">
          <div class="studio-title"><strong>图片编辑器</strong><span id="stFile">尚未打开图片</span></div>
          <div class="studio-top-actions">
            <button class="btn btn-sm" id="stUndo" title="撤销 Ctrl+Z">↶ 撤销</button>
            <button class="btn btn-sm" id="stRedo" title="重做 Ctrl+Y">↷ 重做</button>
            <button class="btn btn-sm" id="stOpen">打开图片</button>
            <button class="btn btn-sm" id="stExport">导出</button>
          </div>
        </div>
        <div class="studio-body">
          <div class="studio-tools">${TOOLS.map(([id, name, ico]) => `<button class="st-tool ${id === 'select' ? 'active' : ''}" data-tool="${id}" title="${name}"><span>${ico}</span><small>${name}</small></button>`).join('')}</div>
          <div class="studio-canvas-wrap" id="stCanvasWrap">
            <div id="stDrop" class="studio-drop"><span class="dz-icon">⇪</span><strong>把图片拖到这里开始编辑</strong><p>也可以点击右上角「打开图片」，或直接 Ctrl+V 粘贴截图</p><button class="btn btn-primary btn-sm" id="stChoose">选择图片</button></div>
            <canvas id="stCanvas" style="display:none"></canvas>
          </div>
          <div class="studio-panel" id="stPanel"></div>
        </div>
        <div class="studio-bottom" id="stBottom" style="display:none">
          <button class="btn btn-sm" id="zoomOut">−</button>
          <button class="btn btn-sm zoom-preset" data-z="0.25">25%</button><button class="btn btn-sm zoom-preset" data-z="0.5">50%</button><button class="btn btn-sm zoom-preset" data-z="1">100%</button><button class="btn btn-sm zoom-preset" data-z="2">200%</button>
          <button class="btn btn-sm" id="zoomIn">＋</button><button class="btn btn-sm" id="zoomFit">适应窗口</button>
          <span id="zoomLabel" style="font-family:var(--mono);font-size:12px;color:var(--muted)">100%</span>
          <span style="margin-left:auto;font-size:12px;color:var(--muted)" id="stDim"></span>
        </div>
      </div>
      <input type="file" id="stFileInput" accept="image/*" hidden>`;

    const canvas = $('#stCanvas', root), ctx = canvas.getContext('2d');
    const wrap = $('#stCanvasWrap', root), panel = $('#stPanel', root);
    const fileInput = $('#stFileInput', root);

    function snapshot() { state.undo.push(JSON.stringify({ adj: state.adj, filter: state.filter, objects: state.objects, frame: state.frame, frameColor: state.frameColor, radius: state.radius, crop: state.crop, straighten: state.straighten, perspectiveV: state.perspectiveV, perspectiveH: state.perspectiveH })); if (state.undo.length > 40) state.undo.shift(); state.redo.length = 0; updateUndo(); }
    function restore(str) { const s = JSON.parse(str); Object.assign(state, s); renderPanel(); setCanvasSize(); render(); updateUndo(); }
    function updateUndo() { $('#stUndo', root).disabled = !state.undo.length; $('#stRedo', root).disabled = !state.redo.length; }
    $('#stUndo', root).onclick = () => { if (!state.undo.length) return; state.redo.push(JSON.stringify({ adj: state.adj, filter: state.filter, objects: state.objects, frame: state.frame, frameColor: state.frameColor, radius: state.radius, crop: state.crop, straighten: state.straighten, perspectiveV: state.perspectiveV, perspectiveH: state.perspectiveH })); restore(state.undo.pop()); };
    $('#stRedo', root).onclick = () => { if (!state.redo.length) return; state.undo.push(JSON.stringify({ adj: state.adj, filter: state.filter, objects: state.objects, frame: state.frame, frameColor: state.frameColor, radius: state.radius, crop: state.crop, straighten: state.straighten, perspectiveV: state.perspectiveV, perspectiveH: state.perspectiveH })); restore(state.redo.pop()); };
    document.addEventListener('keydown', e => {
      if (!state.img || !root.isConnected) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $('#stUndo', root).click(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); $('#stRedo', root).click(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteClipboard(); }
    });

    async function openFile(f) {
      if (!f || !f.type.startsWith('image/')) { T('请选择图片文件'); return; }
      const url = await readData(f);
      try {
        state.img = await loadImage(url); state.fileName = f.name;
        state.adj = { ...ADJ_DEFAULTS }; state.filter = '原图'; state.crop = null; state.objects = [];
        state.undo = []; state.redo = []; state.zoom = 1;
        $('#stDrop', root).style.display = 'none'; canvas.style.display = 'block';
        $('#stBottom', root).style.display = 'flex';
        $('#stFile', root).textContent = `${f.name} · ${fmtSize(f.size)}`;
        $('#stDim', root).textContent = `${state.img.width} × ${state.img.height} px`;
        fit(); render(); renderPanel();
      } catch (e) { T('图片打开失败：' + e.message); }
    }
    async function pasteClipboard() {
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) { const t = it.types.find(x => x.startsWith('image/')); if (t) { const b = await it.getType(t).then(r => r.blob()); b.name = 'pasted.png'; await openFile(b); return; } }
        T('剪贴板里没有图片');
      } catch { T('无法读取剪贴板，请用打开文件按钮'); }
    }
    $('#stChoose', root).onclick = () => fileInput.click();
    $('#stOpen', root).onclick = () => fileInput.click();
    fileInput.onchange = () => openFile(fileInput.files[0]);
    wrap.ondragover = e => { e.preventDefault(); };
    wrap.ondrop = e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); };
    wrap.addEventListener('paste', e => { const f = e.clipboardData?.files?.[0]; if (f) openFile(f); });
    document.addEventListener('paste', e => { if (!root.isConnected || !$('#stDrop', root) || $('#stDrop', root).style.display !== 'none') return; const f = e.clipboardData?.files?.[0]; if (f) openFile(f); });

    function fit() {
      if (!state.img) return;
      const availW = wrap.clientWidth - 60, availH = wrap.clientHeight - 60;
      const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
      state.zoom = Math.min(availW / baseW, availH / baseH, 1);
      setCanvasSize();
    }
    function setCanvasSize() {
      if (!state.img) return;
      const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
      const pad = state.frame === 'polaroid' ? 60 : state.frame === 'border' ? 28 : 0;
      canvas.style.width = Math.round((baseW + pad * 2) * state.zoom) + 'px';
      canvas.style.height = Math.round((baseH + pad * 2) * state.zoom) + 'px';
      $('#zoomLabel', root).textContent = Math.round(state.zoom * 100) + '%';
    }
    function setZoom(z) { state.zoom = clamp(z, .1, 4); setCanvasSize(); }
    $('#zoomIn', root).onclick = () => setZoom(state.zoom * 1.25);
    $('#zoomOut', root).onclick = () => setZoom(state.zoom / 1.25);
    $('#zoomFit', root).onclick = fit;
    $$('.zoom-preset', root).forEach(b => b.onclick = () => setZoom(+b.dataset.z));

    // 画布交互：裁剪拖拽 / 对象拖动 / 画笔绘制
    function canvasPos(e) {
      const r = canvas.getBoundingClientRect();
      const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
      return { x: (e.clientX - r.left) / r.width * baseW, y: (e.clientY - r.top) / r.height * baseH };
    }
    canvas.onpointerdown = e => {
      if (!state.img) return;
      const p = canvasPos(e);
      if (state.tool === 'crop') { state._cropStart = p; state._cropCur = p; state.drawing = true; canvas.setPointerCapture(e.pointerId); return; }
      if (['rect', 'ellipse', 'arrow', 'line'].includes(state.tool)) { state._shapeStart = p; state._shapeCur = p; state.drawing = true; canvas.setPointerCapture(e.pointerId); return; }
      if (state.tool === 'brush' || state.tool === 'eraser') { state._path = [[p.x, p.y]]; state.drawing = true; canvas.setPointerCapture(e.pointerId); return; }
      if (state.tool === 'select') {
        const hit = [...state.objects].reverse().find(o => p.x >= o.x && p.x <= o.x + (o.w || 120) && p.y >= o.y && p.y <= o.y + (o.h || 40));
        state.selected = hit || null; state._dragObj = hit; state._dragOff = hit ? { dx: p.x - hit.x, dy: p.y - hit.y } : null;
        renderLayerList();
        if (hit) { canvas.setPointerCapture(e.pointerId); render(); }
      }
    };
    canvas.onpointermove = e => {
      if (!state.drawing || !state.img) return;
      const p = canvasPos(e);
      if (state.tool === 'crop') { state._cropCur = p; render(); }
      else if (state._shapeStart) { state._shapeCur = p; render(); }
      else if (state._path) { state._path.push([p.x, p.y]); render(); }
      else if (state._dragObj) { state._dragObj.x = p.x - state._dragOff.dx; state._dragObj.y = p.y - state._dragOff.dy; render(); }
    };
    canvas.onpointerup = e => {
      if (!state.drawing) return;
      state.drawing = false;
      if (state.tool === 'crop' && state._cropStart) {
        const a = state._cropStart, b = state._cropCur;
        const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
        if (w > 10 && h > 10) { snapshot(); state.crop = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w, h }; fit(); }
        state._cropStart = state._cropCur = null;
      } else if (state._shapeStart && ['rect', 'ellipse', 'arrow', 'line'].includes(state.tool)) {
        const a = state._shapeStart, b = state._shapeCur;
        if (Math.abs(b.x - a.x) > 3 || Math.abs(b.y - a.y) > 3) {
          snapshot();
          state.objects.push({ type: state.tool, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), x2: b.x, y2: b.y, color: $('#objColor', root)?.value || '#c3402f', width: +($('#objWidth', root)?.value || 4) });
        }
        state._shapeStart = state._shapeCur = null; renderLayerList();
      } else if (state._path) {
        if (state._path.length > 1) { snapshot(); state.objects.push({ type: state.tool === 'eraser' ? 'eraser' : 'brush', path: state._path.slice(), color: $('#objColor', root)?.value || '#c3402f', width: +($('#objWidth', root)?.value || 4) }); }
        state._path = null; renderLayerList();
      } else if (state._dragObj) { snapshot(); state._dragObj = null; }
      render();
    };

    function render() {
      if (!state.img) return;
      const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
      const pad = state.frame === 'polaroid' ? 60 : state.frame === 'border' ? 28 : 0;
      const W = Math.round((baseW + pad * 2) * state.zoom), H = Math.round((baseH + pad * 2) * state.zoom);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.save(); ctx.scale(state.zoom, state.zoom);
      ctx.clearRect(0, 0, baseW + pad * 2, baseH + pad * 2);
      // 边框背景
      if (pad) { ctx.fillStyle = state.frameColor; ctx.fillRect(0, 0, baseW + pad * 2, baseH + pad * 2); }
      ctx.save(); ctx.beginPath();
      if (state.radius) ctx.roundRect(pad, pad, baseW, baseH, state.radius); else ctx.rect(pad, pad, baseW, baseH);
      ctx.clip();
      // 透视变换（水平/垂直倾斜用分段绘制近似）
      ctx.save();
      ctx.translate(pad + baseW / 2, pad + baseH / 2);
      ctx.rotate(state.straighten * Math.PI / 180);
      ctx.transform(1, state.perspectiveV / 400, state.perspectiveH / 400, 1, 0, 0);
      ctx.translate(-(pad + baseW / 2), -(pad + baseH / 2));
      let adj = { ...state.adj };
      if (state.filter !== '原图' && FILTERS[state.filter]) { const f = FILTERS[state.filter]; adj = { ...adj }; for (const k in f) adj[k] = clamp((adj[k] || 0) + f[k], -100, 100); }
      const needsAdjust = Object.values(adj).some(v => v !== 0);
      const src = needsAdjust ? applyAdjust(state.img, adj) : state.img;
      ctx.drawImage(src, pad - (state.crop ? state.crop.x : 0), pad - (state.crop ? state.crop.y : 0), state.img.width, state.img.height);
      ctx.restore();
      // 对象
      for (const o of state.objects) drawObject(ctx, o, state.selected === o);
      if (state._shapeStart && state._shapeCur && ['rect', 'ellipse', 'arrow', 'line'].includes(state.tool)) drawObject(ctx, { type: state.tool, x: Math.min(state._shapeStart.x, state._shapeCur.x), y: Math.min(state._shapeStart.y, state._shapeCur.y), w: Math.abs(state._shapeCur.x - state._shapeStart.x), h: Math.abs(state._shapeCur.y - state._shapeStart.y), x2: state._shapeCur.x, y2: state._shapeCur.y, color: $('#objColor', root)?.value || '#c3402f', width: 3 }, false);
      if (state._path) drawObject(ctx, { type: 'brush', path: state._path, color: $('#objColor', root)?.value || '#c3402f', width: 4 }, false);
      ctx.restore();
      // 裁剪框
      if (state.tool === 'crop') {
        ctx.save();
        const cr = state._cropStart && state._cropCur ? { x: Math.min(state._cropStart.x, state._cropCur.x), y: Math.min(state._cropStart.y, state._cropCur.y), w: Math.abs(state._cropCur.x - state._cropStart.x), h: Math.abs(state._cropCur.y - state._cropStart.y) } : state.crop;
        if (cr && cr.w > 2) {
          ctx.fillStyle = 'rgba(0,0,0,.42)';
          ctx.fillRect(0, 0, baseW, cr.y); ctx.fillRect(0, cr.y + cr.h, baseW, baseH - cr.y - cr.h);
          ctx.fillRect(0, cr.y, cr.x, cr.h); ctx.fillRect(cr.x + cr.w, cr.y, baseW - cr.x - cr.w, cr.h);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(cr.x, cr.y, cr.w, cr.h);
          ctx.beginPath(); ctx.moveTo(cr.x + cr.w / 3, cr.y); ctx.lineTo(cr.x + cr.w / 3, cr.y + cr.h); ctx.moveTo(cr.x + cr.w * 2 / 3, cr.y); ctx.lineTo(cr.x + cr.w * 2 / 3, cr.y + cr.h); ctx.moveTo(cr.x, cr.y + cr.h / 3); ctx.lineTo(cr.x + cr.w, cr.y + cr.h / 3); ctx.moveTo(cr.x, cr.y + cr.h * 2 / 3); ctx.lineTo(cr.x + cr.w, cr.y + cr.h * 2 / 3); ctx.stroke();
          if (state.crop) { ctx.fillStyle = '#20252b'; ctx.fillRect(cr.x + cr.w / 2 - 30, cr.y + cr.h + 6, 60, 16); ctx.fillStyle = '#fff'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${Math.round(cr.w)} × ${Math.round(cr.h)}`, cr.x + cr.w / 2, cr.y + cr.h + 18); }
        }
        ctx.restore();
      }
      ctx.restore();
    }
    function drawObject(ctx, o, selected) {
      ctx.save(); ctx.strokeStyle = o.color || '#c3402f'; ctx.fillStyle = o.color || '#c3402f'; ctx.lineWidth = o.width || 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (o.type === 'rect') ctx.strokeRect(o.x, o.y, o.w, o.h);
      else if (o.type === 'ellipse') { ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.max(1, o.w / 2), Math.max(1, o.h / 2), 0, 0, 7); ctx.stroke(); }
      else if (o.type === 'line') { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x2, o.y2); ctx.stroke(); }
      else if (o.type === 'arrow') {
        const a = Math.atan2(o.y2 - o.y, o.x2 - o.x);
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x2, o.y2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(o.x2, o.y2); ctx.lineTo(o.x2 - 12 * Math.cos(a - .5), o.y2 - 12 * Math.sin(a - .5)); ctx.lineTo(o.x2 - 12 * Math.cos(a + .5), o.y2 - 12 * Math.sin(a + .5)); ctx.closePath(); ctx.fill();
      } else if ((o.type === 'brush' || o.type === 'eraser') && o.path) {
        if (o.type === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = (o.width || 4) * 3; }
        ctx.beginPath(); ctx.moveTo(o.path[0][0], o.path[0][1]); o.path.slice(1).forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke();
      } else if (o.type === 'text') {
        ctx.font = `${o.bold ? 'bold ' : ''}${o.size || 40}px ${o.font === 'serif' ? '"Songti SC",serif' : 'sans-serif'}`;
        ctx.textAlign = o.align || 'left';
        ctx.fillStyle = o.color || '#ffffff';
        if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 6; }
        if (o.outline) { ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(o.text, o.x, o.y); }
        ctx.fillText(o.text, o.x, o.y);
      }
      if (selected) { ctx.strokeStyle = '#1f6d68'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(o.x - 4, o.y - 4, (o.w || 60) + 8, (o.h || 30) + 8); }
      ctx.restore();
    }

    function renderPanel() {
      const t = state.tool;
      if (t === 'adjust') {
        panel.innerHTML = `<h3>调整</h3><p class="st-hint">双击滑块标签可重置。所有调整都可撤销。</p>` +
          ADJ_GROUPS.map(g => `<div class="st-group"><h4>${g.name}</h4>${g.items.map(([k, n, min, max]) => `<div class="st-slider"><label data-reset="${k}">${n}</label><input type="range" data-adj="${k}" min="${min}" max="${max}" value="${state.adj[k]}"><output>${state.adj[k]}</output></div>`).join('')}</div>`).join('') +
          `<button class="btn btn-sm" id="stResetAdj" style="width:100%;margin-top:10px">重置全部调整</button>`;
        $$('[data-adj]', panel).forEach(inp => { inp.oninput = () => { const k = inp.dataset.adj; state.adj[k] = +inp.value; inp.nextElementSibling.textContent = inp.value; render(); }; inp.onchange = () => snapshot(); });
        $$('[data-reset]', panel).forEach(l => l.ondblclick = () => { const k = l.dataset.reset; state.adj[k] = 0; renderPanel(); render(); });
        $('#stResetAdj', panel).onclick = () => { snapshot(); state.adj = { ...ADJ_DEFAULTS }; renderPanel(); render(); };
      } else if (t === 'filter') {
        panel.innerHTML = `<h3>滤镜</h3><p class="st-hint">在调整基础上叠加风格，可随时切换。</p><div class="st-filters">${Object.keys(FILTERS).map(n => `<button class="st-filter ${state.filter === n ? 'active' : ''}" data-filter="${n}"><span style="background:${FILTER_THUMB[n]}"></span><small>${n}</small></button>`).join('')}</div>`;
        $$('.st-filter', panel).forEach(b => b.onclick = () => { snapshot(); state.filter = b.dataset.filter; renderPanel(); render(); });
      } else if (t === 'crop') {
        panel.innerHTML = `<h3>裁剪 · 旋转 · 透视</h3>
          <div class="st-group"><h4>宽高比</h4><div class="st-chips">${ASPECTS.map(([n, v]) => `<button class="st-chip ${state.cropRatio === v ? 'active' : ''}" data-ratio="${v}">${n}</button>`).join('')}</div></div>
          <div class="st-group"><h4>旋转与翻转</h4><div class="st-chips">
            <button class="st-chip" id="rotL" title="向左旋转 90°">↺ 左转</button><button class="st-chip" id="rotR" title="向右旋转 90°">↻ 右转</button>
            <button class="st-chip" id="flipH">⇋ 水平翻转</button><button class="st-chip" id="flipV">⇵ 垂直翻转</button></div>
            <div class="st-slider"><label>拉直</label><input type="range" id="straighten" min="-45" max="45" value="${state.straighten}"><output>${state.straighten}°</output></div></div>
          <div class="st-group"><h4>透视</h4>
            <div class="st-slider"><label>垂直</label><input type="range" id="pV" min="-100" max="100" value="${state.perspectiveV}"><output>${state.perspectiveV}</output></div>
            <div class="st-slider"><label>水平</label><input type="range" id="pH" min="-100" max="100" value="${state.perspectiveH}"><output>${state.perspectiveH}</output></div></div>
          <p class="st-hint">在画布上拖拽框选裁剪区域，按空格可平移。</p>
          <div class="st-chips"><button class="btn btn-sm" id="cropReset">重置</button><button class="btn btn-primary btn-sm" id="cropDone">应用裁剪</button></div>`;
        $$('.st-chip[data-ratio]', panel).forEach(b => b.onclick = () => {
          state.cropRatio = +b.dataset.ratio;
          if (state.cropRatio > 0 && state.img) { const w = Math.min(state.img.width, state.img.height * state.cropRatio), h = w / state.cropRatio; state.crop = { x: (state.img.width - w) / 2, y: (state.img.height - h) / 2, w, h }; }
          else if (state.cropRatio === -1) state.crop = null;
          renderPanel(); setCanvasSize(); render();
        });
        const rotate = deg => { snapshot(); const c = document.createElement('canvas'), im = state.img; c.width = Math.abs(deg) === 90 ? im.height : im.width; c.height = Math.abs(deg) === 90 ? im.width : im.height; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(im, -im.width / 2, -im.height / 2); state.img = c; state.crop = null; setCanvasSize(); render(); };
        $('#rotL', panel).onclick = () => rotate(-90); $('#rotR', panel).onclick = () => rotate(90);
        $('#flipH', panel).onclick = () => { snapshot(); const c = document.createElement('canvas'); c.width = state.img.width; c.height = state.img.height; const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(state.img, 0, 0); state.img = c; render(); };
        $('#flipV', panel).onclick = () => { snapshot(); const c = document.createElement('canvas'); c.width = state.img.width; c.height = state.img.height; const x = c.getContext('2d'); x.translate(0, c.height); x.scale(1, -1); x.drawImage(state.img, 0, 0); state.img = c; render(); };
        [['straighten', 'straighten', '°'], ['pV', 'perspectiveV', ''], ['pH', 'perspectiveH', '']].forEach(([id, key, unit]) => { const el = $('#' + id, panel); el.oninput = () => { state[key] = +el.value; el.nextElementSibling.textContent = el.value + unit; render(); }; el.onchange = () => snapshot(); });
        $('#cropReset', panel).onclick = () => { snapshot(); state.crop = null; state.cropRatio = 0; state.straighten = 0; state.perspectiveV = 0; state.perspectiveH = 0; renderPanel(); setCanvasSize(); render(); };
        $('#cropDone', panel).onclick = () => { T('已应用裁剪'); state.tool = 'select'; $$('.st-tool', root).forEach(b => b.classList.toggle('active', b.dataset.tool === 'select')); renderPanel(); };
      } else if (t === 'text') {
        panel.innerHTML = `<h3>添加文字</h3>
          <div class="field"><label>文字内容</label><textarea id="txtText" class="small" style="min-height:70px">双击编辑文字</textarea></div>
          <div class="field"><label>字体</label><select id="txtFont"><option value="sans">黑体 · 无衬线</option><option value="serif">宋体 · 衬线</option></select></div>
          <div class="field"><label>字重</label><select id="txtWeight"><option value="normal">常规</option><option value="bold" selected>加粗</option></select></div>
          <div class="field"><label>字号 <span id="txtSizeVal">48</span> px</label><input type="range" id="txtSize" min="12" max="160" value="48" style="width:100%"></div>
          <div class="field"><label>颜色 <input type="color" id="txtColor" value="#ffffff" style="width:52px;height:30px;padding:0;border:none;background:none"></label></div>
          <div class="st-chips"><button class="st-chip" data-align="left">左对齐</button><button class="st-chip active" data-align="center">居中</button><button class="st-chip" data-align="right">右对齐</button></div>
          <div class="st-checks"><label><input type="checkbox" id="txtItalic"> 斜体</label><label><input type="checkbox" id="txtShadow" checked> 阴影</label><label><input type="checkbox" id="txtOutline"> 描边</label></div>
          <button class="btn btn-primary btn-sm" id="txtAdd" style="width:100%;margin-top:12px">添加到图片</button>
          <hr style="border:none;border-top:1px solid var(--line);margin:18px 0">
          <h4>图层 <small id="txtLayerCount">0</small></h4><div id="txtLayers" class="st-layers"></div>`;
        let align = 'center';
        $$('[data-align]', panel).forEach(b => b.onclick = () => { align = b.dataset.align; $$('[data-align]', panel).forEach(x => x.classList.toggle('active', x === b)); });
        $('#txtSize', panel).oninput = e => $('#txtSizeVal', panel).textContent = e.target.value;
        $('#txtAdd', panel).onclick = () => {
          snapshot();
          const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
          state.objects.push({ type: 'text', text: $('#txtText', panel).value, x: align === 'left' ? 40 : align === 'right' ? baseW - 40 : baseW / 2, y: baseH / 2, size: +$('#txtSize', panel).value, font: $('#txtFont', panel).value, bold: $('#txtWeight', panel).value === 'bold', align, italic: $('#txtItalic', panel).checked, shadow: $('#txtShadow', panel).checked, outline: $('#txtOutline', panel).checked, color: $('#txtColor', panel).value });
          renderLayerList(); render(); T('文字已添加，可用「选择移动」拖动');
        };
        renderLayerList();
      } else if (['rect', 'ellipse', 'arrow', 'line', 'brush', 'eraser'].includes(t)) {
        const names = { rect: '矩形', ellipse: '椭圆', arrow: '箭头', line: '直线', brush: '画笔', eraser: '橡皮' };
        panel.innerHTML = `<h3>${names[t]}</h3><p class="st-hint">在画布上拖拽绘制。松开后可继续用「选择移动」调整位置。</p>
          <div class="field"><label>颜色 ${t === 'eraser' ? '（橡皮无效）' : ''}</label><input type="color" id="objColor" value="#c3402f" style="width:80px;height:36px;padding:2px"></div>
          <div class="field"><label>粗细 <span id="objWidthVal">4</span> px</label><input type="range" id="objWidth" min="1" max="40" value="4" style="width:100%"></div>
          <hr style="border:none;border-top:1px solid var(--line);margin:18px 0"><h4>图层</h4><div id="stLayers" class="st-layers"></div>`;
        $('#objWidth', panel).oninput = e => $('#objWidthVal', panel).textContent = e.target.value;
        renderLayerList();
      } else if (t === 'frame') {
        const frames = [['none', '无边框'], ['border', '纯色边框'], ['polaroid', '拍立得']];
        panel.innerHTML = `<h3>边框与圆角</h3><div class="st-chips">${frames.map(([v, n]) => `<button class="st-chip ${state.frame === v ? 'active' : ''}" data-frame="${v}">${n}</button>`).join('')}</div>
          <div class="field"><label>边框颜色</label><input type="color" id="frameColor" value="${state.frameColor}" style="width:80px;height:36px;padding:2px"></div>
          <div class="field"><label>圆角 <span id="radiusVal">${state.radius}</span> px</label><input type="range" id="radius" min="0" max="120" value="${state.radius}" style="width:100%"></div>`;
        $$('[data-frame]', panel).forEach(b => b.onclick = () => { state.frame = b.dataset.frame; renderPanel(); setCanvasSize(); render(); });
        $('#frameColor', panel).oninput = e => { state.frameColor = e.target.value; render(); };
        $('#radius', panel).oninput = e => { state.radius = +e.target.value; $('#radiusVal', panel).textContent = e.target.value; render(); };
      } else if (t === 'layers') {
        panel.innerHTML = `<h3>图层</h3><p class="st-hint">文字、形状、画笔笔迹都作为独立图层，可删除。</p><div id="stLayers" class="st-layers"></div>`;
        renderLayerList();
      } else {
        panel.innerHTML = `<h3>选择移动</h3><p class="st-hint">点击画布上的文字或形状即可选中并拖动。左侧工具栏可切换到裁剪、调整、滤镜、文字、画笔等工具。</p>
          <div class="st-group"><h4>快捷键</h4><div class="st-keys"><div><kbd>Ctrl</kbd> + <kbd>Z</kbd><span>撤销</span></div><div><kbd>Ctrl</kbd> + <kbd>Y</kbd><span>重做</span></div><div><kbd>Ctrl</kbd> + <kbd>V</kbd><span>粘贴截图</span></div></div></div>
          <div class="st-group"><h4>图片信息</h4><div class="st-hint" id="stInfo"></div></div>`;
        if (state.img) $('#stInfo', panel).textContent = `${state.fileName} · ${state.img.width} × ${state.img.height} · ${state.objects.length} 个图层`;
      }
    }
    function renderLayerList() {
      const box = $('#stLayers', panel) || $('#txtLayers', panel);
      if (!box) return;
      const count = $('#txtLayerCount', panel) || $('#stLayerCount', panel);
      if (count) count.textContent = state.objects.length;
      if (!state.objects.length) { box.innerHTML = '<p class="st-hint">暂无图层，选择文字或形状工具添加。</p>'; return; }
      box.innerHTML = state.objects.map((o, i) => `<div class="st-layer ${state.selected === o ? 'active' : ''}" data-i="${i}"><span>${{ text: '文字', rect: '矩形', ellipse: '椭圆', arrow: '箭头', line: '直线', brush: '画笔', eraser: '橡皮' }[o.type] || o.type}</span><button data-del="${i}" title="删除">✕</button></div>`).join('');
      $$('.st-layer', box).forEach(el => {
        el.onclick = e => { if (e.target.dataset.del !== undefined) { snapshot(); state.objects.splice(+e.target.dataset.del, 1); renderLayerList(); render(); return; } state.selected = state.objects[+el.dataset.i]; render(); renderLayerList(); };
      });
    }
    $$('.st-tool', root).forEach(b => b.onclick = () => { state.tool = b.dataset.tool; $$('.st-tool', root).forEach(x => x.classList.toggle('active', x === b)); renderPanel(); render(); });

    $('#stExport', root).onclick = async () => {
      if (!state.img) { T('请先打开图片'); return; }
      const baseW = state.crop ? state.crop.w : state.img.width, baseH = state.crop ? state.crop.h : state.img.height;
      const pad = state.frame === 'polaroid' ? 60 : state.frame === 'border' ? 28 : 0;
      // 高分辨率导出：直接用原图尺寸，不按屏幕缩放
      const c = document.createElement('canvas'); c.width = baseW + pad * 2; c.height = baseH + pad * 2;
      const x = c.getContext('2d');
      if (pad) { x.fillStyle = state.frameColor; x.fillRect(0, 0, c.width, c.height); }
      x.save(); x.beginPath(); if (state.radius) x.roundRect(pad, pad, baseW, baseH, state.radius); else x.rect(pad, pad, baseW, baseH); x.clip();
      x.translate(pad + baseW / 2, pad + baseH / 2); x.rotate(state.straighten * Math.PI / 180);
      x.transform(1, state.perspectiveV / 400, state.perspectiveH / 400, 1, 0, 0);
      x.translate(-(pad + baseW / 2), -(pad + baseH / 2));
      let adj = { ...state.adj };
      if (state.filter !== '原图' && FILTERS[state.filter]) { const f = FILTERS[state.filter]; for (const k in f) adj[k] = clamp((adj[k] || 0) + f[k], -100, 100); }
      const src = Object.values(adj).some(v => v !== 0) ? applyAdjust(state.img, adj) : state.img;
      x.drawImage(src, pad - (state.crop ? state.crop.x : 0), pad - (state.crop ? state.crop.y : 0), state.img.width, state.img.height);
      x.restore();
      for (const o of state.objects) drawObject(x, o, false);
      const ext = state.frameColor === '#ffffff' && !pad ? 'png' : 'png';
      download(await toBlob(c), (state.fileName || 'image').replace(/\.[^.]+$/, '') + '-已编辑.' + ext);
      T(`已导出 ${c.width} × ${c.height}`);
    };
    renderPanel();
  }

  // ============ 截图美化工作台 ============
  function mountScreenshotStudio(root) {
    const state = {
      img: null, fileName: '', bgMode: 'gradient', bg1: '#7C3AED', bg2: '#06B6D4', bgAngle: 135,
      frame: 'macos', frameTheme: 'dark', radius: 14, padding: 9, shadow: 55, aspect: 'auto',
      rotate: 0, tiltV: 0, tiltH: 0, tool: 'select', objects: [], zoom: 1
    };
    root.innerHTML = `
      <div class="studio" id="studio">
        <div class="studio-top">
          <div class="studio-title"><strong>截图美化工作台</strong><span id="stFile">尚未打开截图</span></div>
          <div class="studio-top-actions">
            <button class="btn btn-sm" id="stNew">重新选择</button>
            <button class="btn btn-sm" id="stExport">导出图片</button>
          </div>
        </div>
        <div class="studio-body">
          <div class="studio-tools">
            <button class="st-tool active" data-tool="select" title="选择"><span>↖</span><small>选择</small></button>
            <button class="st-tool" data-tool="text" title="文字"><span>T</span><small>文字</small></button>
            <button class="st-tool" data-tool="rect" title="矩形"><span>□</span><small>矩形</small></button>
            <button class="st-tool" data-tool="arrow" title="箭头"><span>↗</span><small>箭头</small></button>
            <button class="st-tool" data-tool="brush" title="画笔"><span>✎</span><small>画笔</small></button>
          </div>
          <div class="studio-canvas-wrap" id="stCanvasWrap">
            <div id="stDrop" class="studio-drop"><span class="dz-icon">⇪</span><strong>把截图拖到这里</strong><p>也可以点击这里选择文件，或 Ctrl+V 粘贴剪贴板截图</p><button class="btn btn-primary btn-sm" id="stChoose">选择截图</button></div>
            <canvas id="stCanvas" style="display:none"></canvas>
          </div>
          <div class="studio-panel" id="stPanel"></div>
        </div>
        <div class="studio-bottom" id="stBottom" style="display:none"><span id="stDim" style="font-family:var(--mono);font-size:12px;color:var(--muted)"></span><span style="margin-left:auto;font-size:12px;color:var(--muted)">全部处理都在浏览器本地完成</span></div>
      </div>
      <input type="file" id="stFileInput" accept="image/*" hidden>`;
    const canvas = $('#stCanvas', root), ctx = canvas.getContext('2d'), wrap = $('#stCanvasWrap', root), panel = $('#stPanel', root);
    const fileInput = $('#stFileInput', root);
    $('#stChoose', root).onclick = () => fileInput.click();
    $('#stNew', root).onclick = () => fileInput.click();
    fileInput.onchange = () => openFile(fileInput.files[0]);
    wrap.ondragover = e => e.preventDefault();
    wrap.ondrop = e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); };
    document.addEventListener('paste', e => { if (!root.isConnected || !$('#stDrop', root) || $('#stDrop', root).style.display !== 'none') return; const f = e.clipboardData?.files?.[0]; if (f) openFile(f); });
    async function openFile(f) {
      if (!f || !f.type.startsWith('image/')) { T('请选择图片'); return; }
      const im = await loadImage(await readData(f));
      state.img = im; state.fileName = f.name; state.objects = [];
      $('#stDrop', root).style.display = 'none'; canvas.style.display = 'block'; $('#stBottom', root).style.display = 'flex';
      $('#stFile', root).textContent = `${f.name} · ${fmtSize(f.size)}`;
      fit(); render(); renderPanel();
    }
    function fit() {
      if (!state.img) return;
      const availW = wrap.clientWidth - 40, availH = wrap.clientHeight - 40;
      const d = outputSize(); state.zoom = Math.min(availW / d.w, availH / d.h, 1);
      canvas.style.width = Math.round(d.w * state.zoom) + 'px'; canvas.style.height = Math.round(d.h * state.zoom) + 'px';
      $('#stDim', root).textContent = `截图 ${state.img.width} × ${state.img.height} → 输出 ${d.w} × ${d.h} px`;
    }
    function outputSize() {
      const im = state.img; if (!im) return { w: 100, h: 100 };
      const p = state.padding / 100;
      let w = im.width, h = im.height;
      if (state.aspect === '16:9') { w = Math.max(w, h * 16 / 9); h = w * 9 / 16; }
      else if (state.aspect === '4:3') { w = Math.max(w, h * 4 / 3); h = w * 3 / 4; }
      else if (state.aspect === '1:1') { w = h = Math.max(w, h); }
      else if (state.aspect === '4:5') { h = Math.max(h, w * 5 / 4); w = h * 4 / 5; }
      else if (state.aspect === '9:16') { h = Math.max(h, w * 16 / 9); w = h * 9 / 16; }
      return { w: Math.round(w * (1 + p * 2)), h: Math.round(h * (1 + p * 2)) };
    }
    function renderPanel() {
      const bgModes = [['gradient', '渐变'], ['solid', '纯色'], ['blur', '模糊'], ['none', '透明']];
      const frames = [['none', '无'], ['macos', 'macOS'], ['windows', 'Windows'], ['browser', '浏览器'], ['ios', 'iOS']];
      const aspects = [['auto', '自动'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16']];
      panel.innerHTML = `<h3>背景</h3>
        <div class="st-chips">${bgModes.map(([v, n]) => `<button class="st-chip ${state.bgMode === v ? 'active' : ''}" data-bg="${v}">${n}</button>`).join('')}</div>
        ${state.bgMode !== 'none' ? `<div class="st-color-row"><label>主色 <input type="color" id="bg1" value="${state.bg1}"></label><label>辅色 <input type="color" id="bg2" value="${state.bg2}"></label></div>` : ''}
        ${state.bgMode === 'gradient' ? `<div class="st-slider"><label>角度</label><input type="range" id="bgAngle" min="0" max="360" value="${state.bgAngle}"><output>${state.bgAngle}°</output></div>` : ''}
        <h3 style="margin-top:20px">窗口样式</h3>
        <div class="st-chips">${frames.map(([v, n]) => `<button class="st-chip ${state.frame === v ? 'active' : ''}" data-frame="${v}">${n}</button>`).join('')}</div>
        ${state.frame !== 'none' ? `<div class="st-chips" style="margin-top:8px"><button class="st-chip ${state.frameTheme === 'dark' ? 'active' : ''}" data-theme="dark">深色</button><button class="st-chip ${state.frameTheme === 'light' ? 'active' : ''}" data-theme="light">浅色</button></div>` : ''}
        <h3 style="margin-top:20px">布局</h3>
        <div class="st-slider"><label>圆角</label><input type="range" id="radius" min="0" max="60" value="${state.radius}"><output>${state.radius}px</output></div>
        <div class="st-slider"><label>内边距</label><input type="range" id="padding" min="0" max="30" value="${state.padding}"><output>${state.padding}%</output></div>
        <div class="st-slider"><label>阴影</label><input type="range" id="shadow" min="0" max="100" value="${state.shadow}"><output>${state.shadow}</output></div>
        <div class="field"><label>画布比例</label><div class="st-chips">${aspects.map(([v, n]) => `<button class="st-chip ${state.aspect === v ? 'active' : ''}" data-aspect="${v}">${n}</button>`).join('')}</div></div>
        <h3 style="margin-top:20px">透视</h3>
        <div class="st-slider"><label>旋转</label><input type="range" id="rotate" min="-30" max="30" value="${state.rotate}"><output>${state.rotate}°</output></div>
        <div class="st-slider"><label>垂直倾斜</label><input type="range" id="tiltV" min="-30" max="30" value="${state.tiltV}"><output>${state.tiltV}°</output></div>
        <div class="st-slider"><label>水平倾斜</label><input type="range" id="tiltH" min="-30" max="30" value="${state.tiltH}"><output>${state.tiltH}°</output></div>`;
      $$('[data-bg]', panel).forEach(b => b.onclick = () => { state.bgMode = b.dataset.bg; renderPanel(); render(); });
      $$('[data-frame]', panel).forEach(b => b.onclick = () => { state.frame = b.dataset.frame; renderPanel(); render(); });
      $$('[data-theme]', panel).forEach(b => b.onclick = () => { state.frameTheme = b.dataset.theme; renderPanel(); render(); });
      $$('[data-aspect]', panel).forEach(b => b.onclick = () => { state.aspect = b.dataset.aspect; fit(); renderPanel(); render(); });
      [['bg1', 'bg1', ''], ['bg2', 'bg2', ''], ['bgAngle', 'bgAngle', '°'], ['radius', 'radius', 'px'], ['padding', 'padding', '%'], ['shadow', 'shadow', ''], ['rotate', 'rotate', '°'], ['tiltV', 'tiltV', '°'], ['tiltH', 'tiltH', '°']].forEach(([id, key, unit]) => {
        const el = $('#' + id, panel); if (!el) return;
        el.oninput = () => { state[key] = el.type === 'range' ? +el.value : el.value; if (el.type === 'range') el.nextElementSibling.textContent = el.value + unit; if (id === 'padding') fit(); render(); };
      });
    }
    function paint(target, scale) {
      if (!state.img) return;
      const d = outputSize(), W = Math.round(d.w * scale), H = Math.round(d.h * scale);
      if (target.width !== W || target.height !== H) { target.width = W; target.height = H; }
      const c = target.getContext('2d');
      c.save(); c.scale(scale, scale);
      // 背景
      if (state.bgMode === 'gradient') {
        const a = state.bgAngle * Math.PI / 180;
        const x1 = d.w / 2 - Math.cos(a) * d.w / 2, y1 = d.h / 2 - Math.sin(a) * d.h / 2;
        const x2 = d.w / 2 + Math.cos(a) * d.w / 2, y2 = d.h / 2 + Math.sin(a) * d.h / 2;
        const g = c.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, state.bg1); g.addColorStop(1, state.bg2);
        c.fillStyle = g; c.fillRect(0, 0, d.w, d.h);
      } else if (state.bgMode === 'solid') { c.fillStyle = state.bg1; c.fillRect(0, 0, d.w, d.h); }
      else if (state.bgMode === 'blur') { c.filter = `blur(${Math.max(12, d.w * .06)}px) brightness(.7)`; c.drawImage(state.img, -d.w * .1, -d.h * .1, d.w * 1.2, d.h * 1.2); c.filter = 'none'; c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, 0, d.w, d.h); }
      else { c.clearRect(0, 0, d.w, d.h); }
      // 截图尺寸与位置
      const im = state.img, padX = (d.w - im.width) / 2, padY = (d.h - im.height) / 2;
      const titleH = state.frame === 'none' ? 0 : state.frame === 'browser' ? 34 : 30;
      const drawW = im.width, drawH = im.height;
      c.save();
      c.translate(d.w / 2, d.h / 2); c.rotate(state.rotate * Math.PI / 180);
      c.transform(1, state.tiltV / 200, state.tiltH / 200, 1, 0, 0);
      c.translate(-d.w / 2, -d.h / 2);
      c.shadowColor = `rgba(0,0,0,${state.shadow / 100 * .55})`; c.shadowBlur = state.shadow * .5; c.shadowOffsetY = state.shadow * .22;
      // 窗口框
      if (state.frame !== 'none') {
        const bar = state.frameTheme === 'dark' ? '#252a30' : '#f0f0f0';
        c.fillStyle = bar; c.beginPath(); c.roundRect(padX, padY, drawW, drawH + titleH, state.radius); c.fill();
        if (state.frame === 'macos') { ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { c.fillStyle = c; c.beginPath(); c.arc(padX + 16 + i * 18, padY + 15, 5, 0, 7); c.fill(); }); }
        else if (state.frame === 'windows') { c.fillStyle = state.frameTheme === 'dark' ? '#ccc' : '#333'; c.font = '12px sans-serif'; c.fillText('—  □  ×', padX + drawW - 66, padY + 19); }
        else if (state.frame === 'browser') { c.fillStyle = state.frameTheme === 'dark' ? '#3a4149' : '#dfe3e7'; c.beginPath(); c.roundRect(padX + 10, padY + 7, drawW - 20, 20, 5); c.fill(); c.fillStyle = state.frameTheme === 'dark' ? '#888' : '#666'; c.font = '10px sans-serif'; c.fillText('example.com', padX + 22, padY + 21); }
        else if (state.frame === 'ios') { c.fillStyle = '#111'; c.beginPath(); c.roundRect(padX + drawW / 2 - 30, padY + 8, 60, 5, 3); c.fill(); }
        c.save(); c.beginPath(); c.roundRect(padX, padY, drawW, drawH + titleH, state.radius); c.clip();
        c.drawImage(im, padX, padY + titleH); c.restore();
      } else {
        c.save(); c.beginPath(); c.roundRect(padX, padY, drawW, drawH, state.radius); c.clip(); c.drawImage(im, padX, padY); c.restore();
      }
      c.restore(); c.restore();
    }
    const render = () => paint(canvas, state.zoom);
    $$('.st-tool', root).forEach(b => b.onclick = () => { state.tool = b.dataset.tool; $$('.st-tool', root).forEach(x => x.classList.toggle('active', x === b)); });
    $('#stExport', root).onclick = async () => {
      if (!state.img) { T('请先打开截图'); return; }
      const d = outputSize(), hi = document.createElement('canvas');
      paint(hi, 1);
      download(await toBlob(hi), (state.fileName || 'screenshot').replace(/\.[^.]+$/, '') + '-美化.png');
      T(`已导出 ${d.w} × ${d.h}`);
    };
    window.addEventListener('resize', () => { if (state.img && root.isConnected) fit(); });
  }


  // ============ 图片压缩（实时对比） ============
  function mountImageCompress(root) {
    const state = { img: null, file: null, format: 'same', quality: 75, maxDim: 0, result: null, split: 50 };
    root.innerHTML = `
      <div class="studio" id="studio">
        <div class="studio-top">
          <div class="studio-title"><strong>图片压缩</strong><span id="stFile">尚未选择图片</span></div>
          <div class="studio-top-actions"><button class="btn btn-sm" id="stClose">关闭</button><button class="btn btn-primary btn-sm" id="stDownload" disabled>下载压缩图</button></div>
        </div>
        <div class="studio-body studio-body-2">
          <div class="studio-canvas-wrap" id="stCanvasWrap">
            <div id="stDrop" class="studio-drop"><span class="dz-icon">⇪</span><strong>把图片拖到这里压缩</strong><p>左右拖动分割线对比原图与压缩效果</p><button class="btn btn-primary btn-sm" id="stChoose">选择图片</button></div>
            <div id="stCompare" class="st-compare" style="display:none">
              <canvas id="stOriginal"></canvas>
              <div class="st-compare-over"><canvas id="stOutput"></canvas></div>
              <div class="st-divider" id="stDivider"><span>⇄</span></div>
              <span class="st-tag st-tag-l">原图</span><span class="st-tag st-tag-r">压缩后</span>
            </div>
          </div>
          <div class="studio-panel" id="stPanel">
            <h3>压缩结果</h3>
            <div class="st-stat-row" id="stStats"><div class="st-stat"><small>原图</small><b>—</b></div><div class="st-stat"><small>输出</small><b>—</b></div><div class="st-stat"><small>节省</small><b>—</b></div></div>
            <div id="stWarn" class="st-warn" style="display:none"></div>
            <h3 style="margin-top:20px">设置</h3>
            <div class="field"><label>输出格式</label><div class="st-chips" id="fmtChips">
              <button class="st-chip" data-fmt="same">保持不变</button><button class="st-chip active" data-fmt="image/jpeg">JPEG</button><button class="st-chip" data-fmt="image/webp">WebP</button><button class="st-chip" data-fmt="image/avif">AVIF</button>
            </div></div>
            <div class="st-slider"><label>质量</label><input type="range" id="stQ" min="10" max="100" value="75"><output>75%</output></div>
            <div class="field"><label>最大边长</label><select id="stMax"><option value="0">保持原始尺寸</option><option>4096</option><option>2560</option><option>1920</option><option>1280</option><option>800</option></select></div>
            <div class="notice">重新编码会移除 EXIF 元数据，包括 GPS 位置信息。</div>
          </div>
        </div>
      </div>
      <input type="file" id="stFileInput" accept="image/*" hidden>`;
    const orig = $('#stOriginal', root), out = $('#stOutput', root), wrap = $('#stCanvasWrap', root);
    const fileInput = $('#stFileInput', root);
    $('#stChoose', root).onclick = () => fileInput.click();
    $('#stClose', root).onclick = () => { $('#stDrop', root).style.display = 'block'; $('#stCompare', root).style.display = 'none'; $('#stDownload', root).disabled = true; $('#stFile', root).textContent = '尚未选择图片'; state.img = null; };
    fileInput.onchange = () => open(fileInput.files[0]);
    wrap.ondragover = e => e.preventDefault();
    wrap.ondrop = e => { e.preventDefault(); open(e.dataTransfer.files[0]); };
    async function open(f) {
      if (!f || !f.type.startsWith('image/')) { T('请选择图片'); return; }
      const im = await loadImage(await readData(f));
      state.img = im; state.file = f;
      $('#stDrop', root).style.display = 'none'; $('#stCompare', root).style.display = 'flex'; $('#stDownload', root).disabled = false;
      $('#stFile', root).textContent = `${f.name} · ${fmtSize(f.size)} · ${im.width} × ${im.height}`;
      await encode();
    }
    async function encode() {
      if (!state.img) return;
      const token = (state._token = (state._token || 0) + 1);
      const im = state.img;
      let w = im.width, h = im.height;
      if (state.maxDim && Math.max(w, h) > state.maxDim) { const k = state.maxDim / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      let type = state.format === 'same' ? (state.file.type || 'image/jpeg') : state.format;
      if (!['image/jpeg', 'image/webp', 'image/png', 'image/avif'].includes(type)) type = 'image/jpeg';
      let blob;
      if (type === 'image/avif') {
        try {
          if (!window.AVIFEncoder) throw new Error('AVIF 模块未加载');
          const out = await window.AVIFEncoder.encode(c.getContext('2d').getImageData(0, 0, w, h), {
            quality: state.quality, wasmUrl: 'vendor/avif_enc.wasm'
          });
          blob = new Blob([out], { type: 'image/avif' });
        } catch (e) {
          blob = await toBlob(c, 'image/webp', state.quality / 100);
          T('AVIF 编码失败，已回退 WebP：' + (e.message || e));
        }
      } else {
        blob = await toBlob(c, type, state.quality / 100);
      }
      if (token !== state._token) return;
      state.result = blob;
      orig.width = c.width; orig.height = c.height; orig.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      out.width = c.width; out.height = c.height; out.getContext('2d').clearRect(0, 0, c.width, c.height); out.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const maxW = Math.max(220, wrap.clientWidth - 60), scale = Math.min(1, maxW / c.width);
      const cssW = Math.round(c.width * scale), cssH = Math.round(c.height * scale);
      $('#stCompare', root).style.width = cssW + 'px'; $('#stCompare', root).style.height = cssH + 'px';
      [orig, out].forEach(x => { x.style.width = cssW + 'px'; x.style.height = cssH + 'px'; });
      const save = (1 - blob.size / state.file.size) * 100;
      $('#stStats', root).innerHTML = `<div class="st-stat"><small>原图</small><b>${fmtSize(state.file.size)}</b></div><div class="st-stat"><small>输出</small><b>${fmtSize(blob.size)}</b></div><div class="st-stat"><small>${save >= 0 ? '节省' : '增加'}</small><b style="color:${save >= 0 ? 'var(--teal)' : 'var(--accent)'}">${Math.abs(save).toFixed(0)}%</b></div>`;
      const warn = $('#stWarn', root);
      if (save < 0) { warn.style.display = 'block'; warn.textContent = '压缩后文件反而更大。可以降低质量、换一种格式，或保留原图。'; } else warn.style.display = 'none';
    }
    const divider = $('#stDivider', root), compare = $('#stCompare', root);
    const over = $('.st-compare-over', root);
    function setSplit(v) { state.split = clamp(v, 0, 100); divider.style.left = state.split + '%'; over.style.clipPath = `inset(0 0 0 ${state.split}%)`; }
    setSplit(50);
    let drag = false;
    divider.onpointerdown = e => { drag = true; divider.setPointerCapture(e.pointerId); };
    divider.onpointermove = e => { if (!drag) return; const r = compare.getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width * 100); };
    divider.onpointerup = () => drag = false;
    $$('#fmtChips .st-chip', root).forEach(b => b.onclick = () => { $$('#fmtChips .st-chip', root).forEach(x => x.classList.toggle('active', x === b)); state.format = b.dataset.fmt; encode(); });
    const q = $('#stQ', root); q.oninput = () => { q.nextElementSibling.textContent = q.value + '%'; state.quality = +q.value; }; q.onchange = encode;
    $('#stMax', root).onchange = e => { state.maxDim = +e.target.value; encode(); };
    $('#stDownload', root).onclick = () => { if (state.result) download(state.result, (state.file.name.replace(/\.[^.]+$/, '') + '-compressed.' + (state.result.type.includes('jpeg') ? 'jpg' : state.result.type.includes('webp') ? 'webp' : state.result.type.includes('avif') ? 'avif' : 'png'))); };
  }

  // ============ 图片缩放（像素 / 百分比 / 预设） ============
  function mountImageResize(root) {
    const state = { img: null, file: null, mode: 'pixels', w: 0, h: 0, lock: true, format: 'same', quality: 90 };
    const presets = [['4K', 3840, 2160], ['1080p', 1920, 1080], ['720p', 1280, 720], ['方形', 1080, 1080], ['竖版 4:5', 1080, 1350], ['竖屏 9:16', 1080, 1920], ['横图 3:2', 1200, 800], ['头像', 512, 512]];
    root.innerHTML = `
      <div class="studio" id="studio">
        <div class="studio-top"><div class="studio-title"><strong>图片缩放</strong><span id="stFile">尚未选择图片</span></div>
          <div class="studio-top-actions"><button class="btn btn-sm" id="stClose">关闭</button><button class="btn btn-primary btn-sm" id="stDownload" disabled>下载图片</button></div></div>
        <div class="studio-body studio-body-2">
          <div class="studio-canvas-wrap" id="stCanvasWrap"><div id="stDrop" class="studio-drop"><span class="dz-icon">⇪</span><strong>把图片拖到这里</strong><p>按像素或百分比缩放，可锁定宽高比</p><button class="btn btn-primary btn-sm" id="stChoose">选择图片</button></div>
            <canvas id="stCanvas" style="display:none"></canvas></div>
          <div class="studio-panel" id="stPanel">
            <h3>尺寸</h3><div class="st-chips" id="modeChips"><button class="st-chip active" data-mode="pixels">像素</button><button class="st-chip" data-mode="percent">百分比</button></div>
            <div class="st-wh"><label>宽度 <input type="number" id="stW" min="1" value="0"><span>px</span></label><button class="st-lock" id="stLock" title="锁定宽高比">🔗</button><label>高度 <input type="number" id="stH" min="1" value="0"><span>px</span></label></div>
            <div class="st-chips" style="margin:10px 0"><button class="st-chip" data-pct="25">25%</button><button class="st-chip" data-pct="50">50%</button><button class="st-chip" data-pct="75">75%</button><button class="st-chip" data-pct="100">原始</button></div>
            <details class="st-presets" open><summary>常用预设</summary><div class="st-preset-grid">${presets.map((p, i) => `<button class="st-chip" data-preset="${i}">${p[0]}<small>${p[1]} × ${p[2]}</small></button>`).join('')}</div><p class="st-hint">预设会忽略比例锁，按目标尺寸裁剪，避免拉伸变形。</p></details>
            <h3 style="margin-top:20px">输出</h3><div class="st-chips" id="outChips"><button class="st-chip active" data-fmt="same">保持格式</button><button class="st-chip" data-fmt="image/png">PNG</button><button class="st-chip" data-fmt="image/jpeg">JPEG</button><button class="st-chip" data-fmt="image/webp">WebP</button><button class="st-chip" data-fmt="image/avif">AVIF</button></div>
            <div class="st-slider"><label>质量</label><input type="range" id="stQ" min="10" max="100" value="90"><output>90%</output></div>
            <div class="st-stat-row"><div class="st-stat"><small>输出尺寸</small><b id="stDimOut">—</b></div><div class="st-stat"><small>预计体积</small><b id="stSizeOut">—</b></div></div>
          </div>
        </div>
      </div>
      <input type="file" id="stFileInput" accept="image/*" hidden>`;
    const canvas = $('#stCanvas', root), fileInput = $('#stFileInput', root), wrap = $('#stCanvasWrap', root);
    $('#stChoose', root).onclick = () => fileInput.click();
    $('#stClose', root).onclick = () => { $('#stDrop', root).style.display = 'block'; canvas.style.display = 'none'; $('#stDownload', root).disabled = true; state.img = null; $('#stFile', root).textContent = '尚未选择图片'; };
    fileInput.onchange = () => open(fileInput.files[0]);
    wrap.ondragover = e => e.preventDefault(); wrap.ondrop = e => { e.preventDefault(); open(e.dataTransfer.files[0]); };
    async function open(f) {
      if (!f || !f.type.startsWith('image/')) { T('请选择图片'); return; }
      const im = await loadImage(await readData(f));
      state.img = im; state.file = f; state.w = im.width; state.h = im.height;
      $('#stDrop', root).style.display = 'none'; canvas.style.display = 'block'; $('#stDownload', root).disabled = false;
      $('#stFile', root).textContent = `${f.name} · ${fmtSize(f.size)} · ${im.width} × ${im.height}`;
      $('#stW', root).value = im.width; $('#stH', root).value = im.height;
      $$('[data-pct]', root).forEach(b => b.classList.toggle('active', b.dataset.pct === '100'));
      render();
    }
    function render() {
      if (!state.img) return;
      const w = Math.max(1, Math.round(state.w)), h = Math.max(1, Math.round(state.h));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d');
      // 预设裁剪模式：按目标比例居中裁切
      if (state._cropMode) { const k = Math.min(state.img.width / w, state.img.height / h); const sw = w * k, sh = h * k; x.drawImage(state.img, (state.img.width - sw) / 2, (state.img.height - sh) / 2, sw, sh, 0, 0, w, h); }
      else x.drawImage(state.img, 0, 0, w, h);
      canvas.width = w; canvas.height = h;
      const scale = Math.min(1, (wrap.clientWidth - 60) / w, (wrap.clientHeight - 60) / h);
      canvas.style.width = Math.round(w * scale) + 'px'; canvas.style.height = Math.round(h * scale) + 'px';
      canvas.getContext('2d').drawImage(c, 0, 0);
      state._out = c;
      $('#stDimOut', root).textContent = `${w} × ${h}`;
      encodeOutput(c);
    }
    async function encodeOutput(c) {
      const token = (state._token = (state._token || 0) + 1);
      let type = state.format === 'same' ? (state.file.type || 'image/png') : state.format;
      if (!['image/jpeg', 'image/webp', 'image/png', 'image/avif'].includes(type)) type = 'image/jpeg';
      if (type === 'image/avif') {
        $('#stSizeOut', root).textContent = '编码中…';
        try {
          if (!window.AVIFEncoder) throw new Error('AVIF 模块未加载');
          const ctx = c.getContext('2d');
          const out = await window.AVIFEncoder.encode(ctx.getImageData(0, 0, c.width, c.height), {
            quality: state.quality, wasmUrl: 'vendor/avif_enc.wasm'
          });
          if (token !== state._token) return;
          state._blob = new Blob([out], { type: 'image/avif' });
          $('#stSizeOut', root).textContent = fmtSize(state._blob.size);
        } catch (e) {
          if (token !== state._token) return;
          // AVIF 不可用时回退 WebP
          c.toBlob(b => {
            if (token !== state._token) return;
            state._blob = b;
            $('#stSizeOut', root).textContent = b ? fmtSize(b.size) + '（回退 WebP）' : '编码失败';
          }, 'image/webp', state.quality / 100);
          T('AVIF 编码失败，已回退 WebP：' + (e.message || e));
        }
      } else {
        c.toBlob(b => {
          if (token !== state._token) return;
          state._blob = b;
          $('#stSizeOut', root).textContent = b ? fmtSize(b.size) : '—';
        }, type, state.quality / 100);
      }
    }
    function syncInputs(changed) {
      if (!state.img) return;
      state._cropMode = false; $$('[data-preset]', root).forEach(b => b.classList.remove('active'));
      if (state.mode === 'percent') {
        const pct = changed === 'w' ? +$('#stW', root).value : +$('#stH', root).value;
        state.w = state.img.width * pct / 100; state.h = state.img.height * pct / 100;
        $('#stW', root).value = Math.round(state.w); $('#stH', root).value = Math.round(state.h);
        $$('[data-pct]', root).forEach(b => b.classList.toggle('active', +b.dataset.pct === pct));
      } else if (state.lock && changed) {
        const ratio = state.img.width / state.img.height;
        if (changed === 'w') { state.w = +$('#stW', root).value; state.h = state.w / ratio; $('#stH', root).value = Math.round(state.h); }
        else { state.h = +$('#stH', root).value; state.w = state.h * ratio; $('#stW', root).value = Math.round(state.w); }
      } else { state.w = +$('#stW', root).value || 1; state.h = +$('#stH', root).value || 1; }
      render();
    }
    $('#stW', root).oninput = () => syncInputs('w'); $('#stH', root).oninput = () => syncInputs('h');
    $('#stLock', root).onclick = () => { state.lock = !state.lock; $('#stLock', root).textContent = state.lock ? '🔗' : '⛓️‍💥'; $('#stLock', root).classList.toggle('off', !state.lock); };
    $$('#modeChips .st-chip', root).forEach(b => b.onclick = () => {
      state.mode = b.dataset.mode; $$('#modeChips .st-chip', root).forEach(x => x.classList.toggle('active', x === b));
      if (state.mode === 'percent') { state.w = state.img.width; state.h = state.img.height; $('#stW', root).value = 100; $('#stH', root).value = 100; }
      else { state.w = state.img.width; state.h = state.img.height; $('#stW', root).value = state.w; $('#stH', root).value = state.h; }
      render();
    });
    $$('[data-pct]', root).forEach(b => b.onclick = () => { const p = +b.dataset.pct; $('#stW', root).value = p; $('#stH', root).value = p; state.mode = 'percent'; $$('#modeChips .st-chip', root).forEach(x => x.classList.toggle('active', x.dataset.mode === 'percent')); $$('[data-pct]', root).forEach(x => x.classList.toggle('active', x === b)); syncInputs('w'); });
    $$('[data-preset]', root).forEach(b => b.onclick = () => { const p = presets[+b.dataset.preset]; state._cropMode = true; state.mode = 'pixels'; $('#stW', root).value = p[1]; $('#stH', root).value = p[2]; state.w = p[1]; state.h = p[2]; $$('[data-preset]', root).forEach(x => x.classList.toggle('active', x === b)); $$('[data-pct]', root).forEach(x => x.classList.remove('active')); render(); });
    $$('#outChips .st-chip', root).forEach(b => b.onclick = () => { $$('#outChips .st-chip', root).forEach(x => x.classList.toggle('active', x === b)); state.format = b.dataset.fmt; render(); });
    const q = $('#stQ', root); q.oninput = () => { q.nextElementSibling.textContent = q.value + '%'; state.quality = +q.value; }; q.onchange = render;
    $('#stDownload', root).onclick = () => { if (!state._blob) return; const ext = state._blob.type.includes('jpeg') ? 'jpg' : state._blob.type.includes('webp') ? 'webp' : state._blob.type.includes('avif') ? 'avif' : 'png'; download(state._blob, state.file.name.replace(/\.[^.]+$/, '') + '-已缩放.' + ext); };
  }

  // ============ 图片裁剪（独立工具） ============
  function mountImageCrop(root) {
    const state = { img: null, file: null, crop: null, ratio: 0, straighten: 0, pv: 0, ph: 0, zoom: 1, drag: false, start: null, cur: null };
    root.innerHTML = `
      <div class="studio" id="studio">
        <div class="studio-top"><div class="studio-title"><strong>图片裁剪</strong><span id="stFile">尚未选择图片</span></div>
          <div class="studio-top-actions"><button class="btn btn-sm" id="stChoose">打开图片</button><button class="btn btn-primary btn-sm" id="stExport" disabled>导出</button></div></div>
        <div class="studio-body studio-body-2">
          <div class="studio-canvas-wrap" id="stCanvasWrap">
            <div id="stDrop" class="studio-drop"><span class="dz-icon">⇪</span><strong>把图片拖到这里裁剪</strong><p>在画布上拖拽框选，或从右侧选择宽高比</p><button class="btn btn-primary btn-sm" id="stChoose2">选择图片</button></div>
            <canvas id="stCanvas" style="display:none"></canvas></div>
          <div class="studio-panel" id="stPanel">
            <div class="notice" style="margin-top:0">拖拽画布上的手柄裁剪，按住空格可平移。</div>
            <h3>宽高比</h3><div class="st-chips" id="ratioChips">${ASPECTS.map(([n, v]) => `<button class="st-chip ${v === 0 ? 'active' : ''}" data-ratio="${v}">${n}</button>`).join('')}</div>
            <h3 style="margin-top:20px">旋转与翻转</h3><div class="st-chips"><button class="st-chip" id="rotL">↺ 左转</button><button class="st-chip" id="rotR">↻ 右转</button><button class="st-chip" id="flipH">⇋ 水平翻转</button><button class="st-chip" id="flipV">⇵ 垂直翻转</button></div>
            <div class="st-slider" style="margin-top:12px"><label>拉直</label><input type="range" id="straight" min="-45" max="45" value="0"><output>0°</output></div>
            <h3 style="margin-top:20px">透视</h3>
            <div class="st-slider"><label>垂直</label><input type="range" id="pv" min="-100" max="100" value="0"><output>0</output></div>
            <div class="st-slider"><label>水平</label><input type="range" id="ph" min="-100" max="100" value="0"><output>0</output></div>
            <div class="st-chips" style="margin-top:16px"><button class="btn btn-sm" id="reset" style="flex:1">重置</button><button class="btn btn-primary btn-sm" id="done" style="flex:1">应用裁剪</button></div>
            <div class="st-stat-row"><div class="st-stat"><small>裁剪尺寸</small><b id="cropDim">—</b></div></div>
          </div>
        </div>
      </div>
      <input type="file" id="stFileInput" accept="image/*" hidden>`;
    const canvas = $('#stCanvas', root), ctx = canvas.getContext('2d'), wrap = $('#stCanvasWrap', root), f = $('#stFileInput', root);
    const pick = () => f.click(); $('#stChoose', root).onclick = pick; $('#stChoose2', root).onclick = pick;
    f.onchange = () => open(f.files[0]); wrap.ondragover = e => e.preventDefault(); wrap.ondrop = e => { e.preventDefault(); open(e.dataTransfer.files[0]); };
    async function open(file) {
      if (!file || !file.type.startsWith('image/')) { T('请选择图片'); return; }
      state.img = await loadImage(await readData(file)); state.file = file; state.crop = null; state.ratio = 0;
      $('#stDrop', root).style.display = 'none'; canvas.style.display = 'block'; $('#stExport', root).disabled = false;
      $('#stFile', root).textContent = `${file.name} · ${state.img.width} × ${state.img.height}`;
      fit(); render();
    }
    function fit() {
      if (!state.img) return;
      const base = baseSize(), availW = wrap.clientWidth - 60, availH = wrap.clientHeight - 60;
      state.zoom = Math.min(availW / base.w, availH / base.h, 1); setSize();
    }
    function baseSize() { return state.crop ? { w: state.crop.w, h: state.crop.h } : { w: state.img.width, h: state.img.height }; }
    function setSize() { const b = baseSize(); canvas.style.width = Math.round(b.w * state.zoom) + 'px'; canvas.style.height = Math.round(b.h * state.zoom) + 'px'; }
    function pos(e) { const r = canvas.getBoundingClientRect(), b = baseSize(); return { x: (e.clientX - r.left) / r.width * b.w, y: (e.clientY - r.top) / r.height * b.h }; }
    canvas.onpointerdown = e => { if (!state.img) return; state.start = pos(e); state.cur = state.start; state.drag = true; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (!state.drag) return; state.cur = pos(e); render(); };
    canvas.onpointerup = () => { if (!state.drag) return; state.drag = false; const a = state.start, b = state.cur, w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y); if (w > 8 && h > 8) state.crop = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w, h }; state.start = state.cur = null; render(); };
    function render() {
      if (!state.img) return;
      const b = baseSize(), W = Math.round(b.w * state.zoom), H = Math.round(b.h * state.zoom);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.save(); ctx.scale(state.zoom, state.zoom);
      ctx.translate(b.w / 2, b.h / 2); ctx.rotate(state.straighten * Math.PI / 180); ctx.transform(1, state.pv / 400, state.ph / 400, 1, 0, 0); ctx.translate(-state.img.width / 2, -state.img.height / 2);
      ctx.drawImage(state.img, -(state.crop ? state.crop.x : 0), -(state.crop ? state.crop.y : 0)); ctx.restore();
      const cr = state.drag && state.start ? { x: Math.min(state.start.x, state.cur.x), y: Math.min(state.start.y, state.cur.y), w: Math.abs(state.cur.x - state.start.x), h: Math.abs(state.cur.y - state.start.y) } : state.crop;
      if (cr && cr.w > 2) {
        ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, 0, b.w, cr.y); ctx.fillRect(0, cr.y + cr.h, b.w, b.h - cr.y - cr.h); ctx.fillRect(0, cr.y, cr.x, cr.h); ctx.fillRect(cr.x + cr.w, cr.y, b.w - cr.x - cr.w, cr.h);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(cr.x, cr.y, cr.w, cr.h);
        ctx.beginPath(); ctx.moveTo(cr.x + cr.w / 3, cr.y); ctx.lineTo(cr.x + cr.w / 3, cr.y + cr.h); ctx.moveTo(cr.x + cr.w * 2 / 3, cr.y); ctx.lineTo(cr.x + cr.w * 2 / 3, cr.y + cr.h); ctx.moveTo(cr.x, cr.y + cr.h / 3); ctx.lineTo(cr.x + cr.w, cr.y + cr.h / 3); ctx.moveTo(cr.x, cr.y + cr.h * 2 / 3); ctx.lineTo(cr.x + cr.w, cr.y + cr.h * 2 / 3); ctx.stroke();
      }
      $('#cropDim', root).textContent = state.crop ? `${Math.round(state.crop.w)} × ${Math.round(state.crop.h)}` : `${state.img.width} × ${state.img.height}`;
    }
    $$('#ratioChips .st-chip', root).forEach(b => b.onclick = () => {
      state.ratio = +b.dataset.ratio; $$('#ratioChips .st-chip', root).forEach(x => x.classList.toggle('active', x === b));
      const im = state.img; if (!im) return;
      if (state.ratio > 0) { const w = Math.min(im.width, im.height * state.ratio), h = w / state.ratio; state.crop = { x: (im.width - w) / 2, y: (im.height - h) / 2, w, h }; }
      else if (state.ratio === -1) state.crop = null;
      fit(); render();
    });
    const rotate = deg => { if (!state.img) return; const im = state.img, c = document.createElement('canvas'); c.width = Math.abs(deg) === 90 ? im.height : im.width; c.height = Math.abs(deg) === 90 ? im.width : im.height; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(im, -im.width / 2, -im.height / 2); state.img = c; state.crop = null; fit(); render(); };
    const flip = horiz => { if (!state.img) return; const im = state.img, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); if (horiz) { x.translate(c.width, 0); x.scale(-1, 1); } else { x.translate(0, c.height); x.scale(1, -1); } x.drawImage(im, 0, 0); state.img = c; render(); };
    $('#rotL', root).onclick = () => rotate(-90); $('#rotR', root).onclick = () => rotate(90); $('#flipH', root).onclick = () => flip(true); $('#flipV', root).onclick = () => flip(false);
    [['straight', 'straighten', '°'], ['pv', 'pv', ''], ['ph', 'ph', '']].forEach(([id, k, u]) => { const el = $('#' + id, root); el.oninput = () => { state[k] = +el.value; el.nextElementSibling.textContent = el.value + u; render(); }; });
    $('#reset', root).onclick = () => { state.crop = null; state.ratio = 0; state.straighten = 0; state.pv = 0; state.ph = 0; $$('#ratioChips .st-chip', root).forEach((x, i) => x.classList.toggle('active', i === 0)); ['straight', 'pv', 'ph'].forEach(id => { $('#' + id, root).value = 0; $('#' + id, root).nextElementSibling.textContent = '0' + (id === 'straight' ? '°' : ''); }); fit(); render(); };
    $('#done', root).onclick = () => T('已应用裁剪，点击导出保存');
    $('#stExport', root).onclick = async () => {
      if (!state.img) return;
      const cr = state.crop || { x: 0, y: 0, w: state.img.width, h: state.img.height };
      const c = document.createElement('canvas'); c.width = Math.round(cr.w); c.height = Math.round(cr.h);
      const x = c.getContext('2d');
      x.translate(c.width / 2, c.height / 2); x.rotate(state.straighten * Math.PI / 180); x.transform(1, state.pv / 400, state.ph / 400, 1, 0, 0); x.translate(-state.img.width / 2, -state.img.height / 2);
      x.drawImage(state.img, -cr.x, -cr.y);
      download(await toBlob(c), state.file.name.replace(/\.[^.]+$/, '') + '-已裁剪.png'); T(`已导出 ${c.width} × ${c.height}`);
    };
  }


  // ============ CSS / 设计实验室（按工具生成各自功能） ============
  const LAB = {
    'gradient-generator': { name: '渐变生成器', fields: [
      ['角度', 'angle', 'range', 135, 0, 360, '°'], ['起始色', 'c1', 'color', '#c3402f'], ['结束色', 'c2', 'color', '#1f6d68']
    ], css: p => `background: linear-gradient(${p.angle}deg, ${p.c1}, ${p.c2});` },
    'css-shadow': { name: '阴影生成器', fields: [
      ['水平偏移', 'x', 'range', 8, -50, 50, 'px'], ['垂直偏移', 'y', 'range', 12, -50, 50, 'px'], ['模糊', 'blur', 'range', 24, 0, 100, 'px'], ['扩散', 'spread', 'range', 0, -30, 30, 'px'], ['颜色', 'color', 'color', '#20252b'], ['透明度', 'alpha', 'range', 18, 0, 80, '%']
    ], css: p => `box-shadow: ${p.x}px ${p.y}px ${p.blur}px ${p.spread}px ${p.color}${Math.round(p.alpha / 100 * 255).toString(16).padStart(2, '0')};`, demo: 'card' },
    'border-radius': { name: '圆角生成器', fields: [
      ['左上', 'tl', 'range', 16, 0, 100, 'px'], ['右上', 'tr', 'range', 16, 0, 100, 'px'], ['右下', 'br', 'range', 16, 0, 100, 'px'], ['左下', 'bl', 'range', 16, 0, 100, 'px']
    ], css: p => `border-radius: ${p.tl}px ${p.tr}px ${p.br}px ${p.bl}px;`, demo: 'card' },
    'text-shadow-generator': { name: '文字阴影', fields: [
      ['水平', 'x', 'range', 3, -20, 20, 'px'], ['垂直', 'y', 'range', 3, -20, 20, 'px'], ['模糊', 'blur', 'range', 6, 0, 40, 'px'], ['颜色', 'color', 'color', '#20252b']
    ], css: p => `text-shadow: ${p.x}px ${p.y}px ${p.blur}px ${p.color};`, demo: 'text' },
    'glassmorphism-generator': { name: '毛玻璃效果', fields: [
      ['模糊', 'blur', 'range', 12, 0, 40, 'px'], ['透明度', 'alpha', 'range', 18, 0, 90, '%'], ['边框透明度', 'border', 'range', 35, 0, 100, '%'], ['圆角', 'radius', 'range', 18, 0, 60, 'px'], ['背景色', 'color', 'color', '#ffffff']
    ], css: p => `background: ${p.color}${Math.round(p.alpha / 100 * 255).toString(16).padStart(2, '0')};\nbackdrop-filter: blur(${p.blur}px);\nborder: 1px solid rgba(255,255,255,${(p.border / 100).toFixed(2)});\nborder-radius: ${p.radius}px;`, demo: 'glass' },
    'neumorphism-generator': { name: '新拟态效果', fields: [
      ['距离', 'dist', 'range', 8, 1, 30, 'px'], ['模糊', 'blur', 'range', 16, 0, 50, 'px'], ['亮色', 'light', 'color', '#ffffff'], ['暗色', 'dark', 'color', '#b8bcc2'], ['底色', 'bg', 'color', '#e0e5ec']
    ], css: p => `background: ${p.bg};\nbox-shadow: ${p.dist}px ${p.dist}px ${p.blur}px ${p.dark}, -${p.dist}px -${p.dist}px ${p.blur}px ${p.light};`, demo: 'card' },
    'neo-brutalism-generator': { name: '新粗野主义', fields: [
      ['边框宽度', 'bw', 'range', 3, 0, 12, 'px'], ['偏移 X', 'x', 'range', 5, -20, 20, 'px'], ['偏移 Y', 'y', 'range', 5, -20, 20, 'px'], ['主色', 'bg', 'color', '#f4d35e'], ['描边色', 'line', 'color', '#20252b']
    ], css: p => `background: ${p.bg};\nborder: ${p.bw}px solid ${p.line};\nbox-shadow: ${p.x}px ${p.y}px 0 ${p.line};`, demo: 'card' },
    'css-button-generator': { name: '按钮样式生成器', fields: [
      ['背景色', 'bg', 'color', '#c3402f'], ['文字色', 'fg', 'color', '#ffffff'], ['圆角', 'radius', 'range', 8, 0, 40, 'px'], ['内边距 X', 'px', 'range', 22, 4, 60, 'px'], ['内边距 Y', 'py', 'range', 12, 4, 40, 'px'], ['边框', 'bw', 'range', 0, 0, 8, 'px']
    ], css: p => `background: ${p.bg};\ncolor: ${p.fg};\npadding: ${p.py}px ${p.px}px;\nborder: ${p.bw}px solid ${p.fg};\nborder-radius: ${p.radius}px;`, demo: 'button' },
    'font-pairing': { name: '字体搭配', fields: [
      ['标题字体', 'head', 'select', 'serif', [['serif', '宋体 / 衬线'], ['sans', '黑体 / 无衬线'], ['mono', '等宽字体']]], ['正文字体', 'body', 'select', 'sans', [['sans', '黑体 / 无衬线'], ['serif', '宋体 / 衬线'], ['mono', '等宽字体']]], ['标题字号', 'size', 'range', 38, 16, 80, 'px'], ['行高', 'lh', 'range', 1.6, 1, 2.4, '']
    ], css: p => `h1 { font-family: ${p.head === 'serif' ? '"Songti SC", Georgia, serif' : p.head === 'mono' ? 'monospace' : 'system-ui, sans-serif'}; font-size: ${p.size}px; }\np { font-family: ${p.body === 'serif' ? 'Georgia, serif' : p.body === 'mono' ? 'monospace' : 'system-ui, sans-serif'}; line-height: ${p.lh}; }`, demo: 'font' },
    'palette-generator': { name: '配色方案生成', fields: [
      ['基色', 'base', 'color', '#c3402f'], ['方案', 'scheme', 'select', 'analogous', [['analogous', '邻近色'], ['complementary', '互补色'], ['triadic', '三角色'], ['monochrome', '单色阶']]]
    ], css: null, demo: 'palette' }
  };
  const LAB_KEYS = Object.keys(LAB);
  function hexHslShift(hex, dh, ds, dl) {
    let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) { const d = max - min; s = l > .5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    h = (h + dh + 1) % 1; s = clamp(s + ds, 0, 1); l = clamp(l + dl, 0, 1);
    const hue2 = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    let R, G, B;
    if (s === 0) R = G = B = l; else { const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; R = hue2(p, q, h + 1 / 3); G = hue2(p, q, h); B = hue2(p, q, h - 1 / 3); }
    return '#' + [R, G, B].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }
  function mountCssLab(slug, root) {
    const cfg = LAB[slug]; const p = {}; cfg.fields.forEach(f => p[f[1]] = f[3]);
    root.innerHTML = `<div class="lab">
      <div class="lab-head"><div><strong>${cfg.name}</strong><span>实时预览 · 一键复制 CSS</span></div><div class="toolbar" style="margin:0"><button class="btn btn-sm" id="labCopy">复制 CSS</button><button class="btn btn-sm" id="labReset">重置</button></div></div>
      <div class="lab-body">
        <div class="lab-controls"><h3>参数</h3>${cfg.fields.map(f => {
          const [label, key, type, def, min, max, unit] = f;
          if (type === 'range') return `<div class="st-slider"><label>${label}</label><input type="range" id="f_${key}" min="${min}" max="${max}" step="${max <= 3 ? .1 : 1}" value="${def}"><output>${def}${unit || ''}</output></div>`;
          if (type === 'color') return `<div class="field"><label>${label}</label><input type="color" id="f_${key}" value="${def}" style="width:80px;height:34px;padding:2px"></div>`;
          return `<div class="field"><label>${label}</label><select id="f_${key}">${(f[4] || []).map(([v, n]) => `<option value="${v}" ${v === def ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
        }).join('')}</div>
        <div class="lab-preview"><h3>预览</h3><div class="lab-stage" id="labStage"></div><div class="lab-code"><pre id="labCss"></pre></div></div>
      </div>
    </div>`;
    function apply() {
      const stage = $('#labStage', root), css = $('#labCss', root);
      let text = '';
      if (cfg.demo === 'palette') {
        const shifts = cfg.fields.find(f => f[1] === 'scheme');
        const scheme = p.scheme, base = p.base;
        const colors = scheme === 'complementary' ? [base, hexHslShift(base, .5, 0, 0), hexHslShift(base, .5, -.2, .1), hexHslShift(base, 0, -.3, .25), hexHslShift(base, .5, -.3, -.2)]
          : scheme === 'triadic' ? [base, hexHslShift(base, 1 / 3, 0, 0), hexHslShift(base, 2 / 3, 0, 0), hexHslShift(base, 1 / 3, -.2, .2), hexHslShift(base, 2 / 3, 0, -.2)]
          : scheme === 'monochrome' ? [hexHslShift(base, 0, 0, -.2), hexHslShift(base, 0, 0, -.1), base, hexHslShift(base, 0, 0, .1), hexHslShift(base, 0, 0, .2)]
          : [hexHslShift(base, -.08, 0, 0), hexHslShift(base, -.04, 0, 0), base, hexHslShift(base, .04, 0, 0), hexHslShift(base, .08, 0, 0)];
        stage.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;min-height:260px;background:var(--surface-2)';
        stage.innerHTML = colors.map(c => `<div style="width:76px;height:180px;border-radius:6px;background:${c};display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;color:#fff;font:11px monospace;text-shadow:0 1px 3px #000">${c}</div>`).join('');
        text = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`;
      } else if (cfg.demo === 'glass') {
        stage.style.cssText = 'min-height:260px;position:relative;overflow:hidden;background:linear-gradient(135deg,#7C3AED,#06B6D4,#f59e0b)';
        stage.innerHTML = `<div id="glassBox" style="width:60%;height:58%;position:absolute;left:20%;top:21%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;font-weight:600;text-shadow:0 1px 4px rgba(0,0,0,.3)">毛玻璃卡片</div>`;
        $('#glassBox', stage).style.cssText += cfg.css(p);
        text = `.glass {\n  ${cfg.css(p).replace(/\n/g, '\n  ')}\n}`;
      } else if (cfg.demo === 'text') {
        stage.style.cssText = 'min-height:260px;display:flex;align-items:center;justify-content:center;background:var(--surface-2);font-size:44px;font-weight:700';
        stage.textContent = '方寸工坊 · 文字阴影';
        stage.style.cssText += cfg.css(p);
        text = cfg.css(p);
      } else if (cfg.demo === 'font') {
        stage.style.cssText = 'min-height:260px;padding:26px;background:var(--surface-2)';
        stage.innerHTML = `<h1 id="fHead" style="margin:0 0 14px">方寸工坊 · 中文排版</h1><p id="fBody" style="margin:0;color:var(--muted)">所有工具都在你的浏览器里运行，文件不会上传到任何服务器。字体搭配可以让标题和正文形成层次。</p>`;
        $('#fHead', stage).style.cssText = `font-family:${p.head === 'serif' ? '"Songti SC",Georgia,serif' : p.head === 'mono' ? 'monospace' : 'system-ui,sans-serif'};font-size:${p.size}px`;
        $('#fBody', stage).style.cssText = `font-family:${p.body === 'serif' ? 'Georgia,serif' : p.body === 'mono' ? 'monospace' : 'system-ui,sans-serif'};line-height:${p.lh}`;
        text = cfg.css(p);
      } else if (cfg.demo === 'button') {
        stage.style.cssText = 'min-height:260px;display:flex;align-items:center;justify-content:center;background:var(--surface-2)';
        stage.innerHTML = `<button id="fBtn" style="font:inherit;font-size:16px;cursor:pointer">点我试试</button>`;
        $('#fBtn', stage).style.cssText += cfg.css(p);
        text = `.btn {\n  ${cfg.css(p).replace(/\n/g, '\n  ')}\n}`;
      } else if (cfg.demo === 'card') {
        stage.style.cssText = 'min-height:260px;display:flex;align-items:center;justify-content:center;background:var(--surface-2)';
        stage.innerHTML = `<div id="fCard" style="width:220px;height:130px;background:#fff;color:var(--ink);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600">预览卡片</div>`;
        $('#fCard', stage).style.cssText += cfg.css(p);
        text = `.card {\n  ${cfg.css(p).replace(/\n/g, '\n  ')}\n}`;
      } else {
        stage.style.cssText = 'min-height:260px';
        stage.style.cssText += cfg.css(p);
        text = cfg.css(p);
      }
      css.textContent = text;
    }
    cfg.fields.forEach(f => {
      const el = $('#f_' + f[1], root);
      el.oninput = () => {
        p[f[1]] = f[2] === 'range' ? +el.value : el.value;
        if (f[2] === 'range') { const out = el.nextElementSibling; if (out) out.textContent = el.value + (f[6] || ''); }
        apply();
      };
    });
    $('#labCopy', root).onclick = () => { const t = $('#labCss', root).textContent; if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => T('CSS 已复制')); else T('请手动复制'); };
    $('#labReset', root).onclick = () => { cfg.fields.forEach(f => { const el = $('#f_' + f[1], root); el.value = f[3]; p[f[1]] = f[3]; if (f[2] === 'range') el.nextElementSibling.textContent = f[3] + (f[6] || ''); }); apply(); };
    apply();
  }

  window.StudioEngines = {
    handles(s) { return ['photo-editor', 'screenshot-studio', 'image-compress', 'image-resize', 'image-crop'].includes(s) || LAB_KEYS.includes(s); },
    mount(tool, root) { if (LAB_KEYS.includes(tool.slug)) return mountCssLab(tool.slug, root); const m = { 'photo-editor': mountPhotoEditor, 'screenshot-studio': mountScreenshotStudio, 'image-compress': mountImageCompress, 'image-resize': mountImageResize, 'image-crop': mountImageCrop }; return m[tool.slug](root); }
  };
})();
