/* 方寸工坊 · 路由与界面 */
(function () {
  'use strict';
  const D = window.TOOL_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main');

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('fc_' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('fc_' + k, JSON.stringify(v)); } catch {} }
  };

  const state = {
    favs: new Set(store.get('favs', [])),
    recent: store.get('recent', []),
    theme: store.get('theme', 'light')
  };

  // 构建注册表
  const bySlug = new Map();
  const catMap = new Map(D.categories.map(c => [c.id, c]));
  Object.entries(D.tools).forEach(([cat, list]) => {
    list.forEach(([slug, name, desc], i) => {
      if (!bySlug.has(slug)) bySlug.set(slug, { slug, name, desc, cats: [], index: i });
      const t = bySlug.get(slug);
      if (!t.cats.includes(cat)) t.cats.push(cat);
    });
  });
  const allTools = Array.from(bySlug.values());
  const catTools = id => (D.tools[id] || []).map(x => bySlug.get(x[0])).filter(Boolean);

  function toast(msg) {
    const el = $('#toast');
    const modal = $('#contactModal');
    // 弹框可见时，提示浮到顶部并置于遮罩之上
    document.body.classList.toggle('modal-open', !!modal && !modal.hidden);
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }
  window.toast = toast;

  function applyTheme() {
    document.body.classList.toggle('dark', state.theme === 'dark');
    $('#themeToggle').textContent = state.theme === 'dark' ? '☀' : '◐';
  }

  function renderSidebar() {
    $('#categoryNav').innerHTML = D.categories.map(c =>
      `<a href="#/cat/${c.id}" data-cat="${c.id}"><span>${c.icon}</span>${c.name}<em>${catTools(c.id).length}</em></a>`
    ).join('');
  }

  function markActive(cat) {
    $$('#categoryNav a').forEach(a => a.classList.toggle('active', a.dataset.cat === cat));
  }

  function toolCard(t, i) {
    const on = state.favs.has(t.slug);
    return `<a class="tool-card" href="#/tool/${encodeURIComponent(t.slug)}">
      <span class="num">${String(i + 1).padStart(2, '0')}</span>
      <span class="body"><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p></span>
      <button class="fav ${on ? 'on' : ''}" data-fav="${esc(t.slug)}" title="收藏">${on ? '★' : '☆'}</button>
    </a>`;
  }

  function grid(list) { return `<div class="tool-grid">${list.map(toolCard).join('')}</div>`; }

  function home() {
    markActive(null);
    const featured = ['image-compress', 'pdf-merge', 'json-studio', 'regex-tester', 'markdown-editor', 'qr-generator', 'video-to-gif', 'invoice-generator'];
    const fTools = featured.map(s => bySlug.get(s)).filter(Boolean);
    main.innerHTML = `
      <section class="hero">
        <div class="eyebrow">全部在本地完成 · 无需上传</div>
        <h1>把常用工具，<br>装进<span>一方屏幕</span>。</h1>
        <p>图片、PDF、表格、文字、代码、设计与音视频——打开网页就能用。文件始终留在你的设备里，不上传、不排队、不留痕迹。</p>
        <div class="hero-stats">
          <div><b>${allTools.length}</b><small>款工具</small></div>
          <div><b>${D.categories.length}</b><small>个分类</small></div>
          <div><b>0</b><small>文件上传</small></div>
          <div><b>100%</b><small>浏览器本地运行</small></div>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#/cat/images">开始使用 →</a>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>按分类找工具</h2><a href="#/search/">查看全部工具 →</a></div>
        <div class="cat-grid">${D.categories.map(c => `
          <a class="cat-card" href="#/cat/${c.id}">
            <span class="cat-ico">${c.icon}</span><span class="cat-count">${catTools(c.id).length}</span>
            <h3>${c.name}</h3><p>${c.desc}</p>
          </a>`).join('')}</div>
      </section>
      <section class="section">
        <div class="section-head"><h2>大家常用</h2><span class="count">点开即用</span></div>
        ${grid(fTools)}
      </section>
      <section class="section">
        <div class="section-head"><h2>为什么会选择方寸工坊</h2></div>
        <div class="cat-grid">
          <div class="cat-card"><span class="cat-ico">⌁</span><h3>文件不出行</h3><p>所有处理都在浏览器内完成，敏感资料不必上传到陌生服务器。</p></div>
          <div class="cat-card"><span class="cat-ico">⚡</span><h3>打开就能用</h3><p>无需注册、没有广告弹窗，工具之间还可以连续接力使用。</p></div>
          <div class="cat-card"><span class="cat-ico">中</span><h3>为中文优化</h3><p>术语、示例、单位与排版都按中文习惯设计。</p></div>
        </div>
      </section>`;
  }

  function category(id) {
    const c = catMap.get(id);
    if (!c) return notFound();
    markActive(id);
    const list = catTools(id);
    const keywords = Array.from(new Set(list.flatMap(t => t.cats)));
    main.innerHTML = `
      <div class="breadcrumb"><a href="#/">首页</a> / ${c.name}</div>
      <div class="page-head">
        <div><h1>${c.icon} ${c.name}</h1><p>${c.desc}。共 <span class="count">${list.length}</span> 款工具，全部本地运行。</p></div>
        <div class="count">${list.length} 款</div>
      </div>
      <div class="filters">
        <button class="filter-chip active" data-filter="all">全部 ${list.length}</button>
        ${keywords.map(k => `<button class="filter-chip" data-filter="${k}">${catMap.get(k)?.name || k}</button>`).join('')}
        <select class="sort-select" id="sortSelect"><option value="default">推荐排序</option><option value="az">名称 A–Z</option><option value="fav">收藏优先</option></select>
      </div>
      <div id="catGrid">${grid(list)}</div>`;
    const doFilter = () => {
      const f = $('.filters .filter-chip.active')?.dataset.filter || 'all';
      const sort = $('#sortSelect').value;
      let out = f === 'all' ? list : list.filter(t => t.cats.includes(f));
      if (sort === 'az') out = [...out].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
      if (sort === 'fav') out = [...out].sort((a, b) => state.favs.has(b.slug) - state.favs.has(a.slug));
      $('#catGrid').innerHTML = grid(out);
    };
    $$('.filters .filter-chip').forEach(b => b.onclick = () => {
      $$('.filters .filter-chip').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); doFilter();
    });
    $('#sortSelect').onchange = doFilter;
  }

  function search(q) {
    markActive(null);
    q = (q || '').trim();
    let list;
    if (!q) list = allTools;
    else {
      const k = q.toLowerCase();
      list = allTools.filter(t => (t.name + t.desc + t.slug + t.cats.map(c => catMap.get(c)?.name).join('')).toLowerCase().includes(k));
    }
    main.innerHTML = `
      <div class="page-head">
        <div><h1>${q ? `搜索「${esc(q)}」` : '全部工具'}</h1><p>共找到 ${list.length} 款工具</p></div>
        <div class="count">${list.length} 款</div>
      </div>
      ${list.length ? grid(list) : `<div class="empty"><h3>没有找到相关工具</h3><p>换个关键词试试，比如「压缩」「二维码」「时间戳」。</p></div>`}`;
  }

  function favorites() {
    markActive(null);
    const list = allTools.filter(t => state.favs.has(t.slug));
    main.innerHTML = `
      <div class="page-head"><div><h1>☆ 我的收藏</h1><p>收藏保存在本机浏览器里，共 ${list.length} 款</p></div></div>
      ${list.length ? grid(list) : `<div class="empty"><h3>还没有收藏</h3><p>在工具卡片右上角点一下 ☆ 就能收藏。</p></div>`}`;
  }

  function recent() {
    markActive(null);
    const list = state.recent.map(s => bySlug.get(s)).filter(Boolean);
    main.innerHTML = `
      <div class="page-head"><div><h1>◷ 最近使用</h1><p>最近打开的 ${list.length} 款工具</p></div></div>
      ${list.length ? grid(list) : `<div class="empty"><h3>暂无记录</h3><p>打开任意工具后会自动出现在这里。</p></div>`}`;
  }

  function toolPage(slug) {
    const t = bySlug.get(slug);
    if (!t) return notFound();
    markActive(t.cats[0]);
    state.recent = [slug, ...state.recent.filter(s => s !== slug)].slice(0, 20);
    store.set('recent', state.recent);
    const related = allTools.filter(x => x.slug !== slug && x.cats.some(c => t.cats.includes(c))).slice(0, 8);
    main.innerHTML = `
      <div class="breadcrumb"><a href="#/">首页</a> / ${t.cats.map(c => `<a href="#/cat/${c}">${catMap.get(c)?.name}</a>`).join(' / ')} / ${esc(t.name)}</div>
      <div class="tool-head">
        <div><h1>${esc(t.name)}</h1><p class="sub">${esc(t.desc)}</p>
          <div class="tags">${t.cats.map(c => `<span class="tag">${catMap.get(c)?.name || c}</span>`).join('')}<span class="tag">本地运行</span></div>
        </div>
        <div class="toolbar" style="margin:0">
          <button class="btn btn-sm" id="favBtn">${state.favs.has(slug) ? '★ 已收藏' : '☆ 收藏'}</button>
          <a class="btn btn-sm" href="#/cat/${t.cats[0]}">返回分类</a>
        </div>
      </div>
      <div class="tool-layout">
        <section class="workbench" id="engineRoot"></section>
        <div class="tool-below">
          <section class="tool-info-card privacy-card">
            <h3>隐私说明</h3>
            <div class="privacy-box"><strong>文件不上传</strong><br>这个工具在你当前的浏览器标签页里运行。除非你自己主动发送，数据不会离开这台设备。</div>
          </section>
          <section class="tool-info-card">
            <h3>相关工具</h3>
            <div class="related-list">${related.map(r => `<a href="#/tool/${encodeURIComponent(r.slug)}">${esc(r.name)}</a>`).join('')}</div>
          </section>
          <section class="tool-info-card">
            <h3>小提示</h3>
            <div class="tip-text">按 <kbd>/</kbd> 可以快速搜索工具；点左侧分类可以连续使用同类工具。</div>
          </section>
        </div>
      </div>`;
    $('#favBtn').onclick = () => {
      if (state.favs.has(slug)) state.favs.delete(slug); else state.favs.add(slug);
      store.set('favs', [...state.favs]);
      toast(state.favs.has(slug) ? '已收藏' : '已取消收藏');
      $('#favBtn').textContent = state.favs.has(slug) ? '★ 已收藏' : '☆ 收藏';
    };
    try {
      window.Engines.mount(t, $('#engineRoot'));
    } catch (e) {
      console.error(e);
      $('#engineRoot').innerHTML = `<div class="notice error">工具加载失败：${esc(e.message)}</div>`;
    }
  }

  // ---- 合规页面 ----
  const C = D.compliance || {};
  const emailLine = C.email ? `，或发送邮件至 <a href="mailto:${esc(C.email)}">${esc(C.email)}</a>` : '';
  const LEGAL = {
    privacy: {
      title: '隐私说明', sub: '文件不出浏览器，数据不进服务器',
      body: `
        <h2>一句话说明</h2>
        <p>本站所有工具都在你的浏览器标签页内运行。你选择的文件、输入的文字，<strong>不会被上传到任何服务器</strong>——因为本站是纯静态站点，没有服务端，也没有数据库。</p>
        <h2>本机保存了什么</h2>
        <ul>
          <li>为了让「收藏」「最近使用」「深浅主题」在下次打开时仍然生效，本站使用浏览器的 localStorage 在本机保存这几项偏好。清除浏览器站点数据即可全部删除。</li>
          <li>除此之外不写入 Cookie、不做行为追踪，也不接入任何统计、广告或用户画像脚本。</li>
        </ul>
        <h2>网络请求</h2>
        <ul>
          <li>页面、样式、脚本，以及二维码、ZIP、PDF、AVIF 编码等依赖，全部随本站一同托管；加载时不向第三方 CDN 发起请求。</li>
          <li>AVIF 编码所用的 WebAssembly 模块约 3.4MB，仅在你选择 AVIF 输出时才按需加载，不会在打开页面时下载。</li>
        </ul>
        <h2>第三方链接</h2>
        <p>「联系我们」会跳转到小红书等第三方平台。离开本站后，你的浏览与数据适用该平台自身的规则，与本站无关。</p>
        <h2>账号与未成年人</h2>
        <p>本站不设账号、不需注册登录，不向未成年人收集任何信息，也不包含任何需要提交个人信息的功能。</p>
        <h2>变更与联系</h2>
        <p>本说明如有更新会直接修订本页。如有疑问，可通过页脚「联系我们」与我们取得联系${emailLine}。</p>`
    },
    disclaimer: {
      title: '免责声明', sub: '免费、非经营性，按「现状」提供',
      body: `
        <h2>按「现状」提供</h2>
        <p>本站为免费、非经营性的个人工具集合，不提供任何付费服务。所有工具按「现状」提供，不附带任何明示或暗示的担保；我们不对结果的准确性、完整性或特定用途的适用性作出承诺。</p>
        <h2>请自行复核</h2>
        <ul>
          <li>涉及财务、税务、法律、医疗、工程等场景的计算与换算结果<strong>仅供参考</strong>，正式用途请自行核对或咨询专业人士。</li>
          <li>压缩、转码、剪辑、格式转换等处理可能改变文件质量或清除元数据，重要文件请先自行备份。</li>
          <li>输出文件由你的浏览器生成并保存在本机，本站不留存副本，也不承担文件丢失的责任。</li>
        </ul>
        <h2>你的内容，你负责</h2>
        <p>你需对所上传、输入或生成的内容拥有合法权利，并自行承担使用后果。请勿将本站工具用于侵犯他人权益或违反法律法规的用途。</p>
        <h2>知识产权与侵权通知</h2>
        <p>本站的界面、文案与自研代码为原创；随附的第三方开源组件版权归各自作者所有，许可清单见「开源许可」。文中小红书等第三方名称与商标归各自权利人所有，仅作跳转指引，不代表关联或背书。</p>
        <p>工具的功能分类属于通用工具类目的常见归纳。若你认为站内某处内容涉及你的合法权益，请通过页脚「联系我们」告知，我们会及时核实并处理。</p>`
    },
    licenses: {
      title: '开源许可', sub: '感谢这些开源项目',
      body: `
        <p>本站自研部分为原创代码。以下第三方开源组件随本站一同分发，版权归各自作者所有，按其原始许可证使用；各压缩文件内保留了原始版权与许可头注释。</p>
        <div class="legal-table"><table>
          <thead><tr><th>组件</th><th>用途</th><th>许可证</th><th>项目地址</th></tr></thead>
          <tbody>
            <tr><td>qrcode</td><td>二维码生成</td><td>MIT</td><td><a href="https://github.com/soldair/node-qrcode" target="_blank" rel="noopener noreferrer">soldair/node-qrcode</a></td></tr>
            <tr><td>JSZip 3.10.2</td><td>ZIP 压缩与解压缩</td><td>MIT / GPLv3 双许可（本站按 MIT 条款使用）</td><td><a href="https://github.com/Stuk/jszip" target="_blank" rel="noopener noreferrer">Stuk/jszip</a></td></tr>
            <tr><td>pako</td><td>JSZip 内置的 deflate 实现</td><td>MIT</td><td><a href="https://github.com/nodeca/pako" target="_blank" rel="noopener noreferrer">nodeca/pako</a></td></tr>
            <tr><td>pdf-lib</td><td>PDF 读写、合并与编辑</td><td>MIT（打包内含 Apache-2.0 辅助代码）</td><td><a href="https://github.com/Hopding/pdf-lib" target="_blank" rel="noopener noreferrer">Hopding/pdf-lib</a></td></tr>
            <tr><td>PDF.js</td><td>PDF 解析与页面渲染</td><td>Apache-2.0 · Mozilla Foundation</td><td><a href="https://github.com/mozilla/pdf.js" target="_blank" rel="noopener noreferrer">mozilla/pdf.js</a></td></tr>
            <tr><td>@jsquash/avif · libavif / aom</td><td>AVIF 编码（WebAssembly）</td><td>MIT · BSD 系许可</td><td><a href="https://github.com/jamsinclair/jSquash" target="_blank" rel="noopener noreferrer">jSquash</a></td></tr>
          </tbody>
        </table></div>
        <p style="margin-top:18px">完整许可文本以各项目官方仓库的 LICENSE 文件为准。若你是上述组件的作者并认为署名或许可标注有误，请通过页脚「联系我们」告知。</p>`
    }
  };

  function legalPage(kind) {
    const p = LEGAL[kind];
    if (!p) return notFound();
    markActive(null);
    main.innerHTML = `
      <div class="breadcrumb"><a href="#/">首页</a> / ${p.title}</div>
      <div class="page-head"><div><h1>${p.title}</h1><p>${p.sub}</p></div></div>
      <article class="legal-doc">${p.body}</article>`;
  }

  function renderBeian() {
    const el = $('#footerBeian');
    if (!el) return;
    const parts = [`© ${C.since || new Date().getFullYear()} ${esc(C.owner || D.brand)}`];
    if (C.icp) parts.push(`<a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">${esc(C.icp)}</a>`);
    if (C.police) {
      const code = (String(C.police).match(/\d{6,}/) || [''])[0];
      const href = code ? `https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=${code}` : 'https://www.beian.gov.cn/';
      parts.push(`<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(C.police)}</a>`);
    }
    if (!C.icp) parts.push('<span>个人非经营性站点 · 全部工具免费使用</span>');
    el.innerHTML = parts.join('<i>·</i>');
  }

  function notFound() {
    main.innerHTML = `<div class="empty"><h3>找不到这个页面</h3><p><a href="#/">返回首页</a></p></div>`;
  }

  function markNav() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const seg = h.split('/')[0] || 'home';
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === seg));
  }

  function route() {
    markNav();
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!h) return home();
    const [seg, ...rest] = h.split('/');
    if (seg === 'cat') return category(rest.join('/'));
    if (seg === 'tool') return toolPage(rest.join('/'));
    if (seg === 'search') return search(rest.join('/'));
    if (seg === 'favorites') return favorites();
    if (seg === 'recent') return recent();
    if (seg === 'privacy' || seg === 'disclaimer' || seg === 'licenses') return legalPage(seg);
    if (seg === 'contact') { openContact(); return home(); }
    return notFound();
  }

  // 事件
  document.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      const slug = fav.dataset.fav;
      if (state.favs.has(slug)) state.favs.delete(slug); else state.favs.add(slug);
      store.set('favs', [...state.favs]);
      fav.classList.toggle('on', state.favs.has(slug));
      fav.textContent = state.favs.has(slug) ? '★' : '☆';
      toast(state.favs.has(slug) ? '已收藏' : '已取消收藏');
    }
  });

  // ---- 联系方式弹窗 ----
  const contactCfg = (D.contact && D.contact.xiaohongshu) || {};
  const contactModal = $('#contactModal');
  function openContact() {
    const desc = $('#contactDesc'), handle = $('#contactHandle'), open = $('#contactOpen'), qr = $('#contactQr');
    const title = $('#contactTitle'), tip = $('#contactTip');
    title.textContent = '在小红书找到' + (contactCfg.name || '我们');
    desc.textContent = contactCfg.desc || '关注我们，获取更多实用工具与技巧';
    handle.textContent = contactCfg.handle || '';
    const fb = $('#contactFeedback'), fbText = $('#contactFeedbackText');
    fb.hidden = !contactCfg.feedback;
    fbText.textContent = contactCfg.feedback || '';
    qr.innerHTML = '';
    contactModal.hidden = false;
    document.body.classList.add('modal-open');
    if (contactCfg.url) {
      open.textContent = '打开小红书主页 →';
      open.href = contactCfg.url;
      open.target = '_blank'; open.rel = 'noopener';
      open.onclick = null;
      tip.textContent = '用小红书扫一扫，或点击上方按钮访问';
    } else {
      open.textContent = '复制小红书号';
      open.removeAttribute('href'); open.removeAttribute('target');
      const legacyCopy = n => {
        const ta = document.createElement('textarea');
        ta.value = n; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch {}
        ta.remove();
        return ok;
      };
      open.onclick = e => {
        e.preventDefault();
        const n = contactCfg.number || (String(contactCfg.handle || '').match(/\d+/) || [''])[0];
        if (!n) return;
        const done = () => toast('已复制小红书号：' + n);
        const fail = () => toast('请手动记下小红书号：' + n);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(n).then(done).catch(() => legacyCopy(n) ? done() : fail());
        } else {
          legacyCopy(n) ? done() : fail();
        }
      };
      tip.textContent = '用小红书扫一扫，或复制小红书号搜索';
    }
    if (contactCfg.qrImage) {
      const img = document.createElement('img');
      img.src = contactCfg.qrImage; img.alt = (contactCfg.name || '小红书') + ' 二维码';
      qr.appendChild(img);
    } else if (contactCfg.url && window.QRCode) {
      QRCode.toCanvas(contactCfg.url, { width: 176, margin: 1, color: { dark: '#20252b', light: '#ffffff' } })
        .then(canvas => { qr.innerHTML = ''; qr.appendChild(canvas); })
        .catch(() => { qr.textContent = '二维码生成失败'; });
    } else {
      qr.textContent = '请在 data.js 中配置小红书信息';
    }
  }
  function closeContact() {
    contactModal.hidden = true;
    document.body.classList.remove('modal-open');
    if (location.hash.startsWith('#/contact')) history.replaceState(null, '', location.pathname + location.search + '#/');
  }
  $('#contactBtn').onclick = openContact;
  $('#contactClose').onclick = closeContact;
  contactModal.addEventListener('click', e => { if (e.target === contactModal) closeContact(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !contactModal.hidden) closeContact(); });

  $('#themeToggle').onclick = () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    store.set('theme', state.theme); applyTheme();
  };

  let searchTimer;
  $('#globalSearch').addEventListener('input', e => {
    clearTimeout(searchTimer);
    const v = e.target.value;
    searchTimer = setTimeout(() => {
      if (v.trim()) location.hash = '#/search/' + encodeURIComponent(v.trim());
      else if (location.hash.startsWith('#/search')) location.hash = '#/';
    }, 180);
  });

  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      e.preventDefault(); $('#globalSearch').focus();
    }
  });

  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  applyTheme(); renderSidebar(); renderBeian(); route();
})();
