/* 方寸工坊 · 浏览器端工具引擎 */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (s) => window.toast && window.toast(s);

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => T('已复制')).catch(() => fallback());
    else fallback();
    function fallback() {
      const ta = document.createElement('textarea'); ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); T('已复制'); } catch { T('复制失败，请手动选择'); }
      ta.remove();
    }
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function downloadText(text, name, type = 'text/plain;charset=utf-8') { download(new Blob([text], { type }), name); }
  const readText = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); });
  const readBuf = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsArrayBuffer(f); });
  const readData = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function fmtSize(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'; }
  function splitLines(s) { return s.replace(/\r\n?/g, '\n').split('\n'); }
  function unique(arr) { return [...new Set(arr)]; }

  function dropzone(root, opts) {
    const id = 'dz' + Math.random().toString(36).slice(2, 8);
    root.insertAdjacentHTML('beforeend', `
      <div class="field"><label>${esc(opts.label || '选择文件')}</label>
        <div class="dropzone" id="${id}">
          <span class="dz-icon">⇪</span>
          <strong>${esc(opts.title || '点击选择文件，或把文件拖到这里')}</strong>
          <p>${esc(opts.hint || '文件只在本地读取，不会上传')}</p>
          <input type="file" id="${id}_input" ${opts.multiple ? 'multiple' : ''} ${opts.accept ? `accept="${opts.accept}"` : ''} hidden>
        </div>
        <div id="${id}_info"></div>
      </div>`);
    const dz = $('#' + id, root), inp = $('#' + id + '_input', root);
    dz.onclick = () => inp.click();
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); handle(e.dataTransfer.files); };
    inp.onchange = () => handle(inp.files);
    function handle(files) {
      if (!files.length) return;
      opts.onFile(opts.multiple ? Array.from(files) : files[0], $('#' + id + '_info', root));
    }
    return { input: inp, info: () => $('#' + id + '_info', root) };
  }

  function textWorkbench(root, cfg) {
    root.innerHTML = `
      <div class="tabs" id="modeTabs">${cfg.modes ? cfg.modes.map((m, i) => `<button class="tab ${i === 0 ? 'active' : ''}" data-mode="${m.id}">${m.name}</button>`).join('') : ''}</div>
      <div class="grid-2">
        <div class="field"><label>${esc(cfg.inputLabel || '输入内容')}</label>
          <textarea id="inText" placeholder="${esc(cfg.placeholder || '在这里输入或粘贴文本…')}"></textarea>
          <div id="inExtra"></div>
        </div>
        <div class="field"><label>${esc(cfg.outputLabel || '处理结果')}</label>
          <textarea id="outText" readonly></textarea>
          <div id="outExtra"></div>
        </div>
      </div>
      <div class="toolbar">
        <button class="btn btn-primary" id="runBtn">${esc(cfg.runLabel || '开始处理')}</button>
        <button class="btn" id="copyBtn">复制结果</button>
        <button class="btn" id="downloadBtn">下载结果</button>
        <button class="btn btn-ghost" id="clearBtn">清空</button>
        <span id="statusLine" style="font-size:12px;color:var(--muted);align-self:center"></span>
      </div>
      ${cfg.note ? `<div class="notice">${cfg.note}</div>` : ''}`;
    const input = $('#inText', root), output = $('#outText', root);
    const run = () => {
      try {
        const v = input.value;
        const r = cfg.fn(v, root);
        if (typeof r === 'string') output.value = r;
        else if (r && typeof r.then === 'function') r.then(x => { output.value = typeof x === 'string' ? x : JSON.stringify(x, null, 2); });
        const status = $('#statusLine', root);
        if (status && cfg.status) status.textContent = cfg.status(input.value, output.value);
      } catch (e) { output.value = '处理失败：' + e.message; }
    };
    $('#runBtn', root).onclick = run;
    if (cfg.live !== false) input.addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 180); });
    $('#copyBtn', root).onclick = () => copy(output.value);
    $('#downloadBtn', root).onclick = () => downloadText(output.value, cfg.filename || 'result.txt', cfg.mime);
    $('#clearBtn', root).onclick = () => { input.value = ''; output.value = ''; input.focus(); };
    $$('#modeTabs .tab', root).forEach(b => b.onclick = () => {
      $$('#modeTabs .tab', root).forEach(x => x.classList.remove('active')); b.classList.add('active');
      if (cfg.onMode) cfg.onMode(b.dataset.mode, root); run();
    });
    root._run = run;
    setTimeout(run, 60);
    return { input, output, run };
  }

  // ---------- 文本处理 ----------
  const extract = (s, re) => (s.match(re) || []).join('\n');
  const words = s => (s.match(/[\u4e00-\u9fa5]+|[A-Za-z0-9_'-]+/g) || []);
  const casers = {
    camel: s => words(s).map((w, i) => i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join(''),
    pascal: s => words(s).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(''),
    snake: s => words(s).map(w => w.toLowerCase()).join('_'),
    kebab: s => words(s).map(w => w.toLowerCase()).join('-'),
    constant: s => words(s).map(w => w.toUpperCase()).join('_'),
    dot: s => words(s).map(w => w.toLowerCase()).join('.'),
    path: s => words(s).map(w => w.toLowerCase()).join('/'),
    title: s => s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()),
    sentence: s => s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, c => c.toUpperCase())
  };
  const TO_OPS = {
    lowercase: s => s.toLowerCase(), uppercase: s => s.toUpperCase(),
    'title-case': casers.title, 'sentence-case': casers.sentence,
    'camel-case': casers.camel, 'pascal-case': casers.pascal, 'snake-case': casers.snake,
    'kebab-case': casers.kebab, 'constant-case': casers.constant, 'dot-case': casers.dot,
    'path-case': casers.path,
    'slug-generator': s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, ''),
    'remove-duplicate-lines': s => unique(splitLines(s)).join('\n'),
    'sort-lines': s => splitLines(s).sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })).join('\n'),
    'reverse-lines': s => splitLines(s).reverse().join('\n'),
    'remove-empty-lines': s => splitLines(s).filter(x => x.trim()).join('\n'),
    'shuffle-lines': s => { const a = splitLines(s); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join('\n'); },
    'trim-whitespace': s => splitLines(s).map(x => x.trim()).join('\n'),
    'remove-extra-spaces': s => s.replace(/[ \t]+/g, ' '),
    'strip-html-tags': s => s.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ''),
    'smart-quotes': s => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"),
    'extract-urls': s => extract(s, /https?:\/\/[^\s<>"'）)]+/g),
    'extract-emails': s => extract(s, /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g),
    'extract-hashtags': s => extract(s, /#[\w\u4e00-\u9fa5]+/g),
    'extract-mentions': s => extract(s, /@[\w\u4e00-\u9fa5]+/g),
    'extract-numbers': s => extract(s, /-?\d+(?:\.\d+)?/g),
    'extract-phone-numbers': s => extract(s, /(?:\+?86[- ]?)?1[3-9]\d{9}/g),
    'whitespace-visualizer': s => s.replace(/\t/g, '→').replace(/ /g, '·').replace(/\u00a0/g, '⍽').replace(/\n/g, '↵\n'),
    'line-numbers': s => splitLines(s).map((x, i) => String(i + 1).padStart(4, ' ') + ' | ' + x).join('\n'),
    'find-replace': (s, root) => {
      const q = $('#findQ', root)?.value || '', r = $('#findR', root)?.value || '';
      if (!q) return s;
      if ($('#regexMode', root)?.checked) { const f = new RegExp(q, $('#caseMode', root)?.checked ? 'g' : 'gi'); return s.replace(f, r); }
      return s.split(q).join(r);
    },
    'text-redactor': s => s.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[邮箱已遮盖]').replace(/(?:\+?86[- ]?)?1[3-9]\d{9}/g, '[手机号已遮盖]').replace(/\b\d{16,19}\b/g, '[卡号已遮盖]'),
    'lorem-ipsum': s => {
      const n = Math.max(1, Math.min(100, parseInt(s || '5')));
      const w = '工作 效率 本地 浏览器 工具 文档 图片 数据 处理 设计 代码 文件 格式 转换 分析 生成 安全 隐私 快速 简洁'.split(' ');
      return Array.from({ length: n }, (_, i) => w.slice(i % w.length).concat(w.slice(0, i % w.length)).join('') + '。').join('\n');
    },
    'fancy-to-plain-text': s => s.normalize('NFKD').replace(/[\u0300-\u036f\u20d0-\u20ff]/g, ''),
    'reverse-audio': s => splitLines(s).reverse().join('\n')
  };
  const FANCY = {
    bold: s => s.replace(/[A-Za-z]/g, c => String.fromCodePoint(0x1D400 + (c <= 'Z' ? c.charCodeAt(0) - 65 : c.charCodeAt(0) - 97 + 26))),
    italic: s => s.replace(/[A-Za-z]/g, c => String.fromCodePoint(0x1D434 + (c <= 'Z' ? c.charCodeAt(0) - 65 : c.charCodeAt(0) - 97 + 26))),
    cursive: s => s.replace(/[A-Za-z]/g, c => String.fromCodePoint(0x1D49C + (c <= 'Z' ? c.charCodeAt(0) - 65 : c.charCodeAt(0) - 97 + 26))),
    strikethrough: s => s.split('').map(c => c + '\u0336').join(''),
    upside: s => s.split('').reverse().map(c => ({ a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z' }[c.toLowerCase()] || c)).join(''),
    smallcaps: s => s.replace(/[a-z]/g, c => 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'[c.charCodeAt(0) - 97]),
    bubble: s => s.replace(/[A-Za-z]/g, c => String.fromCodePoint(0x24B6 + (c.toUpperCase().charCodeAt(0) - 65)))
  };
  FANCY['fancy-text-generator'] = FANCY.bold;
  Object.keys(FANCY).forEach(k => { TO_OPS[k + '-text-generator'] = FANCY[k]; });
  TO_OPS['bold-text-generator'] = FANCY.bold;
  TO_OPS['italic-text-generator'] = FANCY.italic;
  TO_OPS['cursive-text-generator'] = FANCY.cursive;
  TO_OPS['strikethrough-text'] = FANCY.strikethrough;
  TO_OPS['upside-down-text'] = FANCY.upside;
  TO_OPS['small-caps-text'] = FANCY.smallcaps;
  TO_OPS['bubble-text'] = FANCY.bubble;

  const COUNT_OPS = {
    'word-counter': s => `词语数：${words(s).length}\n汉字数：${(s.match(/[\u4e00-\u9fa5]/g) || []).length}\n英文单词：${(s.match(/[A-Za-z]+/g) || []).length}\n数字：${(s.match(/\d+/g) || []).length}`,
    'character-counter': s => `字符数（含空格）：${s.length}\n字符数（不含空格）：${s.replace(/\s/g, '').length}\nUTF-8 字节：${new Blob([s]).size}`,
    'reading-time': s => { const n = (s.match(/[\u4e00-\u9fa5]/g) || []).length + (s.match(/[A-Za-z]+/g) || []).length; return `中文阅读约 ${Math.max(1, Math.ceil(n / 400))} 分钟\n朗读约 ${Math.max(1, Math.ceil(n / 240))} 分钟\n字数：${n}`; },
    'text-analyzer': s => { const ls = splitLines(s).filter(x => x.trim()); return `字符：${s.length}\n词语：${words(s).length}\n句子：${(s.match(/[。！？.!?]/g) || []).length}\n段落：${ls.length}\n非空行：${ls.length}\n最长行：${Math.max(0, ...ls.map(x => x.length))}\n阅读时间：约 ${Math.max(1, Math.ceil(words(s).length / 400))} 分钟`; },
    'sentence-counter': s => { const ss = s.split(/[。！？.!?]+/).filter(x => x.trim()); return `句子数：${ss.length}\n平均句长：${ss.length ? (ss.reduce((a, b) => a + b.length, 0) / ss.length).toFixed(1) : 0}`; },
    'paragraph-counter': s => { const ps = s.split(/\n\s*\n/).filter(x => x.trim()); return `段落数：${ps.length}\n平均每段字数：${ps.length ? Math.round(ps.reduce((a, b) => a + b.length, 0) / ps.length) : 0}`; },
    'line-counter': s => { const ls = splitLines(s); return `总行数：${ls.length}\n非空行：${ls.filter(x => x.trim()).length}\n最长行：${Math.max(0, ...ls.map(x => x.length))}`; },
    'duplicate-word-finder': s => { const c = {}; words(s).forEach(w => c[w] = (c[w] || 0) + 1); return Object.entries(c).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}\t${n}`).join('\n') || '没有重复词'; },
    'repeated-phrase-finder': s => { const c = {}; const ws = words(s); for (let i = 0; i < ws.length - 2; i++) { const p = ws.slice(i, i + 3).join(' '); c[p] = (c[p] || 0) + 1; } return Object.entries(c).filter(([, n]) => n > 1).map(([p, n]) => `${p}\t${n}`).join('\n') || '没有重复短语'; }
  };
  Object.assign(TO_OPS, COUNT_OPS);

  // ---------- 编码解码 ----------
  function bytes(s) { return new TextEncoder().encode(s); }
  function toHex(b) { return Array.from(b).map(x => x.toString(16).padStart(2, '0')).join(''); }
  function fromHex(s) { const a = s.replace(/[\s,]/g, ''); if (a.length % 2) throw new Error('十六进制长度必须为偶数'); return Uint8Array.from(a.match(/../g) || [], x => parseInt(x, 16)); }
  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
  const MORSE_R = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
  const ENCODE_OPS = {
    base64: s => btoa(String.fromCharCode(...new Uint8Array(bytes(s).buffer.slice(0, bytes(s).length)))),
    'base64-decode': s => new TextDecoder().decode(Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0))),
    'url-encoder': s => encodeURIComponent(s),
    'url-decoder': s => { try { return decodeURIComponent(s.trim()); } catch { return '解码失败：网址中含有不完整的转义序列'; } },
    'html-entities': s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    'html-decode': s => { const d = document.createElement('textarea'); d.innerHTML = s; return d.value; },
    'hex-encoder': s => toHex(bytes(s)),
    'hex-decoder': s => new TextDecoder().decode(fromHex(s)),
    'binary-converter': s => Array.from(bytes(s)).map(b => b.toString(2).padStart(8, '0')).join(' '),
    'ascii-converter': s => Array.from(bytes(s)).join(' '),
    'octal-converter': s => Array.from(bytes(s)).map(b => b.toString(8).padStart(3, '0')).join(' '),
    'unicode-converter': s => Array.from(s).map(c => '\\u' + c.codePointAt(0).toString(16).padStart(4, '0')).join(''),
    'code-point-converter': s => Array.from(s).map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase()).join(' '),
    'base32-encoder': s => {
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '', out = '';
      Array.from(bytes(s)).forEach(b => bits += b.toString(2).padStart(8, '0'));
      while (bits.length % 5) bits += '0';
      for (let i = 0; i < bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5), 2)];
      return out;
    },
    rot13: s => s.replace(/[A-Za-z]/g, c => String.fromCharCode((c <= 'Z' ? 65 : 97) + (c.charCodeAt(0) - (c <= 'Z' ? 65 : 97) + 13) % 26)),
    'morse-code': s => /[.-]/.test(s) && !/[A-Za-z\u4e00-\u9fa5]/.test(s) ? splitLines(s).map(l => l.split(' ').map(x => MORSE_R[x] || x).join('')).join('\n') : Array.from(s.toUpperCase()).map(c => c === ' ' ? '/' : MORSE[c] || c).join(' '),
    'regex-escape': s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    'json-escape': s => JSON.stringify(s),
    'json-unescape': s => { try { return JSON.parse(s); } catch { const x = s.trim().replace(/^"|"$/g, ''); return JSON.parse('"' + x + '"'); } },
    'unicode-inspector': s => Array.from(s).map(c => `字符 ${c}\t码点 U+${c.codePointAt(0).toString(16).toUpperCase()}\tUTF-8 ${Array.from(bytes(c)).map(x => x.toString(16)).join(' ')}`).join('\n'),
    'ascii-table': () => Array.from({ length: 128 }, (_, i) => `${String(i).padStart(3)}  0x${i.toString(16).toUpperCase().padStart(2, '0')}  0${i.toString(8).padStart(3)}  ${i.toString(2).padStart(8, '0')}  ${i >= 32 ? String.fromCharCode(i) : '(控制字符)'}`).join('\n')
  };
  Object.assign(TO_OPS, ENCODE_OPS);

  function numberBase(s) { return s; }
  const MISC_OPS = {
    'number-base-converter': (s, root) => { const b = parseInt($('#baseFrom', root)?.value || 10); const n = parseInt(s.trim(), b); if (isNaN(n)) return '请输入有效数字'; return `十进制：${n}\n二进制：${n.toString(2)}\n八进制：${n.toString(8)}\n十六进制：${n.toString(16).toUpperCase()}\n三十六进制：${n.toString(36)}`; },
    'rot13-morse': s => s
  };
  Object.assign(TO_OPS, MISC_OPS);

  // ---------- 补充文本工具 ----------
  Object.assign(TO_OPS, {
    'text-cleaner': s => splitLines(s).map(x => x.trim()).filter(x => x).filter((x, i, a) => a.indexOf(x) === i).join('\n'),
    'case-converter': (s, root) => { const m = $('#caseMode', root)?.value || 'camel'; return (casers[m] || (x => x))(s); },
    'fancy-text-generator': (s, root) => { const m = $('#fancyMode', root)?.value || 'bold'; return (FANCY[m] || FANCY.bold)(s); },
    'yaml-json': (s, root) => {
      if ($('#yamlMode', root)?.value === 'to-yaml') {
        try { const o = JSON.parse(s); const go = (v, ind = '') => Array.isArray(v) ? v.map(x => ind + '- ' + (typeof x === 'object' ? '\n' + go(x, ind + '  ') : x)).join('\n') : Object.entries(v).map(([k, x]) => typeof x === 'object' ? `${ind}${k}:\n${go(x, ind + '  ')}` : `${ind}${k}: ${x}`).join('\n'); return go(o); }
        catch (e) { return 'JSON 无效：' + e.message; }
      }
      return splitLines(s).filter(x => x.trim() && !/^\s*#/.test(x)).map(l => {
        const m = l.match(/^(\s*)-\s+(.*)$/); const i = m ? m[1].length : (l.match(/^\s*/) || [''])[0].length;
        return { i, text: m ? m[2] : l.trim(), list: !!m };
      }).reduce((acc, cur) => { const kv = cur.text.split(/:\s*/); if (cur.list) return acc; if (kv.length > 1) acc[kv[0]] = kv.slice(1).join(': ').replace(/^["']|["']$/g, ''); return acc; }, {});
    },
    'html-formatter': s => s.replace(/></g, '>\n<').split('\n').map((l, i) => '  '.repeat(Math.max(0, (l.match(/^<\//) ? 1 : 0))) + l).join('\n'),
    'html-minifier': s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim(),
    'css-formatter': s => s.replace(/\{/g, ' {\n  ').replace(/;/g, ';\n  ').replace(/\}/g, '\n}\n').replace(/\n\s*\n/g, '\n').trim(),
    'css-minifier': s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*([{}:;,])\s*/g, '$1').replace(/\s+/g, ' ').trim(),
    'sql-formatter': s => s.replace(/\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP BY|ORDER BY|LIMIT|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|AND|OR)\b/gi, '\n$1').replace(/\n{2,}/g, '\n').trim(),
    'sql-minifier': s => s.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim(),
    'xml-formatter': s => s.replace(/></g, '>\n<'),
    'xml-validator': s => {
      const tags = [...s.matchAll(/<\/?([A-Za-z][\w:-]*)[^>]*>/g)]; const st = [];
      for (const m of tags) { const closing = m[0].startsWith('</'); if (closing) { if (!st.length || st[st.length - 1] !== m[1]) return `✗ 标签不匹配：${m[1]}（位置 ${m.index}）`; st.pop(); } else if (!m[0].endsWith('/>')) st.push(m[1]); }
      return st.length ? `✗ 未闭合标签：${st.join(', ')}` : '✓ XML 结构良好，标签全部正确闭合';
    },
    'chmod-calculator': s => {
      const m = s.trim().match(/^([0-7])([0-7])([0-7])$/); if (!m) return '请输入三位八进制，例如 755';
      const sym = x => [4, 2, 1].map((b, i) => (x & b ? 'rwx'[i] : '-')).join('');
      return `八进制：${s.trim()}\n符号：${sym(+m[1])}${sym(+m[2])}${sym(+m[3])}\n所有者：${sym(+m[1])}\n同组：${sym(+m[2])}\n其他：${sym(+m[3])}\n命令：chmod ${s.trim()} 文件名`;
    },
    'ip-converter': s => {
      const p = s.trim().split('.').map(Number); if (p.length !== 4 || p.some(x => isNaN(x) || x < 0 || x > 255)) return '请输入合法 IPv4，例如 192.168.1.1';
      const n = ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
      return `整数：${n}\n十六进制：0x${n.toString(16).toUpperCase().padStart(8, '0')}\n二进制：${p.map(x => x.toString(2).padStart(8, '0')).join('.')}\nIPv4 映射 IPv6：::ffff:${p[0].toString(16)}.${p[1].toString(16)}.${p[2].toString(16)}.${p[3].toString(16)}`;
    },
    'subnet-calculator': (s, root) => {
      const cidr = s.trim(); const m = cidr.match(/^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/); if (!m) return '请输入 CIDR，例如 192.168.1.0/24';
      const ip = m[1].split('.').map(Number), bits = +m[2]; if (bits > 32) return '掩码位数必须 ≤ 32';
      const n = ((ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3]) >>> 0;
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
      const net = n & mask, bcast = net | ~mask >>> 0, hosts = bits === 31 ? 2 : bits === 32 ? 1 : Math.pow(2, 32 - bits) - 2;
      const ipstr = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
      return `网络地址：${ipstr(net)}\n广播地址：${ipstr(bcast)}\n子网掩码：${ipstr(mask)}\n可用主机：${hosts}\n范围：${ipstr(bits >= 31 ? net : net + 1)} – ${ipstr(bits >= 31 ? bcast : bcast - 1)}\n掩码位数：/${bits}`;
    },
    'cidr-splitter': (s, root) => {
      const m = s.trim().match(/^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/); const k = Number($('#splitBits', root)?.value || 4);
      if (!m) return '请输入 CIDR，例如 192.168.0.0/24'; const b = +m[2]; if (b + k > 30) return '拆分位数过大';
      const ip = m[1].split('.').map(Number), n = ((ip[0] << 24) | (ip[1] << 16) | (ip[2] << 8) | ip[3]) >>> 0;
      const step = Math.pow(2, 32 - b - k); const out = [];
      for (let i = 0; i < Math.pow(2, k); i++) { const v = n + i * step; out.push(`${(v >>> 24) & 255}.${(v >>> 16) & 255}.${(v >>> 8) & 255}.${v & 255}/${b + k}`); }
      return out.join('\n');
    },
    'ip-range-to-cidr': s => {
      const ps = s.trim().split(/\s*[-~—]\s*/); if (ps.length !== 2) return '请输入范围，例如 192.168.0.1 - 192.168.0.20';
      const toInt = x => { const p = x.split('.').map(Number); return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0; };
      let start = toInt(ps[0]), end = toInt(ps[1]); const out = [];
      const ipstr = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
      while (start <= end) { let bits = 32; while (bits > 0 && (start & (1 << (32 - bits)))) bits--; const size = Math.pow(2, 32 - bits); out.push(`${ipstr(start)}/${bits}`); start += size; }
      return out.join('\n');
    },
    'ipv6-calculator': s => {
      const v = s.trim(); if (!v.includes(':')) return '请输入 IPv6 地址';
      const groups = v.split('::'); let left = groups[0] ? groups[0].split(':') : [], right = groups[1] ? groups[1].split(':') : [];
      const full = groups.length > 1 ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
      if (full.length !== 8) return '地址格式无效';
      const expanded = full.map(x => x.padStart(4, '0')).join(':');
      const compressed = expanded.replace(/\b(0:)+/g, ':').replace(/::+/, '::').replace(/^::/, '::');
      return `展开：${expanded}\n压缩：${compressed}\n段数：${full.length}\n类型：${v.startsWith('fe80') ? '链路本地地址' : v.startsWith('ff') ? '组播地址' : '全局单播地址'}`;
    },
    'encrypt-text': async (s, root) => {
      const pwd = $('#cryptPwd', root)?.value; if (!pwd) return '请先输入密码';
      const km = await crypto.subtle.importKey('raw', bytes(pwd), 'PBKDF2', false, ['deriveKey']);
      const salt = rand(16), iv = rand(12);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(s)));
      const out = new Uint8Array(16 + 12 + enc.length); out.set(salt); out.set(iv, 16); out.set(enc, 28);
      return btoa(String.fromCharCode(...out));
    },
    'decrypt-text': async (s, root) => {
      const pwd = $('#cryptPwd', root)?.value; if (!pwd) return '请先输入密码';
      try {
        const raw = Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0));
        const km = await crypto.subtle.importKey('raw', bytes(pwd), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: raw.slice(0, 16), iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(16, 28) }, key, raw.slice(28));
        return new TextDecoder().decode(d);
      } catch (e) { return '解密失败：密码错误或密文不完整'; }
    },
    'svg-optimizer': s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').replace(/\s+(fill|stroke)="none"/g, ' $1="none"').trim(),
    'yaml-formatter': s => splitLines(s).map(x => x.replace(/\t/g, '  ').trimEnd()).filter((x, i, a) => !(i && !x && !a[i - 1])).join('\n'),
    'hashtag-formatter': s => unique(words(s).map(w => '#' + w.replace(/[^\w\u4e00-\u9fa5]/g, '').replace(/^./, c => c.toUpperCase()))).join(' '),
    'thread-splitter': s => {
      // 按国内平台常见正文上限（约 1000 字）分段；超长单行也会按字数切开
      const max = 1000, parts = [];
      const push = t => { t = t.replace(/\n+$/, ''); if (t) parts.push(t); };
      let cur = '';
      splitLines(s).forEach(line => {
        if (line.length > max) {
          push(cur); cur = '';
          for (let i = 0; i < line.length; i += max) push(line.slice(i, i + max));
          return;
        }
        if ((cur ? cur.length + 1 + line.length : line.length) > max) { push(cur); cur = line; }
        else cur += (cur ? '\n' : '') + line;
      });
      push(cur);
      return parts.map((p, i) => `${i + 1}/${parts.length}\n${p}`).join('\n\n───\n\n');
    },
    'svg-inspector': s => {
      const tags = [...s.matchAll(/<([a-zA-Z][\w:-]*)/g)].map(m => m[1]);
      const vb = (s.match(/viewBox="([^"]+)"/) || [])[1] || '未设置';
      const w = (s.match(/\bwidth="([^"]+)"/) || [])[1] || '未设置', h = (s.match(/\bheight="([^"]+)"/) || [])[1] || '未设置';
      const risky = /<script|on\w+\s*=|javascript:/i.test(s);
      return `viewBox：${vb}\n宽度：${w}\n高度：${h}\n元素数：${tags.length}\n元素类型：${unique(tags).join(', ')}\n安全提示：${risky ? '⚠ 检测到脚本或事件属性，请勿在页面中直接使用' : '✓ 未发现脚本或事件属性'}`;
    }
  });

  // ---------- 工具族判定 ----------
  const TEXT_SET = new Set([...Object.keys(TO_OPS), 'svg-tools']);
  const FIND_REPLACE = new Set(['find-replace']);
  const DIFF_SET = new Set(['text-diff', 'diff-checker', 'json-diff', 'markdown-diff']);

  async function sha(buf, alg) {
    const d = await crypto.subtle.digest(alg, buf);
    return toHex(new Uint8Array(d));
  }

  window.Engines = {
    mount(tool, root) {
      if (window.StudioEngines && window.StudioEngines.handles(tool.slug)) return window.StudioEngines.mount(tool, root);
      const s = tool.slug;
      if (s === 'image-pixelate' || s === 'image-redact') return renderRegionRedact(s, root);
      if (s === 'social-character-counter') return renderSocialCharCounter(root);
      if (TEXT_SET.has(s)) return renderTextOp(s, root, tool);
      if (DIFF_SET.has(s)) return renderDiff(s, root);
      if (JSON_SET.has(s)) return renderJson(s, root);
      if (CSV_SET.has(s)) return renderCsv(s, root);
      if (REGEX_SET.has(s)) return renderRegex(s, root);
      if (HASH_SET.has(s)) return renderHash(s, root);
      if (ID_SET.has(s)) return renderId(s, root);
      if (CALC_SET.has(s)) return renderCalc(s, root);
      if (COLOR_SET.has(s)) return renderColor(s, root);
      if (IMAGE_SET.has(s)) return renderImage(s, root);
      if (GEN_SET.has(s)) return renderGenerator(s, root);
      if (FILE_SET.has(s)) return renderFile(s, root);
      if (PDF_SET.has(s)) return renderPdf(s, root);
      if (MEDIA_SET.has(s)) return renderMedia(s, root);
      if (REF_SET.has(s)) return renderReference(s, root);
      if (HTTP_SET.has(s)) return renderHttp(s, root);
      if (DOC_SET.has(s)) return renderDoc(s, root);
      if (MARKDOWN_SET.has(s)) return renderMarkdown(s, root);
      if (['docx-to-pdf', 'pptx-to-pdf', 'html-to-pdf'].includes(s)) return renderPrint(s, root);
      if (['html-playground', 'css-playground', 'javascript-playground'].includes(s)) return renderPlayground(s, root);
      if (s === 'font-inspector') return renderFontInspector(root);
      return renderFallback(tool, root);
    }
  };

  function renderTextOp(s, root, tool) {
    const cfg = {
      fn: v => TO_OPS[s](v, root),
      status: (a, b) => a.length ? `${a.length} 字符 → ${b.length} 字符` : '',
      filename: s + '.txt',
      note: s === 'find-replace' ? '提示：可在输入框里填写查找内容和替换内容。' : ''
    };
    if (FIND_REPLACE.has(s)) {
      const oldFn = cfg.fn;
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px">
        <input type="text" id="findQ" placeholder="查找内容" style="flex:2">
        <input type="text" id="findR" placeholder="替换为" style="flex:2">
        <label style="display:flex;gap:5px;align-items:center;font-size:12px"><input type="checkbox" id="regexMode" style="width:auto">正则</label>
      </div>`;
      const holder = document.createElement('div'); root.appendChild(holder);
      cfg.fn = v => oldFn(v);
      textWorkbench(holder, cfg);
      return;
    }
    if (s === 'number-base-converter') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><label>源进制 <select id="baseFrom" style="width:auto"><option>10</option><option>2</option><option>8</option><option>16</option><option>36</option></select></label><span style="font-size:12px;color:var(--muted)">输入数字后自动换算</span></div>`;
      const holder = document.createElement('div'); root.appendChild(holder);
      textWorkbench(holder, cfg); return;
    }
    if (s === 'case-converter') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><select id="caseMode" style="width:auto">${[['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['dot', 'dot.case'], ['path', 'path/case'], ['title', '标题式'], ['sentence', '句式']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>`;
      const holder = document.createElement('div'); root.appendChild(holder); textWorkbench(holder, cfg); return;
    }
    if (s === 'fancy-text-generator') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><select id="fancyMode" style="width:auto">${[['bold', '粗体'], ['italic', '斜体'], ['cursive', '花体'], ['strikethrough', '删除线'], ['upside', '倒立'], ['smallcaps', '小型大写'], ['bubble', '圆圈']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>`;
      const holder = document.createElement('div'); root.appendChild(holder); textWorkbench(holder, cfg); return;
    }
    if (s === 'yaml-json') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><select id="yamlMode" style="width:auto"><option value="to-json">YAML → JSON</option><option value="to-yaml">JSON → YAML</option></select></div>`;
      const holder = document.createElement('div'); root.appendChild(holder); cfg.outputLabel = '转换结果'; cfg.filename = 'result.json'; textWorkbench(holder, cfg); return;
    }
    if (s === 'encrypt-text' || s === 'decrypt-text') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><input type="password" id="cryptPwd" placeholder="输入密码（仅在本机使用）" style="flex:1"></div>`;
      const holder = document.createElement('div'); root.appendChild(holder); cfg.filename = s + '.txt'; textWorkbench(holder, cfg); return;
    }
    if (s === 'cidr-splitter') {
      root.innerHTML = `<div class="field-row" style="margin-bottom:14px"><label>拆成几个子网 <input type="number" id="splitBits" value="4" min="1" max="16" style="width:80px"></label></div>`;
      const holder = document.createElement('div'); root.appendChild(holder); textWorkbench(holder, cfg); return;
    }
    if (s === 'svg-tools') {
      cfg.fn = v => `SVG 源码长度：${v.length} 字符\n元素数：${(v.match(/<[a-zA-Z]/g) || []).length}\nviewBox：${(v.match(/viewBox="([^"]+)"/) || [])[1] || '未设置'}\n\n提示：SVG 预览请在“SVG 检查器”中查看安全报告。`;
      cfg.outputLabel = '检查结果';
    }
    if (s === 'lorem-ipsum') { cfg.placeholder = '输入段落数量，例如 5'; cfg.inputLabel = '段落数量'; }
    textWorkbench(root, cfg);
  }

  function renderDiff(s, root) {
    root.innerHTML = `
      <div class="grid-2">
        <div class="field"><label>原始内容</label><textarea id="diffA" class="small" placeholder="粘贴原始文本"></textarea></div>
        <div class="field"><label>对比内容</label><textarea id="diffB" class="small" placeholder="粘贴修改后的文本"></textarea></div>
      </div>
      <div class="toolbar"><button class="btn btn-primary" id="diffRun">开始对比</button><button class="btn" id="diffCopy">复制结果</button></div>
      <div class="result"><pre id="diffOut"></pre></div>`;
    const run = () => {
      const a = splitLines($('#diffA', root).value), b = splitLines($('#diffB', root).value);
      let i = 0, j = 0, out = [];
      while (i < a.length || j < b.length) {
        if (a[i] === b[j]) { out.push('  ' + a[i]); i++; j++; }
        else if (j >= b.length || (i < a.length && a[i + 1] === b[j])) { out.push('- ' + a[i]); i++; }
        else { out.push('+ ' + b[j]); j++; }
      }
      const added = out.filter(x => x.startsWith('+')).length, removed = out.filter(x => x.startsWith('-')).length;
      $('#diffOut', root).textContent = `新增 ${added} 行 · 删除 ${removed} 行\n\n` + out.join('\n');
    };
    $('#diffRun', root).onclick = run;
    $('#diffCopy', root).onclick = () => copy($('#diffOut', root).textContent);
    ['diffA', 'diffB'].forEach(id => $('#' + id, root).addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 250); }));
  }

  // 国内新媒体平台常见字数上限（以发布页面当前规则为准）
  const SOCIAL_LIMITS = [
    ['小红书', '标题', 20], ['小红书', '正文', 1000],
    ['微博', '正文', 2000],
    ['抖音', '作品描述', 1000],
    ['哔哩哔哩', '视频标题', 80], ['哔哩哔哩', '视频简介', 2000],
    ['微信视频号', '描述', 1000],
    ['微信公众号', '标题', 64], ['微信公众号', '摘要', 120],
    ['知乎', '问题标题', 100],
    ['快手', '作品描述', 1000]
  ];
  function renderSocialCharCounter(root) {
    root.innerHTML = `
      <div class="field"><label>粘贴文案，实时对照国内平台字数上限</label><textarea id="sccIn" placeholder="在这里输入或粘贴标题、正文或文案…"></textarea></div>
      <div class="stat-row" id="sccStats"></div>
      <div class="legal-table" style="margin-top:16px"><table><thead><tr><th>平台</th><th>位置</th><th>当前 / 上限</th><th>状态</th></tr></thead><tbody id="sccRows"></tbody></table></div>
      <div class="notice" style="margin-top:14px">按字符计数（中文、字母、标点各计 1 字，换行也计入）。表格用当前输入的整段文字与各位置上限对比；只检查标题时，请单独粘贴标题。各平台规则可能调整，请以发布页面当前提示为准。</div>`;
    const run = () => {
      const v = $('#sccIn', root).value;
      const n = [...v].length, noSpace = [...v.replace(/\s/g, '')].length;
      const cn = (v.match(/[\u4e00-\u9fa5]/g) || []).length, bytes = new Blob([v]).size;
      $('#sccStats', root).innerHTML = [
        ['字符', n], ['不含空白', noSpace], ['中文字', cn], ['UTF-8 字节', bytes]
      ].map(([k, x]) => `<div class="stat"><b>${x}</b><small>${k}</small></div>`).join('');
      $('#sccRows', root).innerHTML = SOCIAL_LIMITS.map(([p, f, lim]) => {
        const over = n - lim;
        return `<tr><td>${esc(p)}</td><td>${esc(f)}</td><td>${n} / ${lim}</td><td>${over > 0 ? `<span class="scc-over">⚠ 超出 ${over} 字</span>` : '<span class="scc-ok">✓ 可容纳</span>'}</td></tr>`;
      }).join('');
    };
    $('#sccIn', root).addEventListener('input', run);
    run();
  }

  function renderFallback(tool, root) {
    root.innerHTML = `
      <div class="notice">此工具已收录在目录中，交互式界面正在补齐。你可以先用下面的通用处理区完成基础操作，或看看右侧的相关工具。</div>
      <div class="grid-2">
        <div class="field"><label>输入</label><textarea id="fbIn" placeholder="输入文本或粘贴数据"></textarea></div>
        <div class="field"><label>输出</label><textarea id="fbOut" readonly></textarea></div>
      </div>
      <div class="toolbar"><button class="btn btn-primary" id="fbRun">查看字符统计</button><button class="btn" id="fbCopy">复制结果</button></div>
      <div class="stat-row" id="fbStats"></div>`;
    $('#fbRun', root).onclick = () => {
      const v = $('#fbIn', root).value;
      $('#fbOut', root).value = v;
      $('#fbStats', root).innerHTML = [
        ['字符', v.length], ['行数', splitLines(v).length], ['字节', new Blob([v]).size], ['词语', words(v).length]
      ].map(([k, x]) => `<div class="stat"><b>${x}</b><small>${k}</small></div>`).join('');
    };
    $('#fbCopy', root).onclick = () => copy($('#fbOut', root).value);
  }

  // ---------- JSON ----------
  const JSON_SET = new Set(['json-studio', 'json-formatter', 'json-validator', 'json-viewer', 'json-schema', 'json-minifier', 'json-sort-keys', 'json-flatten', 'json-unflatten', 'json-to-typescript', 'json-to-csv', 'json-to-sql', 'json-path']);
  function parseJson(s) { try { return { v: JSON.parse(s), err: null }; } catch (e) { return { v: null, err: e.message }; } }
  function flatten(obj, prefix = '', out = {}) {
    Object.entries(obj || {}).forEach(([k, v]) => {
      const key = prefix ? prefix + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out); else out[key] = v;
    });
    return out;
  }
  function unflatten(obj) {
    const out = {};
    Object.entries(obj).forEach(([k, v]) => {
      const parts = k.split('.'); let cur = out;
      parts.forEach((p, i) => { if (i === parts.length - 1) cur[p] = v; else cur = cur[p] = (cur[p] || {}); });
    });
    return out;
  }
  function schemaOf(v) {
    if (Array.isArray(v)) return { type: 'array', items: v.length ? schemaOf(v[0]) : {} };
    if (v && typeof v === 'object') return { type: 'object', properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, schemaOf(x)])) };
    return { type: v === null ? 'null' : typeof v };
  }
  function tsOf(v, name = 'Root') {
    const lines = [];
    const go = (o, n) => {
      const fields = Array.isArray(o) ? (o[0] || {}) : o;
      lines.push(`export interface ${n} {`);
      Object.entries(fields || {}).forEach(([k, val]) => {
        const t = Array.isArray(val) ? `${Array.isArray(val[0]) ? 'any[]' : (val[0] && typeof val[0] === 'object' ? cap(k) + '[]' : typeof val[0] + '[]')}` : (val && typeof val === 'object' ? cap(k) : typeof val);
        lines.push(`  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${t};`);
        if (val && typeof val === 'object' && !Array.isArray(val)) go(val, cap(k));
      });
      lines.push('}');
    };
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1).replace(/[^\w]/g, '');
    go(v, name); return lines.join('\n');
  }
  function renderJson(s, root) {
    const ops = [
      ['format', '格式化'], ['minify', '压缩'], ['validate', '校验'], ['tree', '树形查看'],
      ['sort', '键排序'], ['flatten', '展平'], ['unflatten', '还原'], ['schema', '生成 Schema'],
      ['ts', '转 TypeScript'], ['csv', '转 CSV'], ['sql', '转 SQL'], ['path', 'JSONPath 查询']
    ];
    root.innerHTML = `
      <div class="field-row" style="margin-bottom:14px">
        <select id="jsonOp" style="width:auto;min-width:170px">${ops.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
        <input type="text" id="pathQuery" placeholder="JSONPath，例如 $.store.book[0].title" style="display:none;flex:1">
        <span class="count" id="jsonStatus" style="font-size:12px;color:var(--muted)"></span>
      </div>
      <div class="grid-2">
        <div class="field"><label>JSON 输入</label><textarea id="jsonIn" placeholder='粘贴 JSON，例如 {"name":"方寸工坊"}'></textarea></div>
        <div class="field"><label>结果</label><textarea id="jsonOut" readonly></textarea><div id="jsonTree"></div></div>
      </div>
      <div class="toolbar"><button class="btn btn-primary" id="jsonRun">处理</button><button class="btn" id="jsonCopy">复制结果</button><button class="btn" id="jsonDownload">下载结果</button><button class="btn btn-ghost" id="jsonSample">填入示例</button></div>`;
    const inp = $('#jsonIn', root), out = $('#jsonOut', root), op = $('#jsonOp', root);
    op.onchange = () => { $('#pathQuery', root).style.display = op.value === 'path' ? 'block' : 'none'; };
    const run = () => {
      if (!inp.value.trim()) { out.value = ''; $('#jsonStatus', root).textContent = ''; return; }
      const { v, err } = parseJson(inp.value);
      if (err) { out.value = 'JSON 解析失败：' + err; $('#jsonStatus', root).textContent = '语法错误'; return; }
      let r = '';
      switch (op.value) {
        case 'format': r = JSON.stringify(v, null, 2); break;
        case 'minify': r = JSON.stringify(v); break;
        case 'validate': r = '✓ JSON 语法有效\n类型：' + (Array.isArray(v) ? '数组' : typeof v) + '\n顶层键数：' + (v && typeof v === 'object' ? Object.keys(v).length : 0); break;
        case 'tree': r = JSON.stringify(v, null, 2); break;
        case 'sort': r = JSON.stringify(sortKeys(v), null, 2); break;
        case 'flatten': r = JSON.stringify(flatten(v), null, 2); break;
        case 'unflatten': r = JSON.stringify(unflatten(v), null, 2); break;
        case 'schema': r = JSON.stringify(schemaOf(v), null, 2); break;
        case 'ts': r = tsOf(v); break;
        case 'csv': r = toCsv(Array.isArray(v) ? v : [v]); break;
        case 'sql': r = (Array.isArray(v) ? v : [v]).map(o => `INSERT INTO table_name (${Object.keys(o).join(', ')}) VALUES (${Object.values(o).map(x => `'${String(x).replace(/'/g, "''")}'`).join(', ')});`).join('\n'); break;
        case 'path': r = jsonPath(v, $('#pathQuery', root).value || '$'); break;
      }
      out.value = r;
      $('#jsonStatus', root).textContent = `${inp.value.length} 字符 → ${r.length} 字符`;
    };
    function sortKeys(v) {
      if (Array.isArray(v)) return v.map(sortKeys);
      if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort((a, b) => a.localeCompare(b)).map(k => [k, sortKeys(v[k])]));
      return v;
    }
    function jsonPath(v, q) {
      if (!q || q === '$') return JSON.stringify(v, null, 2);
      const parts = q.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
      let cur = v;
      for (const p of parts) { if (cur == null) return '未找到匹配'; cur = cur[p]; }
      return JSON.stringify(cur, null, 2);
    }
    $('#jsonRun', root).onclick = run;
    inp.addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 250); });
    $('#pathQuery', root).addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 250); });
    $('#jsonCopy', root).onclick = () => copy(out.value);
    $('#jsonDownload', root).onclick = () => downloadText(out.value, 'result.' + (['ts', 'csv', 'sql'].includes(op.value) ? op.value : 'json'));
    $('#jsonSample', root).onclick = () => { inp.value = '{"name":"方寸工坊","tools":88,"categories":["图片","PDF","文字"],"nested":{"local":true}}'; run(); };
    setTimeout(run, 60);
  }

  // ---------- CSV ----------
  const CSV_SET = new Set(['csv-studio', 'csv-analyzer', 'csv-cleaner', 'csv-chart', 'csv-duplicates', 'csv-missing', 'csv-split-column', 'csv-merge-columns', 'csv-sort-filter', 'csv-to-json', 'csv-to-json-out', 'csv-to-sql', 'tsv-to-csv', 'csv-to-tsv', 'csv-delimiter-converter', 'csv-validator', 'csv-formatter']);
  function parseCsv(s, delim = ',') {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x !== ''));
  }
  function toCsv(rows, delim = ',') {
    return (rows || []).map(r => (Array.isArray(r) ? r : Object.values(r)).map(x => {
      const v = x == null ? '' : String(x);
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(delim)).join('\n');
  }
  function renderCsv(s, root) {
    const ops = [
      ['preview', '表格预览'], ['to-json', 'CSV 转 JSON'], ['to-sql', 'CSV 转 SQL'], ['analyze', '数据分析'], ['clean', '清洗规范化'],
      ['dedupe', '去重行'], ['missing', '缺失值统计'], ['split', '拆分列'], ['merge', '合并列'],
      ['sort', '排序'], ['delimiter', '切换分隔符'], ['validate', '格式校验']
    ];
    root.innerHTML = `
      <div class="field-row" style="margin-bottom:14px">
        <select id="csvOp" style="width:auto;min-width:170px">${ops.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
        <input type="text" id="csvArg" placeholder="参数（列名 / 分隔符）" style="display:none;flex:1">
      </div>
      <div class="field"><label>CSV 数据</label><textarea id="csvIn" style="min-height:170px" placeholder="name,age,city\n张三,28,北京"></textarea></div>
      <div class="toolbar"><button class="btn btn-primary" id="csvRun">处理</button><button class="btn" id="csvCopy">复制结果</button><button class="btn" id="csvDownload">下载结果</button><button class="btn btn-ghost" id="csvSample">填入示例</button></div>
      <div class="result" id="csvOut"></div>`;
    const inp = $('#csvIn', root), out = $('#csvOut', root), op = $('#csvOp', root), arg = $('#csvArg', root);
    if (s === 'csv-to-sql') op.value = 'to-sql';
    const needArg = new Set(['split', 'merge', 'sort', 'delimiter']);
    op.onchange = () => { arg.style.display = needArg.has(op.value) ? 'block' : 'none'; arg.placeholder = op.value === 'delimiter' ? '目标分隔符，例如 ;' : '列名，多列用逗号分隔'; };
    const run = () => {
      const rows = parseCsv(inp.value);
      if (!rows.length) { out.innerHTML = '<div class="notice">请输入 CSV 数据</div>'; return; }
      const head = rows[0], body = rows.slice(1);
      let html = '';
      switch (op.value) {
        case 'preview': html = tableHtml(rows); break;
        case 'to-json': html = `<pre>${esc(JSON.stringify(body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || '']))), null, 2))}</pre>`; break;
        case 'to-sql': html = `<pre>${esc(body.map(r => `INSERT INTO table_name (${head.join(', ')}) VALUES (${r.map(x => `'${String(x).replace(/'/g, "''")}'`).join(', ')});`).join('\n'))}</pre>`; break;
        case 'analyze': {
          const stats = head.map((h, i) => {
            const vals = body.map(r => r[i] || '').filter(Boolean);
            const nums = vals.map(Number).filter(n => !isNaN(n));
            return `<tr><td>${esc(h)}</td><td>${vals.length}</td><td>${unique(vals).length}</td><td>${nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : '—'}</td></tr>`;
          }).join('');
          html = `<div class="table-wrap"><table><thead><tr><th>列名</th><th>非空</th><th>唯一值</th><th>均值</th></tr></thead><tbody>${stats}</tbody></table></div>`;
          break;
        }
        case 'clean': html = `<pre>${esc(toCsv(rows.map(r => r.map(x => x.trim()))))}</pre>`; break;
        case 'dedupe': {
          const seen = new Set(), keep = [head];
          body.forEach(r => { const k = r.join('\u0001'); if (!seen.has(k)) { seen.add(k); keep.push(r); } });
          html = `<div class="notice">移除 ${body.length - (keep.length - 1)} 行重复数据</div><pre>${esc(toCsv(keep))}</pre>`; break;
        }
        case 'missing': html = `<pre>${esc(head.map((h, i) => `${h}: ${body.filter(r => !(r[i] || '').trim()).length} / ${body.length} 为空`).join('\n'))}</pre>`; break;
        case 'split': {
          const names = (arg.value || '新列1,新列2').split(',').map(x => x.trim()); const idx = Math.max(0, head.indexOf(names[0]) >= 0 ? head.indexOf(names[0]) : head.length - 1);
          const newHead = [...head.slice(0, idx), ...names, ...head.slice(idx + 1)];
          html = `<pre>${esc(toCsv([newHead, ...body.map(r => { const p = (r[idx] || '').split(arg.value.includes('|') ? '|' : ','); return [...r.slice(0, idx), ...names.map((_, i) => (p[i] || '').trim()), ...r.slice(idx + 1)]; })]))}</pre>`; break;
        }
        case 'merge': {
          const names = (arg.value || head.slice(0, 2).join(',')).split(',').map(x => x.trim()); const idxs = names.map(n => head.indexOf(n)).filter(i => i >= 0);
          if (!idxs.length) { html = '<div class="notice error">找不到指定列</div>'; break; }
          const nh = head.filter((_, i) => !idxs.includes(i)); nh.splice(idxs[0], 0, names.join('_'));
          html = `<pre>${esc(toCsv([nh, ...body.map(r => { const v = idxs.map(i => r[i] || '').join(' '); return r.filter((_, i) => !idxs.includes(i)).map((x, i) => i === idxs[0] ? v : x); })]))}</pre>`; break;
        }
        case 'sort': {
          const col = head.indexOf(arg.value.trim()); if (col < 0) { html = '<div class="notice error">找不到该列</div>'; break; }
          const sorted = [...body].sort((a, b) => (a[col] || '').localeCompare(b[col] || '', 'zh-CN', { numeric: true }));
          html = `<pre>${esc(toCsv([head, ...sorted]))}</pre>`; break;
        }
        case 'delimiter': { const d = arg.value.trim() || ';'; html = `<pre>${esc(toCsv(rows, d))}</pre>`; break; }
        case 'validate': {
          const bad = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.length !== head.length);
          html = `<div class="notice ${bad.length ? 'error' : ''}">${bad.length ? `发现 ${bad.length} 行列数不一致（表头 ${head.length} 列）` : '✓ 格式正常，所有行列数一致'}</div>${tableHtml(rows.slice(0, 12))}`; break;
        }
      }
      out.innerHTML = html;
    };
    function tableHtml(rows) {
      const max = Math.max(...rows.map(r => r.length));
      return `<div class="table-wrap"><table><thead><tr>${rows[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1, 60).map(r => `<tr>${Array.from({ length: max }, (_, i) => `<td>${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="notice">显示前 60 行，共 ${rows.length - 1} 行</div>`;
    }
    $('#csvRun', root).onclick = run;
    inp.addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 300); });
    $('#csvCopy', root).onclick = () => copy(out.innerText);
    $('#csvDownload', root).onclick = () => downloadText(out.innerText, 'result.csv');
    $('#csvSample', root).onclick = () => { inp.value = '姓名,城市,年龄,备注\n张三,北京,28,老用户\n李四,上海,34,\n王五,广州,22,新用户\n张三,北京,28,老用户'; run(); };
    setTimeout(run, 60);
  }

  // ---------- 正则 / 哈希 / ID ----------
  const REGEX_SET = new Set(['regex-tester', 'regex-library', 'regex-splitter', 'regex-match-extractor', 'regex-escape']);
  function renderRegex(s, root) {
    const patterns = {
      '邮箱': '[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}', '手机号': '1[3-9]\\d{9}', 'URL': 'https?://[^\\s]+',
      '日期': '\\d{4}-\\d{2}-\\d{2}', 'IP 地址': '\\d{1,3}(\\.\\d{1,3}){3}', '中文字符': '[\\u4e00-\\u9fa5]+'
    };
    root.innerHTML = `
      ${s === 'regex-library' ? `<div class="notice">常用表达式：<div class="toolbar">${Object.entries(patterns).map(([k, v]) => `<button class="btn btn-sm" data-pat="${esc(v)}">${k}</button>`).join('')}</div></div>` : ''}
      <div class="field-row" style="margin-bottom:12px">
        <input type="text" id="rePat" placeholder="正则表达式" style="flex:3" value="[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}">
        <input type="text" id="reFlags" placeholder="标志" style="flex:1" value="g" maxlength="8">
      </div>
      <div class="field"><label>测试文本</label><textarea id="reText">联系我：hello@example.com 或 zhang@fangcun.cn</textarea></div>
      <div class="toolbar"><button class="btn btn-primary" id="reRun">匹配</button><button class="btn" id="reEscape">转义为字面量</button></div>
      <div class="result"><div id="reOut"></div></div>`;
    const run = () => {
      const pat = $('#rePat', root).value, flags = $('#reFlags', root).value, txt = $('#reText', root).value;
      try {
        const re = new RegExp(pat, flags.includes('g') ? flags : flags + 'g');
        const ms = [...txt.matchAll(re)];
        $('#reOut', root).innerHTML = ms.length ? `<div class="notice">找到 ${ms.length} 处匹配</div><div class="table-wrap"><table><thead><tr><th>#</th><th>匹配</th><th>位置</th><th>捕获组</th></tr></thead><tbody>${ms.map((m, i) => `<tr><td>${i + 1}</td><td>${esc(m[0])}</td><td>${m.index}</td><td>${m.slice(1).map(x => esc(x || '')).join(' | ') || '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="notice">没有找到匹配</div>';
      } catch (e) { $('#reOut', root).innerHTML = `<div class="notice error">表达式错误：${esc(e.message)}</div>`; }
    };
    $('#reRun', root).onclick = run;
    $('#reEscape', root).onclick = () => { $('#rePat', root).value = ENCODE_OPS['regex-escape']($('#rePat', root).value); run(); };
    $$('[data-pat]', root).forEach(b => b.onclick = () => { $('#rePat', root).value = b.dataset.pat; run(); });
    ['rePat', 'reText'].forEach(id => $('#' + id, root).addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 200); }));
    setTimeout(run, 60);
  }

  const HASH_SET = new Set(['hash-generator', 'file-hash', 'jwt-decoder', 'jwt-generator']);
  function renderHash(s, root) {
    if (s === 'file-hash') {
      root.innerHTML = '<div id="hashZone"></div><div class="result"><pre id="fileHashOut">选择文件后显示校验值</pre></div>';
      dropzone($('#hashZone', root), { label: '选择文件', onFile: async (f, info) => {
        info.innerHTML = `<div class="notice">${esc(f.name)} · ${fmtSize(f.size)}</div>`;
        const b = await readBuf(f);
        const out = await Promise.all([['SHA-256', 'SHA-256'], ['SHA-384', 'SHA-384'], ['SHA-512', 'SHA-512'], ['SHA-1', 'SHA-1']].map(async ([n, a]) => `${n}: ${await sha(b, a)}`));
        $('#fileHashOut', root).textContent = out.join('\n');
      }});
      return;
    }
    if (s === 'jwt-decoder' || s === 'jwt-generator') {
      root.innerHTML = `
        <div class="field"><label>JWT Token</label><textarea id="jwtIn" class="small" placeholder="eyJhbGciOi..."></textarea></div>
        <div class="toolbar"><button class="btn btn-primary" id="jwtRun">解析</button><button class="btn" id="jwtSample">填入示例</button></div>
        <div class="result"><pre id="jwtOut"></pre></div>`;
      $('#jwtRun', root).onclick = () => {
        const t = $('#jwtIn', root).value.trim().split('.');
        if (t.length !== 3) { $('#jwtOut', root).textContent = '不是有效的 JWT（应包含三段）'; return; }
        try {
          const dec = x => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/')));
          $('#jwtOut', root).textContent = 'HEADER\n' + JSON.stringify(dec(t[0]), null, 2) + '\n\nPAYLOAD\n' + JSON.stringify(dec(t[1]), null, 2) + '\n\nSIGNATURE\n' + t[2];
        } catch (e) { $('#jwtOut', root).textContent = '解析失败：' + e.message; }
      };
      $('#jwtSample', root).onclick = () => {
        const h = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=+$/, '');
        const p = btoa(JSON.stringify({ sub: '123456', name: '方寸工坊', iat: Math.floor(Date.now() / 1000) })).replace(/=+$/, '');
        $('#jwtIn', root).value = h + '.' + p + '.signature'; $('#jwtRun', root).click();
      };
      return;
    }
    root.innerHTML = `
      <div class="field"><label>输入文本</label><textarea id="hashIn" class="small" placeholder="要计算哈希的文本"></textarea></div>
      <div class="field"><label>HMAC 密钥（可选）</label><input type="password" id="hashKey" placeholder="留空则计算普通哈希"></div>
      <div class="result"><pre id="hashOut"></pre></div>`;
    const run = async () => {
      const v = $('#hashIn', root).value, key = $('#hashKey', root).value;
      const algs = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
      const lines = [];
      for (const a of algs) {
        let d = await crypto.subtle.digest(a, bytes(v));
        if (key) { const k = await crypto.subtle.importKey('raw', bytes(key), { name: 'HMAC', hash: a }, false, ['sign']); d = await crypto.subtle.sign('HMAC', k, bytes(v)); }
        lines.push(a.padEnd(8) + ': ' + toHex(new Uint8Array(d)));
      }
      $('#hashOut', root).textContent = lines.join('\n');
    };
    ['hashIn', 'hashKey'].forEach(id => $('#' + id, root).addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 250); }));
    setTimeout(run, 60);
  }

  const ID_SET = new Set(['uuid-generator', 'nanoid-generator', 'random-string', 'secret-generator', 'timestamp-converter', 'unix-timestamp', 'totp-generator', 'key-pair-generator', 'ssh-key-generator', 'rsa-key-generator']);
  function rand(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function renderId(s, root) {
    if (['timestamp-converter', 'unix-timestamp'].includes(s)) {
      root.innerHTML = `
        <div class="grid-2">
          <div class="field"><label>Unix 时间戳（秒）</label><input type="text" id="tsSec" placeholder="1700000000"></div>
          <div class="field"><label>日期时间</label><input type="text" id="tsDate" placeholder="2026-12-05 20:00:00"></div>
        </div>
        <div class="toolbar"><button class="btn btn-primary" id="tsNow">填入当前时间</button><button class="btn" id="tsToDate">时间戳 → 时间</button><button class="btn" id="tsToStamp">时间 → 时间戳</button></div>
        <div class="result"><pre id="tsOut"></pre></div>`;
      const out = $('#tsOut', root);
      $('#tsNow', root).onclick = () => { const n = Math.floor(Date.now() / 1000); $('#tsSec', root).value = n; $('#tsDate', root).value = new Date().toLocaleString('zh-CN', { hour12: false }); out.textContent = `秒：${n}\n毫秒：${Date.now()}\nISO：${new Date().toISOString()}`; };
      $('#tsToDate', root).onclick = () => { const n = Number($('#tsSec', root).value); if (!n) return; const d = new Date(n < 1e12 ? n * 1000 : n); out.textContent = `本地时间：${d.toLocaleString('zh-CN', { hour12: false })}\nUTC：${d.toUTCString()}\nISO：${d.toISOString()}`; };
      $('#tsToStamp', root).onclick = () => { const d = new Date($('#tsDate', root).value.replace(/-/g, '/')); out.textContent = d.getTime() ? `秒：${Math.floor(d.getTime() / 1000)}\n毫秒：${d.getTime()}` : '时间格式无法识别'; };
      $('#tsNow', root).click();
      return;
    }
    if (s === 'totp-generator') {
      root.innerHTML = `<div class="field"><label>密钥（Base32）或 otpauth:// 链接</label><input type="text" id="totpKey" placeholder="JBSWY3DPEHPK3PXP"></div><div class="toolbar"><button class="btn btn-primary" id="totpRun">生成验证码</button></div><div class="result"><pre id="totpOut"></pre></div>`;
      $('#totpRun', root).onclick = async () => {
        let k = $('#totpKey', root).value.trim();
        if (k.startsWith('otpauth://')) k = new URL(k).searchParams.get('secret') || '';
        const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
        Array.from(k.toUpperCase().replace(/=+$/, '')).forEach(c => { const i = A.indexOf(c); if (i >= 0) bits += i.toString(2).padStart(5, '0'); });
        const buf = Uint8Array.from(bits.match(/.{8}/g) || [], x => parseInt(x, 2));
        const key = await crypto.subtle.importKey('raw', buf, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
        const counter = Math.floor(Date.now() / 30000);
        const cb = new Uint8Array(8); let c = counter;
        for (let i = 7; i >= 0; i--) { cb[i] = c & 255; c = Math.floor(c / 256); }
        const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, cb));
        const off = sig[19] & 15;
        const code = ((sig[off] & 127) << 24 | sig[off + 1] << 16 | sig[off + 2] << 8 | sig[off + 3]) % 1000000;
        $('#totpOut', root).textContent = String(code).padStart(6, '0') + `\n剩余 ${30 - Math.floor(Date.now() / 1000) % 30} 秒`;
      };
      return;
    }
    if (['key-pair-generator', 'ssh-key-generator', 'rsa-key-generator'].includes(s)) {
      root.innerHTML = `<div class="notice">浏览器内置 Web Crypto 可生成 RSA 密钥对。Ed25519 / ECDSA 需浏览器支持，当前按可用算法生成。</div>
        <div class="toolbar"><button class="btn btn-primary" id="kpGen">生成密钥对</button><button class="btn" id="kpCopy">复制公钥</button></div>
        <div class="result"><pre id="kpOut"></pre></div>`;
      $('#kpGen', root).onclick = async () => {
        const bits = s === 'rsa-key-generator' ? 2048 : 2048;
        const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
        const pub = await crypto.subtle.exportKey('spki', kp.publicKey);
        const priv = await crypto.subtle.exportKey('pkcs8', kp.privateKey);
        const pem = (buf, label) => `-----BEGIN ${label}-----\n` + btoa(String.fromCharCode(...new Uint8Array(buf))).match(/.{1,64}/g).join('\n') + `\n-----END ${label}-----`;
        $('#kpOut', root).textContent = 'PUBLIC KEY\n' + pem(pub, 'PUBLIC KEY') + '\n\nPRIVATE KEY\n' + pem(priv, 'PRIVATE KEY');
      };
      $('#kpCopy', root).onclick = () => copy($('#kpOut', root).value.split('\n\n')[0]);
      return;
    }
    const configs = {
      'uuid-generator': () => { const b = rand(16); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = toHex(b); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; },
      'nanoid-generator': () => Array.from(rand(21), x => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'[x % 64]).join(''),
      'random-string': () => Array.from(rand(24), x => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'[x % 72]).join(''),
      'secret-generator': async () => { const b = rand(32); return `Hex: ${toHex(b)}\nBase64: ${btoa(String.fromCharCode(...b))}\nBase64URL: ${btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`; }
    };
    root.innerHTML = `
      <div class="field-row" style="margin-bottom:14px"><label>生成数量 <input type="number" id="idCount" value="10" min="1" max="500" style="width:90px"></label></div>
      <div class="toolbar"><button class="btn btn-primary" id="idGen">生成</button><button class="btn" id="idCopy">复制全部</button><button class="btn" id="idDownload">下载</button></div>
      <div class="result"><pre id="idOut"></pre></div>`;
    const gen = async () => {
      const n = Math.min(500, Math.max(1, Number($('#idCount', root).value) || 10));
      const arr = [];
      for (let i = 0; i < n; i++) arr.push(await configs[s]());
      $('#idOut', root).textContent = arr.join('\n');
    };
    $('#idGen', root).onclick = gen;
    $('#idCopy', root).onclick = () => copy($('#idOut', root).textContent);
    $('#idDownload', root).onclick = () => downloadText($('#idOut', root).textContent, s + '.txt');
    setTimeout(gen, 60);
  }

  // ---------- 计算器 ----------
  const CALC_SET = new Set(['profit-margin', 'markup-calculator', 'break-even-calculator', 'revenue-calculator', 'commission-calculator', 'salary-calculator', 'roi-calculator', 'roas-calculator', 'conversion-rate', 'ctr-calculator', 'cpm-calculator', 'cpc-calculator', 'invoice-hours', 'freelance-rate-calculator', 'simple-interest', 'vat-calculator', 'mortgage-calculator', 'aspect-ratio', 'dpi-calculator', 'px-to-rem', 'viewport-calculator', 'grid-calculator', 'golden-ratio', 'spacing-calculator', 'clamp-generator', 'responsive-font-calculator', 'type-scale', 'statistics-calculator', 'standard-deviation', 'percentile-calculator']);
  const CALC_CFG = {
    'profit-margin': [['成本', 'cost', 100], ['售价', 'price', 150]],
    'markup-calculator': [['成本', 'cost', 100], ['加价率 %', 'markup', 50]],
    'break-even-calculator': [['固定成本', 'fixed', 10000], ['单价', 'price', 100], ['单位变动成本', 'var', 60]],
    'revenue-calculator': [['当前营收', 'rev', 10000], ['月增长率 %', 'growth', 8], ['月数', 'months', 12]],
    'commission-calculator': [['销售额', 'sales', 50000], ['佣金率 %', 'rate', 5], ['底薪', 'base', 3000]],
    'salary-calculator': [['时薪', 'hourly', 100], ['每周工时', 'hours', 40]],
    'roi-calculator': [['投入', 'cost', 10000], ['收回', 'back', 13000], ['持有天数', 'days', 365]],
    'roas-calculator': [['广告花费', 'spend', 5000], ['广告营收', 'rev', 18000]],
    'conversion-rate': [['访问量', 'visits', 10000], ['转化数', 'conv', 320]],
    'ctr-calculator': [['展示量', 'imp', 100000], ['点击量', 'clicks', 2400]],
    'cpm-calculator': [['花费', 'spend', 5000], ['展示量', 'imp', 1000000]],
    'cpc-calculator': [['花费', 'spend', 5000], ['点击量', 'clicks', 2500]],
    'invoice-hours': [['工时', 'hours', 12], ['时薪', 'rate', 200]],
    'freelance-rate-calculator': [['目标年收入', 'target', 300000], ['年工作天数', 'days', 220], ['每天有效工时', 'hours', 6], ['税费与成本 %', 'tax', 20]],
    'simple-interest': [['本金', 'p', 100000], ['年利率 %', 'r', 3.5], ['年数', 'y', 5]],
    'vat-calculator': [['金额', 'amount', 1000], ['税率 %', 'rate', 13]],
    'mortgage-calculator': [['贷款金额', 'p', 1000000], ['年利率 %', 'r', 4.2], ['年限', 'y', 30]],
    'aspect-ratio': [['宽度', 'w', 1920], ['高度', 'h', 1080], ['目标宽度', 'tw', 1280]],
    'dpi-calculator': [['像素宽', 'w', 3000], ['像素高', 'h', 2000], ['DPI', 'dpi', 300]],
    'px-to-rem': [['像素值', 'px', 16], ['根字号', 'root', 16]],
    'viewport-calculator': [['视口宽度', 'vw', 1440], ['视口高度', 'vh', 900], ['百分比', 'pct', 50]],
    'grid-calculator': [['数值', 'n', 37], ['网格基数', 'g', 8]],
    'golden-ratio': [['总尺寸', 'n', 1000]],
    'spacing-calculator': [['像素值', 'px', 24], ['根字号', 'root', 16]],
    'clamp-generator': [['最小字号', 'min', 14], ['最大字号', 'max', 24], ['最小视口', 'vmin', 320], ['最大视口', 'vmax', 1440]],
    'responsive-font-calculator': [['最小字号', 'min', 14], ['最大字号', 'max', 24], ['最小视口', 'vmin', 320], ['最大视口', 'vmax', 1440]],
    'type-scale': [['基础字号', 'base', 16], ['比例', 'ratio', 1.25]],
    'statistics-calculator': [['数字列表（逗号分隔）', 'list', '12,18,25,30,44,51']],
    'standard-deviation': [['数字列表（逗号分隔）', 'list', '12,18,25,30,44,51']],
    'percentile-calculator': [['数字列表（逗号分隔）', 'list', '12,18,25,30,44,51']]
  };
  function calcResult(s, v) {
    const n = k => Number(v[k]) || 0;
    switch (s) {
      case 'profit-margin': { const m = (n('price') - n('cost')) / n('price') * 100; return `毛利率：${m.toFixed(2)}%\n毛利：${n('price') - n('cost')}\n加价率：${((n('price') / n('cost') - 1) * 100).toFixed(2)}%`; }
      case 'markup-calculator': return `售价：${(n('cost') * (1 + n('markup') / 100)).toFixed(2)}\n毛利：${(n('cost') * n('markup') / 100).toFixed(2)}`;
      case 'break-even-calculator': { const u = n('fixed') / (n('price') - n('var')); return `盈亏平衡销量：${Math.ceil(u)} 件\n对应营收：${(Math.ceil(u) * n('price')).toFixed(2)}`; }
      case 'revenue-calculator': { const r = n('rev') * Math.pow(1 + n('growth') / 100, n('months')); return `${n('months')} 个月后营收：${r.toFixed(2)}\n累计增长：${((r / n('rev') - 1) * 100).toFixed(1)}%`; }
      case 'commission-calculator': { const c = n('sales') * n('rate') / 100; return `佣金：${c.toFixed(2)}\n总收入：${(c + n('base')).toFixed(2)}`; }
      case 'salary-calculator': return `周薪：${(n('hourly') * n('hours')).toFixed(2)}\n月薪：${(n('hourly') * n('hours') * 52 / 12).toFixed(2)}\n年薪：${(n('hourly') * n('hours') * 52).toFixed(2)}`;
      case 'roi-calculator': { const roi = (n('back') - n('cost')) / n('cost') * 100; return `ROI：${roi.toFixed(2)}%\n净收益：${n('back') - n('cost')}\n年化：${(Math.pow(n('back') / n('cost'), 365 / (n('days') || 1)) * 100 - 100).toFixed(2)}%`; }
      case 'roas-calculator': return `ROAS：${(n('rev') / n('spend')).toFixed(2)}x\n净收益：${n('rev') - n('spend')}`;
      case 'conversion-rate': return `转化率：${(n('conv') / n('visits') * 100).toFixed(2)}%`;
      case 'ctr-calculator': return `点击率：${(n('clicks') / n('imp') * 100).toFixed(2)}%`;
      case 'cpm-calculator': return `CPM：¥${(n('spend') / n('imp') * 1000).toFixed(2)}`;
      case 'cpc-calculator': return `CPC：¥${(n('spend') / n('clicks')).toFixed(2)}`;
      case 'invoice-hours': return `应付金额：¥${(n('hours') * n('rate')).toFixed(2)}`;
      case 'freelance-rate-calculator': { const income = n('target') / (1 - n('tax') / 100); return `建议时薪：¥${(income / (n('days') * n('hours'))).toFixed(2)}\n建议日薪：¥${(income / n('days')).toFixed(2)}`; }
      case 'simple-interest': { const i = n('p') * n('r') / 100 * n('y'); return `利息：¥${i.toFixed(2)}\n本息合计：¥${(n('p') + i).toFixed(2)}`; }
      case 'vat-calculator': return `含税价：¥${(n('amount') * (1 + n('rate') / 100)).toFixed(2)}\n税额：¥${(n('amount') * n('rate') / 100).toFixed(2)}`;
      case 'mortgage-calculator': { const p = n('p'), r = n('r') / 100 / 12, m = n('y') * 12; const pay = r ? p * r * Math.pow(1 + r, m) / (Math.pow(1 + r, m) - 1) : p / m; return `月供：¥${pay.toFixed(2)}\n总还款：¥${(pay * m).toFixed(2)}\n总利息：¥${(pay * m - p).toFixed(2)}`; }
      case 'aspect-ratio': { const g = gcd(n('w'), n('h')); return `最简比例：${n('w') / g}:${n('h') / g}\n目标高度：${(n('tw') * n('h') / n('w')).toFixed(0)} px`; }
      case 'dpi-calculator': return `物理尺寸：${(n('w') / n('dpi')).toFixed(2)} × ${(n('h') / n('dpi')).toFixed(2)} 英寸\n即 ${(n('w') / n('dpi') * 2.54).toFixed(1)} × ${(n('h') / n('dpi') * 2.54).toFixed(1)} 厘米`;
      case 'px-to-rem': case 'spacing-calculator': return `${n('px')} px = ${(n('px') / n('root')).toFixed(4)} rem = ${(n('px') / n('root') * 10).toFixed(2)} em(10px基准)`;
      case 'viewport-calculator': return `${n('pct')}vw = ${(n('vw') * n('pct') / 100).toFixed(1)} px\n${n('pct')}vh = ${(n('vh') * n('pct') / 100).toFixed(1)} px`;
      case 'grid-calculator': return `向上对齐：${Math.ceil(n('n') / n('g')) * n('g')}\n向下对齐：${Math.floor(n('n') / n('g')) * n('g')}\n最近：${Math.round(n('n') / n('g')) * n('g')}`;
      case 'golden-ratio': return `较大部分：${(n('n') / 1.618).toFixed(2)}\n较小部分：${(n('n') - n('n') / 1.618).toFixed(2)}`;
      case 'clamp-generator': case 'responsive-font-calculator': { const slope = (n('max') - n('min')) / (n('vmax') - n('vmin')); const inter = n('min') - slope * n('vmin'); return `clamp(${n('min')}px, ${inter.toFixed(2)}px + ${(slope * 100).toFixed(4)}vw, ${n('max')}px)`; }
      case 'type-scale': return Array.from({ length: 7 }, (_, i) => `H${6 - i}: ${(n('base') * Math.pow(n('ratio'), i)).toFixed(1)}px`).join('\n');
      case 'statistics-calculator': case 'standard-deviation': case 'percentile-calculator': {
        const a = String(v.list || '').split(/[,，\s]+/).map(Number).filter(x => !isNaN(x)).sort((x, y) => x - y);
        if (!a.length) return '请输入数字';
        const mean = a.reduce((x, y) => x + y, 0) / a.length;
        const sd = Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / a.length);
        const q = p => a[Math.min(a.length - 1, Math.floor(p * (a.length - 1)))];
        return `数量：${a.length}\n均值：${mean.toFixed(3)}\n中位数：${q(.5)}\n最小：${a[0]}\n最大：${a[a.length - 1]}\n总体标准差：${sd.toFixed(3)}\n样本标准差：${Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / (a.length - 1 || 1)).toFixed(3)}\nP25：${q(.25)}\nP75：${q(.75)}\nP90：${q(.9)}\nP95：${q(.95)}`;
      }
    }
    return '';
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function renderCalc(s, root) {
    const cfg = CALC_CFG[s] || [];
    root.innerHTML = `<div class="grid-2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
      ${cfg.map(([label, key, def]) => `<div class="field"><label>${esc(label)}</label><input type="text" data-key="${key}" value="${def}"></div>`).join('')}
    </div>
    <div class="toolbar"><button class="btn btn-primary" id="calcRun">计算</button><button class="btn" id="calcCopy">复制结果</button></div>
    <div class="result"><pre id="calcOut"></pre></div>`;
    const vals = () => Object.fromEntries($$('[data-key]', root).map(i => [i.dataset.key, i.value]));
    const run = () => { $('#calcOut', root).textContent = calcResult(s, vals()); };
    $$('[data-key]', root).forEach(i => i.addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 180); }));
    $('#calcRun', root).onclick = run; $('#calcCopy', root).onclick = () => copy($('#calcOut', root).textContent);
    setTimeout(run, 60);
  }

  // ---------- 颜色与设计 ----------
  const COLOR_SET = new Set(['color-tools', 'palette-generator', 'gradient-generator', 'css-shadow', 'border-radius', 'contrast-checker', 'font-pairing', 'text-shadow-generator', 'glassmorphism-generator', 'neumorphism-generator', 'neo-brutalism-generator', 'css-button-generator', 'css-blob-generator', 'css-noise-generator', 'css-pattern-generator', 'pattern-generator', 'background-generator', 'mesh-gradient-generator', 'noise-texture-generator', 'color-extractor', 'image-palette']);
  function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgb2hex(r, g, b) { return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join(''); }
  function lum(hex) { const [r, g, b] = hex2rgb(hex).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }
  function contrast(a, b) { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); }
  function renderColor(s, root) {
    if (s === 'color-extractor' || s === 'image-palette') {
      root.innerHTML = '<div id="colorZone"></div><div id="colorResult" class="result"></div>';
      dropzone($('#colorZone', root), { label: '选择图片', accept: 'image/*', onFile: async (f, info) => {
        const im = await loadImage(await readData(f)); const c = canvas(120, 120), x = c.getContext('2d'); x.drawImage(im, 0, 0, 120, 120);
        const d = x.getImageData(0, 0, 120, 120).data, buckets = {};
        for (let i = 0; i < d.length; i += 4) { const k = rgb2hex(d[i], d[i + 1], d[i + 2]).slice(0, 4) + '0'; buckets[k] = (buckets[k] || 0) + 1; }
        const top = Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, 8);
        info.innerHTML = `<div class="notice">${esc(f.name)} · 提取到 ${top.length} 种主色</div>`;
        $('#colorResult', root).innerHTML = `<div class="color-swatches">${top.map(([c]) => `<div class="swatch" style="background:${c}" title="${c}"><span>${c}</span></div>`).join('')}</div><div style="height:24px"></div><pre>${esc(top.map(([c, n]) => `${c}  ${(n / 144).toFixed(1)}%`).join('\n'))}</pre>`;
      }});
      return;
    }
    if (s === 'noise-texture-generator' || s === 'noise-texture-generator') {
      root.innerHTML = `<div class="grid-2"><div class="field"><label>宽度</label><input type="number" id="nw" value="512"></div><div class="field"><label>高度</label><input type="number" id="nh" value="512"></div></div>
        <div class="field"><label>噪点强度 <output id="no">80</output></label><input type="range" id="noiseAmt" min="0" max="255" value="80" style="width:100%"></div>
        <div class="toolbar"><button class="btn btn-primary" id="noiseGen">生成并下载 PNG</button></div><div class="preview-box" id="noisePrev"></div>`;
      $('#noiseAmt', root).oninput = e => $('#no', root).textContent = e.target.value;
      $('#noiseGen', root).onclick = () => {
        const w = +$('#nw', root).value, h = +$('#nh', root).value, amt = +$('#noiseAmt', root).value;
        const c = canvas(w, h), x = c.getContext('2d'), img = x.createImageData(w, h);
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * amt; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
        x.putImageData(img, 0, 0); $('#noisePrev', root).innerHTML = ''; $('#noisePrev', root).appendChild(c);
        c.toBlob(b => download(b, 'noise.png'));
      };
      return;
    }
    if (['pattern-generator', 'css-pattern-generator', 'background-generator', 'mesh-gradient-generator', 'css-noise-generator'].includes(s)) {
      root.innerHTML = `<div class="field-row"><select id="patType" style="width:auto">${['点阵', '网格', '斜条纹', '波浪', '棋盘格', '网格渐变', '噪点'].map(x => `<option>${x}</option>`).join('')}</select><input type="color" id="patColor1" value="#c3402f"><input type="color" id="patColor2" value="#1f6d68"><button class="btn btn-primary" id="patRun">生成</button><button class="btn" id="patCopy">复制 CSS</button><button class="btn" id="patDl">下载 PNG</button></div>
        <div class="preview-box" id="patPrev" style="min-height:280px;margin-top:16px"></div><div class="result"><pre id="patCss"></pre></div>`;
      const run = () => {
        const t = $('#patType', root).value, a = $('#patColor1', root).value, b = $('#patColor2', root).value;
        let css = '';
        if (t === '点阵') css = `background-color: ${a};\nbackground-image: radial-gradient(${b} 20%, transparent 20%);\nbackground-size: 20px 20px;`;
        else if (t === '网格') css = `background-color: ${a};\nbackground-image: linear-gradient(${b} 1px, transparent 1px), linear-gradient(90deg, ${b} 1px, transparent 1px);\nbackground-size: 24px 24px;`;
        else if (t === '斜条纹') css = `background: repeating-linear-gradient(45deg, ${a}, ${a} 10px, ${b} 10px, ${b} 20px);`;
        else if (t === '波浪') css = `background-color: ${a};\nbackground-image: radial-gradient(circle at 50% 100%, transparent 20px, ${b} 21px, ${b} 22px, transparent 23px);\nbackground-size: 40px 40px;`;
        else if (t === '棋盘格') css = `background-color: ${a};\nbackground-image: conic-gradient(${b} 25%, transparent 25%, transparent 75%, ${b} 75%);\nbackground-size: 32px 32px;`;
        else if (t === '网格渐变') css = `background:\n  radial-gradient(at 20% 20%, ${a} 0px, transparent 60%),\n  radial-gradient(at 80% 30%, ${b} 0px, transparent 60%),\n  radial-gradient(at 50% 80%, ${a} 0px, transparent 60%);`;
        else css = `background-color: ${a};\nbackground-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23n)' opacity='.4'/%3E%3C/svg%3E");`;
        $('#patCss', root).textContent = css;
        const box = $('#patPrev', root); box.style.cssText = 'min-height:280px;margin-top:16px;' + css.replace(/\n/g, ' ');
      };
      $('#patRun', root).onclick = run; $('#patCopy', root).onclick = () => copy($('#patCss', root).textContent);
      $('#patDl', root).onclick = async () => {
        const c = canvas(1200, 800), x = c.getContext('2d');
        const css = $('#patCss', root).textContent;
        x.fillStyle = (css.match(/background-color:\s*([^;]+)/) || [])[1] || '#fff'; x.fillRect(0, 0, 1200, 800);
        for (let i = 0; i < 4000; i++) { x.fillStyle = $('#patColor2', root).value + '55'; x.fillRect(Math.random() * 1200, Math.random() * 800, 2, 2); }
        c.toBlob(b => download(b, 'pattern.png'));
      };
      ['patType', 'patColor1', 'patColor2'].forEach(id => $('#' + id, root).addEventListener('input', run));
      setTimeout(run, 60); return;
    }
    const baseColor = s === 'contrast-checker' ? '#20252b' : '#c3402f';
    root.innerHTML = `
      <div class="field-row" style="margin-bottom:16px"><input type="color" id="c1" value="${baseColor}"><input type="text" id="c1hex" value="${baseColor}" style="width:110px">${s === 'contrast-checker' ? `<input type="color" id="c2" value="#ffffff"><input type="text" id="c2hex" value="#ffffff" style="width:110px">` : ''}</div>
      <div class="preview-box" id="colorPrev" style="min-height:180px;flex-direction:column;gap:12px">
        <div id="bigSwatch" style="width:120px;height:120px;border-radius:8px"></div>
        <strong id="bigText" style="font-size:22px">方寸工坊</strong>
      </div>
      <div class="result"><pre id="colorOut"></pre></div>
      <div class="toolbar"><button class="btn" id="colorCopy">复制 CSS</button></div>`;
    const run = () => {
      const h = $('#c1hex', root).value;
      const [r, g, b] = hex2rgb(h);
      const hsl = rgb2hsl(r, g, b);
      $('#bigSwatch', root).style.background = h;
      $('#bigText', root).style.color = h;
      let out = `HEX   ${h.toUpperCase()}\nRGB   rgb(${r}, ${g}, ${b})\nHSL   hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)\n亮度  ${lum(h).toFixed(4)}`;
      if (s === 'contrast-checker') {
        const h2 = $('#c2hex', root).value, cr = contrast(h, h2);
        out += `\n对比度  ${cr.toFixed(2)}:1\nAA 正文  ${cr >= 4.5 ? '通过' : '不通过'}\nAA 大字  ${cr >= 3 ? '通过' : '不通过'}\nAAA 正文 ${cr >= 7 ? '通过' : '不通过'}`;
        $('#bigSwatch', root).style.background = h2; $('#bigText', root).style.color = h;
      }
      if (s === 'palette-generator') {
        const shades = Array.from({ length: 10 }, (_, i) => rgb2hex(r * (1 - i / 12) + 255 * i / 12, g * (1 - i / 12) + 255 * i / 12, b * (1 - i / 12) + 255 * i / 12));
        out += '\n\n色阶：\n' + shades.join(' ');
        $('#colorPrev', root).querySelectorAll('.swatches').forEach(x => x.remove());
        const sw = document.createElement('div'); sw.className = 'color-swatches swatches';
        sw.innerHTML = shades.map(c => `<div class="swatch" style="background:${c}" title="${c}"><span>${c.slice(1)}</span></div>`).join('');
        $('#colorPrev', root).appendChild(sw);
      }
      $('#colorOut', root).textContent = out;
    };
    function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); const l = (mx + mn) / 2, sa = d ? d / (1 - Math.abs(2 * l - 1)) : 0; return [(h + 360) % 360, Math.round(sa * 100), Math.round(l * 100)]; }
    ['c1', 'c1hex', 'c2', 'c2hex'].forEach(id => { const el = $('#' + id, root); if (el) el.addEventListener('input', () => { const ci = id.endsWith('hex') ? id : id + 'hex'; const picker = $('#' + (id.endsWith('hex') ? id.slice(0, -3) : id), root); if (id.endsWith('hex')) { if (/^#[0-9a-f]{6}$/i.test(el.value)) picker.value = el.value; } else $('#' + id + 'hex', root).value = el.value; run(); }); });
    $('#colorCopy', root).onclick = () => copy($('#colorOut', root).textContent);
    setTimeout(run, 60);
  }

  // ---------- Markdown ----------
  const MARKDOWN_SET = new Set(['markdown-editor', 'markdown-preview', 'markdown-to-html', 'html-to-markdown', 'markdown-toc', 'markdown-link-extractor', 'markdown-formatter', 'text-to-pdf', 'markdown-to-pdf']);
  function mdRender(src) {
    const code = [];
    let s = esc(src).replace(/```(\w*)\n([\s\S]*?)```/g, (_, l, c) => { code.push(c); return `<pre data-c="${code.length - 1}"><code></code></pre>`; });
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/^### (.+)$/gm, '<h3>$1</h3>').replace(/^## (.+)$/gm, '<h2>$1</h2>').replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/^\> (.+)$/gm, '<blockquote>$1</blockquote>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/^\s*[-*] (.+)$/gm, '<li>$1</li>').replace(/(<li>.*<\/li>\n?)+/g, m => '<ul>' + m + '</ul>')
      .split(/\n{2,}/).map(b => /^<(h\d|ul|blockquote|pre)/.test(b.trim()) ? b : `<p>${b.replace(/\n/g, '<br>')}</p>`).join('\n');
    return s.replace(/<pre data-c="(\d+)"><code><\/code><\/pre>/g, (_, i) => `<pre><code>${esc(code[i])}</code></pre>`);
  }
  function renderMarkdown(s, root) {
    if (['text-to-pdf', 'markdown-to-pdf'].includes(s)) {
      root.innerHTML = `<div class="field"><label>内容</label><textarea id="pdfText" placeholder="输入要打印为 PDF 的文本或 Markdown"></textarea></div>
        <div class="toolbar"><button class="btn btn-primary" id="pdfPrint">打印 / 保存为 PDF</button></div>`;
      $('#pdfPrint', root).onclick = () => {
        const w = window.open('', '_blank');
        w.document.write(`<meta charset="utf-8"><title>方寸工坊导出</title><style>body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;max-width:760px;margin:50px auto;line-height:1.9;color:#222}h1,h2,h3{font-family:serif}pre{background:#f5f5f5;padding:12px;white-space:pre-wrap}</style><h1>方寸工坊导出</h1><div>${s === 'markdown-to-pdf' ? mdRender($('#pdfText', root).value) : '<pre>' + esc($('#pdfText', root).value) + '</pre>'}</div>`);
        w.document.close(); setTimeout(() => w.print(), 400);
      };
      return;
    }
    root.innerHTML = `<div class="grid-2">
      <div class="field"><label>Markdown 源码</label><textarea id="mdIn" placeholder="# 标题\n\n这是一段 **加粗** 文字。"></textarea></div>
      <div class="field"><label>处理结果</label><div id="mdOut" class="preview-box" style="display:block;text-align:left;align-items:initial"></div><textarea id="mdTextOut" style="display:none" readonly></textarea></div>
    </div>
    <div class="toolbar"><button class="btn" id="mdCopyHtml">复制 HTML</button><button class="btn" id="mdDl">下载 HTML</button></div>`;
    const inp = $('#mdIn', root);
    const run = () => {
      const v = inp.value;
      let out = '';
      if (s === 'markdown-toc') out = splitLines(v).filter(x => /^#{1,6} /.test(x)).map(x => { const m = x.match(/^(#+) (.*)$/); return '  '.repeat(m[1].length - 1) + '- [' + m[2] + '](#' + m[2].trim().toLowerCase().replace(/\s+/g, '-') + ')'; }).join('\n');
      else if (s === 'markdown-link-extractor') out = extract(v, /!?\[[^\]]*\]\([^)]+\)/g);
      else if (s === 'markdown-formatter') out = splitLines(v).map(x => x.replace(/^ *(#{1,6}) */, '$1 ').replace(/^ *[-*] /, '- ')).join('\n');
      else if (s === 'html-to-markdown') out = v.replace(/<h1>(.*?)<\/h1>/gi, '# $1\n').replace(/<h2>(.*?)<\/h2>/gi, '## $1\n').replace(/<strong>(.*?)<\/strong>/gi, '**$1**').replace(/<[^>]+>/g, '');
      else out = mdRender(v);
      $('#mdOut', root).innerHTML = ['markdown-toc', 'markdown-link-extractor', 'markdown-formatter', 'html-to-markdown'].includes(s) ? `<pre>${esc(out)}</pre>` : out;
      $('#mdTextOut', root).value = out;
    };
    inp.addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(run, 180); });
    $('#mdCopyHtml', root).onclick = () => copy($('#mdTextOut', root).value);
    $('#mdDl', root).onclick = () => downloadText($('#mdTextOut', root).value, 'result.html', 'text/html;charset=utf-8');
    setTimeout(run, 60);
  }

  // ---------- 图片 ----------
  const IMAGE_SET = new Set([
    'image-resize','image-crop','image-rotate','image-flip','image-compress','image-convert','image-optimizer',
    'grayscale-image','sepia-filter','invert-image','posterize-image','threshold-image','emboss-image','edge-detection',
    'photo-to-sketch','halftone-generator','pixel-art-maker','colorize-image','vignette-effect','film-grain','blur-image',
    'sharpen-image','gamma-correction','hue-shift','solarize-image','image-color-blindness','color-blindness-simulator',
    'image-border','rounded-corners','circle-crop','image-watermark','add-text-to-image','add-caption','meme-generator',
    'image-to-ascii','image-to-base64','image-metadata','remove-metadata','image-dimensions','image-split','image-combine',
    'contact-sheet','screenshot-stitch-vertical','screenshot-stitch-horizontal','browser-mockup','macos-window-frame',
    'windows-window-frame','phone-mockup','laptop-mockup','jpg-to-png','png-to-jpg','jpg-to-webp','png-to-webp',
    'webp-to-jpg','webp-to-png','avif-to-jpg','avif-to-png','bmp-to-png','gif-to-png','remove-background',
    'remove-white-background','green-screen-remover','signature-extractor','image-to-ico','image-viewer','image-compare',
    'photo-editor','screenshot-studio','image-effects','image-filters','image-redact','image-pixelate','duotone-generator','batch-resize','batch-convert','batch-compress',
    'batch-rotate','batch-crop','batch-images','image-transform','images-to-pdf','pdf-to-images','pdf-images','svg-to-png'
  ]);
  const IMG_TARGET = { 'jpg-to-png': 'image/png', 'png-to-jpg': 'image/jpeg', 'jpg-to-webp': 'image/webp', 'png-to-webp': 'image/webp', 'webp-to-jpg': 'image/jpeg', 'webp-to-png': 'image/png', 'avif-to-jpg': 'image/jpeg', 'avif-to-png': 'image/png', 'bmp-to-png': 'image/png', 'gif-to-png': 'image/png', 'image-convert': 'auto' };
  function pixelOp(ctx, w, h, s, params) {
    const d = ctx.getImageData(0, 0, w, h), a = d.data;
    const gray = x => .299 * x[0] + .587 * x[1] + .114 * x[2];
    if (s === 'image-pixelate' || s === 'image-redact') {
      const src = new Uint8ClampedArray(a), bs = params.block || 10;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const sx = Math.floor(x / bs) * bs, sy = Math.floor(y / bs) * bs, si = (sy * w + sx) * 4, di = (y * w + x) * 4;
        a[di] = src[si]; a[di + 1] = src[si + 1]; a[di + 2] = src[si + 2];
      }
      ctx.putImageData(d, 0, 0); return;
    }
    for (let i = 0; i < a.length; i += 4) {
      const r = a[i], g = a[i + 1], b = a[i + 2];
      if (s === 'grayscale-image' || s === 'image-filters') { const v = gray(a.slice(i, i + 4)); a[i] = a[i + 1] = a[i + 2] = v; }
      if (s === 'sepia-filter') { a[i] = Math.min(255, r * .393 + g * .769 + b * .189); a[i + 1] = Math.min(255, r * .349 + g * .686 + b * .168); a[i + 2] = Math.min(255, r * .272 + g * .534 + b * .131); }
      if (s === 'invert-image') { a[i] = 255 - r; a[i + 1] = 255 - g; a[i + 2] = 255 - b; }
      if (s === 'posterize-image') { const n = params.levels || 4; [0, 1, 2].forEach(k => a[i + k] = Math.round(a[i + k] / (255 / (n - 1))) * (255 / (n - 1))); }
      if (s === 'threshold-image') { const v = gray(a.slice(i, i + 4)) > (params.threshold || 128) ? 255 : 0; a[i] = a[i + 1] = a[i + 2] = v; }
      if (s === 'colorize-image') { const hex = params.tint || '#c3402f', c = hex2rgb(hex), v = gray(a.slice(i, i + 4)) / 255; a[i] = c[0] * v; a[i + 1] = c[1] * v; a[i + 2] = c[2] * v; }
      if (s === 'gamma-correction') { const g = params.gamma || 1.2; [0, 1, 2].forEach(k => a[i + k] = Math.pow(a[i + k] / 255, g) * 255); }
      if (s === 'solarize-image') { [0, 1, 2].forEach(k => { if (a[i + k] > 128) a[i + k] = 255 - a[i + k]; }); }
      if (s === 'remove-white-background' || s === 'remove-background') { if (r > 235 && g > 235 && b > 235) a[i + 3] = 0; }
      if (s === 'green-screen-remover') { if (g > r * 1.2 && g > b * 1.2 && g > 70) a[i + 3] = 0; }
      if (s === 'duotone-generator') { const c1 = hex2rgb(params.duo1 || '#1f6d68'), c2 = hex2rgb(params.duo2 || '#f0c987'), t = gray(a.slice(i, i + 4)) / 255; [0, 1, 2].forEach(k => a[i + k] = c1[k] * (1 - t) + c2[k] * t); }
      if (s === 'image-color-blindness' || s === 'color-blindness-simulator') {
        const t = params.blindness || 'red';
        if (t === 'red') { a[i] = .567 * r + .433 * g; a[i + 1] = .558 * r + .442 * g; a[i + 2] = .242 * g + .758 * b; }
        else if (t === 'green') { a[i] = .625 * r + .375 * g; a[i + 1] = .7 * g + .3 * b; a[i + 2] = .3 * g + .7 * b; }
        else { a[i] = .95 * r + .05 * g; a[i + 1] = .433 * g + .567 * b; a[i + 2] = .475 * g + .525 * b; }
      }
    }
    ctx.putImageData(d, 0, 0);
  }
  function renderImage(s, root) {
    const isMeta = ['image-metadata', 'image-dimensions', 'remove-metadata', 'image-to-base64'].includes(s);
    const isMulti = ['image-split', 'image-combine', 'contact-sheet', 'screenshot-stitch-vertical', 'screenshot-stitch-horizontal', 'batch-resize', 'batch-convert', 'batch-compress', 'batch-rotate', 'batch-crop', 'batch-images', 'image-transform'].includes(s);
    const isFramed = ['browser-mockup', 'macos-window-frame', 'windows-window-frame', 'phone-mockup', 'laptop-mockup', 'image-border', 'rounded-corners', 'circle-crop'].includes(s);
    const isText = ['image-watermark', 'add-text-to-image', 'add-caption', 'meme-generator'].includes(s);
    root.innerHTML = `
      <div class="grid-2">
        <div>
          <div id="imgZone"></div>
          <div id="imgControls" class="field-row" style="flex-wrap:wrap;margin-top:12px">
            ${['image-resize', 'batch-resize'].includes(s) ? '<label>宽度 <input type="number" id="pW" value="800" style="width:90px"></label><label>高度 <input type="number" id="pH" value="0" style="width:90px"></label>' : ''}
            ${['image-rotate', 'batch-rotate', 'image-transform'].includes(s) ? '<label>角度 <select id="pAngle" style="width:auto"><option>90</option><option>180</option><option>270</option></select></label>' : ''}
            ${s === 'image-compress' || s === 'batch-compress' || s === 'image-optimizer' ? '<label>质量 <input type="range" id="pQ" min="10" max="100" value="80"><output id="qOut">80%</output></label>' : ''}
            ${s === 'image-convert' || IMG_TARGET[s] ? '<label>导出为 <select id="pFormat" style="width:auto"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>' : ''}
            ${s === 'posterize-image' ? '<label>层级 <input type="number" id="pLevels" value="4" style="width:70px"></label>' : ''}
            ${s === 'threshold-image' ? '<label>阈值 <input type="range" id="pThreshold" min="0" max="255" value="128"></label>' : ''}
            ${s === 'gamma-correction' ? '<label>Gamma <input type="range" id="pGamma" min="20" max="300" value="120"></label>' : ''}
            ${s === 'colorize-image' ? '<label>颜色 <input type="color" id="pTint" value="#c3402f"></label>' : ''}
            ${s === 'duotone-generator' ? '<label>暗部 <input type="color" id="pDuo1" value="#1f6d68"></label><label>亮部 <input type="color" id="pDuo2" value="#f0c987"></label>' : ''}
            ${['image-color-blindness', 'color-blindness-simulator'].includes(s) ? '<label>类型 <select id="pBlind" style="width:auto"><option value="red">红色盲</option><option value="green">绿色盲</option><option value="blue">蓝色盲</option></select></label>' : ''}
            ${isText ? '<input type="text" id="pText" placeholder="要添加的文字" value="方寸工坊" style="flex:1;min-width:160px">' : ''}
            ${['image-split'].includes(s) ? '<label>行列 <input type="number" id="pCols" value="3" style="width:60px"> × <input type="number" id="pRows" value="3" style="width:60px"></label>' : ''}
          </div>
          <div class="toolbar"><button class="btn btn-primary" id="imgRun" disabled>处理并下载</button><button class="btn" id="imgCopy" disabled>复制结果</button></div>
        </div>
        <div class="field"><label>预览</label><div class="preview-box" id="imgPrev"><span style="font-size:13px;color:var(--muted)">选择图片后显示预览</span></div><div id="imgInfo" class="notice" style="display:none"></div></div>
      </div>`;
    let current = null;
    const zone = $('#imgZone', root);
    dropzone(zone, {
      label: '选择图片', multiple: isMulti, accept: 'image/*',
      title: isMulti ? '选择多张图片' : '选择一张图片',
      onFile: async (files, info) => {
        const list = Array.isArray(files) ? files : [files];
        current = list;
        info.innerHTML = `<div class="notice">已选择 ${list.length} 张图片，共 ${fmtSize(list.reduce((a, b) => a + b.size, 0))}</div>`;
        $('#imgRun', root).disabled = false; $('#imgCopy', root).disabled = false;
        try {
          const im = await loadImage(await readData(list[0]));
          const box = $('#imgPrev', root); box.innerHTML = '';
          const c = canvas(Math.min(620, im.width), Math.round(Math.min(620, im.width) * im.height / im.width));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); box.appendChild(c);
          $('#imgInfo', root).style.display = 'block';
          $('#imgInfo', root).textContent = `${list[0].name} · ${im.width} × ${im.height} · ${fmtSize(list[0].size)}`;
        } catch (e) { $('#imgPrev', root).textContent = '预览失败：' + e.message; }
        if (isMeta) runMeta();
      }
    });
    function val(id, d) { const e = $('#' + id, root); return e ? e.value : d; }
    function runMeta() {
      const f = current[0];
      if (s === 'image-to-base64') { $('#imgPrev', root).innerHTML = `<pre>${esc(await0(f))}</pre>`; }
      else if (s === 'remove-metadata') { $('#imgInfo', root).textContent = '重新编码即可去除元数据：点击“处理并下载”导出干净图片。'; }
      else $('#imgInfo', root).textContent = `${f.name}\n类型：${f.type || '未知'}\n大小：${fmtSize(f.size)}\n修改时间：${f.lastModified ? new Date(f.lastModified).toLocaleString('zh-CN') : '—'}`;
      function await0(x) { return '（点击“处理并下载”获取 Base64）'; }
    }
    async function process() {
      if (!current) return;
      const imgs = [];
      for (const f of current) imgs.push(await loadImage(await readData(f)));
      const first = imgs[0];
      const format = IMG_TARGET[s] ? (val('pFormat', 'image/png')) : (s === 'image-compress' ? 'image/jpeg' : 'image/png');
      const quality = Number(val('pQ', '80')) / 100;
      const outputs = [];
      // 基础绘制（第一张）
      let w = first.width, h = first.height;
      if (val('pW', null) && Number(val('pW')) > 0) { w = Number(val('pW')); h = Number(val('pH')) > 0 ? Number(val('pH')) : Math.round(w * first.height / first.width); }
      if (isFramed) { w = first.width + 80; h = first.height + 110; }
      const c = canvas(w, h), x = c.getContext('2d');
      if (format === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
      if (isFramed) {
        x.fillStyle = '#e9e6df'; x.fillRect(0, 0, w, h);
        if (s === 'browser-mockup') { x.fillStyle = '#d8d4cc'; x.fillRect(0, 0, w, 46); ['#e06c5a', '#e6c76a', '#66b58a'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(22 + i * 22, 23, 6, 0, 7); x.fill(); }); x.drawImage(first, 20, 66, w - 40, h - 86); }
        else if (s === 'macos-window-frame') { x.fillStyle = '#dedad2'; x.fillRect(0, 0, w, 44); ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(24 + i * 24, 22, 7, 0, 7); x.fill(); }); x.drawImage(first, 16, 58, w - 32, h - 74); }
        else if (s === 'windows-window-frame') { x.fillStyle = '#252a30'; x.fillRect(0, 0, w, 42); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText('方寸工坊', 16, 27); x.drawImage(first, 0, 42, w, h - 42); }
        else if (s === 'circle-crop') { x.save(); x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, 7); x.clip(); x.drawImage(first, 0, 0); x.restore(); }
        else if (s === 'phone-mockup') { x.fillStyle = '#22262b'; x.beginPath(); x.roundRect(40, 30, w - 80, h - 60, 32); x.fill(); x.drawImage(first, 58, 48, w - 116, h - 96); }
        else if (s === 'laptop-mockup') { x.fillStyle = '#33383e'; x.fillRect(10, 10, w - 20, h - 50); x.drawImage(first, 24, 24, w - 48, h - 92); x.fillStyle = '#777'; x.fillRect(0, h - 38, w, 12); }
        else { x.drawImage(first, 20, 20, w - 40, h - 40); }
      } else {
        if (['image-rotate', 'batch-rotate', 'image-transform'].includes(s)) {
          const a = Number(val('pAngle', '90')) * Math.PI / 180;
          const cw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), ch = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
          c.width = cw; c.height = ch; x.translate(cw / 2, ch / 2); x.rotate(a); x.drawImage(first, -w / 2, -h / 2, w, h);
        } else if (s === 'image-flip') { x.translate(w, 0); x.scale(-1, 1); x.drawImage(first, 0, 0, w, h); }
        else x.drawImage(first, 0, 0, w, h);
      }
      if (['grayscale-image', 'sepia-filter', 'invert-image', 'posterize-image', 'threshold-image', 'emboss-image', 'edge-detection', 'photo-to-sketch', 'halftone-generator', 'pixel-art-maker', 'colorize-image', 'vignette-effect', 'film-grain', 'blur-image', 'gamma-correction', 'hue-shift', 'solarize-image', 'image-color-blindness', 'color-blindness-simulator', 'sharpen-image', 'remove-background', 'remove-white-background', 'green-screen-remover', 'image-filters', 'image-effects', 'signature-extractor'].includes(s)) {
        pixelOp(x, c.width, c.height, s, { levels: +val('pLevels', 4), threshold: +val('pThreshold', 128), gamma: +val('pGamma', 1.2) / 100, tint: val('pTint', '#c3402f'), blindness: val('pBlind', 'red'), duo1: val('pDuo1', '#1f6d68'), duo2: val('pDuo2', '#f0c987') });
      }
      if (isText) {
        const text = val('pText', '方寸工坊');
        x.font = `bold ${Math.max(18, Math.floor(c.width / 12))}px "PingFang SC",sans-serif`; x.textAlign = 'center';
        if (s === 'meme-generator' || s === 'add-caption') { x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 70); x.fillStyle = '#fff'; x.fillText(text, c.width / 2, 48); }
        else { x.lineWidth = 4; x.strokeStyle = '#000'; x.fillStyle = '#fff'; x.strokeText(text, c.width / 2, c.height - 30); x.fillText(text, c.width / 2, c.height - 30); }
      }
      if (s === 'image-to-ascii') {
        const chars = '@%#*+=-:. '; const tmp = canvas(100, 60), tx = tmp.getContext('2d'); tx.drawImage(first, 0, 0, 100, 60);
        const d = tx.getImageData(0, 0, 100, 60).data; let art = '';
        for (let y = 0; y < 60; y += 2) { for (let xx = 0; xx < 100; xx++) { const i = (y * 100 + xx) * 4; art += chars[Math.floor((d[i] + d[i + 1] + d[i + 2]) / 3 / 256 * chars.length)]; } art += '\n'; }
        $('#imgPrev', root).innerHTML = `<pre style="font-size:9px;line-height:9px;overflow:auto;max-height:400px">${esc(art)}</pre>`;
        downloadText(art, 'ascii.txt'); return;
      }
      if (s === 'image-to-base64') { const b64 = await readData(current[0].blob || current[0]); $('#imgPrev', root).innerHTML = `<pre style="max-height:300px;overflow:auto">${esc(b64)}</pre>`; downloadText(b64, 'base64.txt'); return; }
      if (s === 'image-split') {
        const cols = Math.max(1, +val('pCols', 3)), rows = Math.max(1, +val('pRows', 3));
        const tw = Math.floor(first.width / cols), th = Math.floor(first.height / rows);
        for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
          const tile = canvas(tw, th); tile.getContext('2d').drawImage(first, col * tw, r * th, tw, th, 0, 0, tw, th);
          outputs.push({ blob: await new Promise(res => tile.toBlob(res, 'image/png')), name: `tile_${r + 1}_${col + 1}.png` });
        }
      } else if (['screenshot-stitch-vertical', 'screenshot-stitch-horizontal'].includes(s)) {
        const vertical = s.endsWith('vertical');
        const tw = Math.max(...imgs.map(i => i.width)), th = imgs.reduce((a, i) => a + i.height, 0);
        const st = canvas(vertical ? tw : th, vertical ? th : Math.max(...imgs.map(i => i.height)));
        const sx = st.getContext('2d'); let off = 0;
        imgs.forEach(i => { if (vertical) { sx.drawImage(i, 0, off); off += i.height; } else { sx.drawImage(i, off, 0); off += i.width; } });
        outputs.push({ blob: await new Promise(res => st.toBlob(res, 'image/png')), name: 'stitched.png' });
      } else {
        outputs.push({ blob: await new Promise(res => c.toBlob(res, format, quality)), name: s + '.' + (format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png') });
      }
      const prev = $('#imgPrev', root); prev.innerHTML = '';
      outputs.slice(0, 6).forEach(o => { const im = new Image(); im.src = URL.createObjectURL(o.blob); im.style.maxWidth = '100%'; im.style.maxHeight = '260px'; prev.appendChild(im); });
      if (outputs.length === 1) download(outputs[0].blob, outputs[0].name);
      else { for (const o of outputs) download(o.blob, o.name); T(`已生成 ${outputs.length} 个文件`); }
    }
    $('#imgRun', root).onclick = process;
    $('#imgCopy', root).onclick = () => { const im = $('#imgPrev img', root); T(im ? '预览已显示在左侧' : '请先选择图片'); };
    ['pQ'].forEach(id => { const e = $('#' + id, root); if (e) e.oninput = () => $('#qOut', root).textContent = e.value + '%'; });
  }

  // ---------- 区域马赛克 / 图片打码（可框选多块） ----------
  function renderRegionRedact(s, root) {
    const isPixelate = s === 'image-pixelate';
    root.innerHTML = `
      <div class="rr-wrap">
        <div class="rr-panel">
          <div id="rrZone"></div>
          <div class="rr-controls">
            ${isPixelate ? '' : `
              <label>遮盖方式
                <select id="rrMode" style="width:auto;flex:1;min-width:120px">
                  <option value="mosaic">马赛克</option>
                  <option value="solid">纯色块</option>
                  <option value="blur">模糊</option>
                </select>
              </label>
              <label>遮盖颜色 <input type="color" id="rrColor" value="#20252b" style="width:56px;flex:0 0 auto"></label>
            `}
            <label>马赛克块大小 <input type="range" id="rrBlock" min="4" max="64" value="16"><output id="rrBlockOut">16 px</output></label>
            <label class="rr-check"><input type="checkbox" id="rrShow" checked style="width:auto;flex:0 0 auto"> 显示选区边框</label>
          </div>
          <div class="toolbar" style="flex-wrap:wrap">
            <button class="btn" id="rrUndo" disabled>撤销一块</button>
            <button class="btn" id="rrClear" disabled>清空选区</button>
            <button class="btn btn-primary" id="rrRun" disabled>应用并下载</button>
          </div>
          <div class="notice" id="rrTip">${isPixelate
            ? '在右侧图片上按住鼠标拖拽，框出要打码的区域，可连续框选多块；调好块大小后点「应用并下载」。'
            : '拖拽框选需要遮盖的人脸、姓名或号码，可选择马赛克、纯色块或模糊，支持多块区域。'}</div>
        </div>
        <div class="field rr-stage">
          <label>预览与框选</label>
          <div class="rr-canvas-box" id="rrBox">
            <canvas id="rrCanvas" width="10" height="10"></canvas>
            <div class="rr-empty" id="rrEmpty">选择图片后在这里框选</div>
          </div>
          <div class="notice" id="rrInfo" style="display:none"></div>
        </div>
      </div>`;

    const c = $('#rrCanvas', root);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const empty = $('#rrEmpty', root);
    const info = $('#rrInfo', root);
    let im = null, srcFile = null, rects = [], drag = null, dragStart = null;
    let scale = 1, dispW = 0, dispH = 0, raf = 0;
    const MAXW = 620;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    const mode = () => isPixelate ? 'mosaic' : ($('#rrMode', root) ? $('#rrMode', root).value : 'mosaic');
    const block = () => { const e = $('#rrBlock', root); return e ? Number(e.value) : 16; };
    const color = () => { const e = $('#rrColor', root); return e ? e.value : '#20252b'; };
    const showFrames = () => { const e = $('#rrShow', root); return !e || e.checked; };

    function applyFx(g, r, bs, m, col, blurC) {
      const W = g.canvas.width, H = g.canvas.height;
      const x = clamp(Math.round(r.x), 0, W), y = clamp(Math.round(r.y), 0, H);
      const w = clamp(Math.round(r.x + r.w), 0, W) - x;
      const h = clamp(Math.round(r.y + r.h), 0, H) - y;
      if (w < 1 || h < 1) return;
      if (m === 'solid') { g.save(); g.fillStyle = col; g.fillRect(x, y, w, h); g.restore(); return; }
      if (m === 'blur') {
        if (!blurC) return;
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        g.drawImage(blurC, x, y, w, h, x, y, w, h); g.restore();
        return;
      }
      const size = Math.max(2, Math.round(bs));
      const d = g.getImageData(x, y, w, h), a = d.data, src = new Uint8ClampedArray(a);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const sx = Math.floor(xx / size) * size, sy = Math.floor(yy / size) * size;
        const si = (sy * w + sx) * 4, di = (yy * w + xx) * 4;
        a[di] = src[si]; a[di + 1] = src[si + 1]; a[di + 2] = src[si + 2]; a[di + 3] = src[si + 3];
      }
      g.putImageData(d, x, y);
    }

    function paint(g, list, bs, m, col) {
      let blurC = null;
      if (m === 'blur') {
        blurC = canvas(g.canvas.width, g.canvas.height);
        const bg = blurC.getContext('2d');
        bg.filter = `blur(${Math.max(3, Math.round(bs * 0.75))}px)`;
        bg.drawImage(g.canvas, 0, 0);
      }
      list.forEach(r => applyFx(g, r, bs, m, col, blurC));
    }

    function draw() {
      if (!im) return;
      c.width = dispW; c.height = dispH;
      ctx.clearRect(0, 0, dispW, dispH);
      ctx.drawImage(im, 0, 0, dispW, dispH);
      const scaled = rects.concat(drag ? [drag] : []).map(r =>
        ({ x: r.x * scale, y: r.y * scale, w: r.w * scale, h: r.h * scale }));
      paint(ctx, scaled, Math.max(2, Math.round(block() * scale)), mode(), color());
      if (showFrames()) {
        ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(195,64,47,.95)'; ctx.fillStyle = 'rgba(195,64,47,.10)';
        scaled.forEach(r => { ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeRect(r.x, r.y, r.w, r.h); });
        ctx.restore();
      }
      empty.hidden = true;
    }

    function scheduleDraw() {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; draw(); });
    }

    function updateUI() {
      const n = rects.length;
      $('#rrUndo', root).disabled = n === 0;
      $('#rrClear', root).disabled = n === 0;
      $('#rrRun', root).disabled = !im;
      info.style.display = im ? 'block' : 'none';
      if (im) info.textContent = `${srcFile.name} · ${im.width} × ${im.height} · ${fmtSize(srcFile.size)} · 已框选 ${n} 块区域`;
    }

    function pos(e) {
      const r = c.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (c.width / (r.width || c.width)),
        y: (e.clientY - r.top) * (c.height / (r.height || c.height))
      };
    }
    function norm(p0, p1) {
      const ax = clamp(p0.x / scale, 0, im.width), ay = clamp(p0.y / scale, 0, im.height);
      const bx = clamp(p1.x / scale, 0, im.width), by = clamp(p1.y / scale, 0, im.height);
      return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
    }

    c.addEventListener('pointerdown', e => {
      if (!im) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      dragStart = pos(e); drag = norm(dragStart, dragStart);
      draw();
    });
    c.addEventListener('pointermove', e => {
      if (!dragStart || !im) return;
      drag = norm(dragStart, pos(e));
      scheduleDraw();
    });
    const finish = e => {
      if (!dragStart || !im) return;
      const r = norm(dragStart, pos(e));
      if (r.w >= 4 && r.h >= 4) rects.push(r);
      drag = null; dragStart = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      draw(); updateUI();
    };
    c.addEventListener('pointerup', finish);
    c.addEventListener('pointercancel', () => {
      drag = null; dragStart = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      draw(); updateUI();
    });

    dropzone($('#rrZone', root), {
      label: '选择图片', accept: 'image/*',
      title: '点击选择图片，或把图片拖到这里',
      hint: '图片只在浏览器本地处理，不会上传',
      onFile: async (f, infoEl) => {
        try {
          const loaded = await loadImage(await readData(f));
          im = loaded; srcFile = f; rects = []; drag = null; dragStart = null;
          dispW = Math.min(MAXW, im.width);
          scale = dispW / im.width;
          dispH = Math.max(1, Math.round(im.height * scale));
          infoEl.innerHTML = `<div class="notice">已选择 ${esc(f.name)} · ${fmtSize(f.size)}</div>`;
          draw(); updateUI();
        } catch (err) {
          infoEl.innerHTML = '<div class="notice error">图片读取失败：' + esc((err && err.message) || String(err)) + '</div>';
        }
      }
    });

    $('#rrBlock', root).oninput = e => { $('#rrBlockOut', root).textContent = e.target.value + ' px'; scheduleDraw(); };
    if (!isPixelate) {
      $('#rrMode', root).onchange = scheduleDraw;
      $('#rrColor', root).oninput = scheduleDraw;
    }
    $('#rrShow', root).onchange = scheduleDraw;
    $('#rrUndo', root).onclick = () => { rects.pop(); draw(); updateUI(); };
    $('#rrClear', root).onclick = () => { rects = []; draw(); updateUI(); };
    $('#rrRun', root).onclick = async () => {
      if (!im) return T('请先选择图片');
      if (!rects.length) return T('请先在图片上框选要打码的区域');
      try {
        const out = canvas(im.width, im.height), g = out.getContext('2d', { willReadFrequently: true });
        g.drawImage(im, 0, 0);
        paint(g, rects, block(), mode(), color());
        const blob = await new Promise(res => out.toBlob(res, 'image/png'));
        if (!blob) throw new Error('图片导出失败');
        download(blob, (isPixelate ? 'mosaic_' : 'redact_') + Date.now() + '.png');
        T('已生成并下载打码图片');
      } catch (err) { T('处理失败：' + ((err && err.message) || err)); }
    };
  }

  // ---------- 生成器 ----------
  // 国内新媒体平台常用尺寸（宽 × 高），供封面/配图类生成器使用
  const SOCIAL_SIZES = {
    'xiaohongshu-cover-image': [1080, 1440], 'xiaohongshu-vertical-image': [1080, 1920],
    'weibo-post-image': [1200, 800], 'weibo-cover-image': [1920, 640],
    'douyin-cover-image': [1080, 1440], 'douyin-banner-image': [1125, 633],
    'bilibili-cover-image': [1146, 717], 'bilibili-banner-image': [2560, 400],
    'og-image-maker': [1200, 630], 'social-image-maker': [1200, 630], 'profile-picture-maker': [512, 512]
  };
  const SOCIAL_PRESETS = [
    ['小红书封面 1080×1440', 1080, 1440], ['小红书竖版长图 1080×1920', 1080, 1920],
    ['微博配图 1200×800', 1200, 800], ['微博主页封面 1920×640', 1920, 640],
    ['抖音视频封面 1080×1440', 1080, 1440], ['抖音主页背景 1125×633', 1125, 633],
    ['哔哩哔哩视频封面 1146×717', 1146, 717], ['哔哩哔哩空间头图 2560×400', 2560, 400],
    ['微信视频号封面 1080×1260', 1080, 1260], ['微信公众号首图 900×383', 900, 383],
    ['快手视频封面 1080×1440', 1080, 1440], ['知乎专栏封面 1200×675', 1200, 675],
    ['通用链接预览图 1200×630', 1200, 630]
  ];
  const SOCIAL_IMAGE_SET = new Set([...Object.keys(SOCIAL_SIZES), 'social-image-resizer']);
  const GEN_SET = new Set(['qr-generator','vcard-qr','barcode-generator','placeholder-image','mock-data-generator','mock-json','mock-csv','code-to-image','favicon-generator','text-favicon','image-to-ico','app-icon-generator','sprite-sheet-generator','gif-maker','gif-maker-media','amount-in-words', ...SOCIAL_IMAGE_SET]);
  function renderGenerator(s, root) {
    if (['qr-generator', 'vcard-qr'].includes(s)) {
      root.innerHTML = `<div class="grid-2">
        <div><div class="field"><label>${s === 'vcard-qr' ? '名片信息（每行一项）' : '二维码内容'}</label><textarea id="qrText" class="small" placeholder="${s === 'vcard-qr' ? '姓名：张三\n电话：13800000000\n邮箱：zhang@example.com' : 'https://example.com'}"></textarea></div>
          <div class="field-row"><label>前景 <input type="color" id="qrFg" value="#20252b"></label><label>背景 <input type="color" id="qrBg" value="#ffffff"></label><label>尺寸 <select id="qrSize" style="width:auto"><option>256</option><option selected>512</option><option>1024</option></select></label></div>
          <div class="toolbar"><button class="btn btn-primary" id="qrRun">生成二维码</button><button class="btn" id="qrPng">下载 PNG</button><button class="btn" id="qrSvg">下载 SVG</button></div>
        </div><div class="field"><label>预览</label><div class="preview-box" id="qrPrev"></div></div></div>`;
      const run = () => {
        const v = $('#qrText', root).value || '方寸工坊';
        if (!window.QRCode) { $('#qrPrev', root).innerHTML = '<div class="notice error">二维码模块尚未加载</div>'; return; }
        const size = +$('#qrSize', root).value, fg = $('#qrFg', root).value, bg = $('#qrBg', root).value;
        const cv = canvas(size, size);
        QRCode.toCanvas(cv, v, { width: size, margin: 1, color: { dark: fg, light: bg }, errorCorrectionLevel: 'M' }).then(() => {
          $('#qrPrev', root).innerHTML = ''; $('#qrPrev', root).appendChild(cv);
        }).catch(e => { $('#qrPrev', root).innerHTML = '<div class="notice error">生成失败：' + esc(e.message) + '</div>'; });
      };
      $('#qrRun', root).onclick = run;
      $('#qrPng', root).onclick = () => { const im = $('#qrPrev canvas', root); if (im) im.toBlob(b => download(b, 'qrcode.png')); };
      $('#qrSvg', root).onclick = () => { const v = $('#qrText', root).value || '方寸工坊'; if (window.QRCode) QRCode.toString(v, { type: 'svg', color: { dark: $('#qrFg', root).value, light: $('#qrBg', root).value } }).then(svg => downloadText(svg, 'qrcode.svg', 'image/svg+xml')); };
      setTimeout(run, 60); return;
    }
    if (['placeholder-image', 'code-to-image', 'favicon-generator', 'text-favicon', 'image-to-ico', 'app-icon-generator', 'sprite-sheet-generator', 'gif-maker', 'gif-maker-media'].includes(s) || SOCIAL_IMAGE_SET.has(s)) {
      const def = SOCIAL_SIZES[s] || [800, 600];
      root.innerHTML = `
        <div class="grid-2">
          <div>
            ${(s === 'social-image-maker' || s === 'social-image-resizer') ? `<div class="field"><label>平台尺寸预设</label><select id="gPreset">${SOCIAL_PRESETS.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join('')}</select></div>` : ''}
            <div class="field-row"><label>宽 <input type="number" id="gW" value="${def[0]}" style="width:100px"></label><label>高 <input type="number" id="gH" value="${def[1]}" style="width:100px"></label></div>
            <div class="field"><label>标题</label><input type="text" id="gTitle" value="方寸工坊"></div>
            <div class="field"><label>副标题</label><input type="text" id="gSub" value="浏览器本地工具 · 文件不上传"></div>
            <div class="field-row"><label>背景 <input type="color" id="gBg" value="#20252b"></label><label>文字 <input type="color" id="gFg" value="#ffffff"></label><label>强调 <input type="color" id="gAcc" value="#c3402f"></label></div>
            ${s === 'code-to-image' ? '<div class="field"><label>代码</label><textarea id="gCode" class="small">const hello = "方寸工坊";\nconsole.log(hello);</textarea></div>' : ''}
            <div class="toolbar"><button class="btn btn-primary" id="gRun">生成预览</button><button class="btn" id="gDl">下载 PNG</button></div>
          </div>
          <div class="field"><label>预览</label><div class="preview-box" id="gPrev"></div></div>
        </div>`;
      const run = () => {
        const w = Math.max(64, +$('#gW', root).value), h = Math.max(64, +$('#gH', root).value);
        const c = canvas(w, h), x = c.getContext('2d');
        x.fillStyle = $('#gBg', root).value; x.fillRect(0, 0, w, h);
        x.fillStyle = $('#gAcc', root).value; x.fillRect(0, h * .28, w, 8);
        if (s === 'code-to-image') {
          x.fillStyle = '#181d22'; x.fillRect(0, 0, w, h);
          x.fillStyle = '#66c2b8'; x.fillRect(0, 0, w, 48);
          ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(26 + i * 24, 24, 7, 0, 7); x.fill(); });
          x.fillStyle = '#e6e6e6'; x.font = `${Math.max(14, w / 42)}px Consolas,monospace`;
          ($('#gCode', root).value || '').split('\n').forEach((l, i) => x.fillText(l, 40, 100 + i * 34));
        } else if (s === 'placeholder-image') {
          x.strokeStyle = $('#gAcc', root).value + '55'; x.lineWidth = 1;
          for (let i = 0; i < w; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
          for (let i = 0; i < h; i += 40) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
          x.fillStyle = $('#gFg', root).value; x.textAlign = 'center'; x.font = `bold ${Math.max(20, w / 12)}px sans-serif`;
          x.fillText(`${w} × ${h}`, w / 2, h / 2);
        } else {
          x.fillStyle = $('#gFg', root).value; x.textAlign = 'center';
          x.font = `bold ${Math.max(22, w / 13)}px "PingFang SC",sans-serif`;
          x.fillText($('#gTitle', root).value || '方寸工坊', w / 2, h * .46);
          x.font = `${Math.max(12, w / 32)}px "PingFang SC",sans-serif`; x.globalAlpha = .75;
          x.fillText($('#gSub', root).value || '', w / 2, h * .6); x.globalAlpha = 1;
        }
        const box = $('#gPrev', root); box.innerHTML = ''; c.style.maxWidth = '100%'; c.style.maxHeight = '360px'; box.appendChild(c);
      };
      const presetSel = $('#gPreset', root);
      if (presetSel) presetSel.onchange = () => { const p = SOCIAL_PRESETS[+presetSel.value]; if (p) { $('#gW', root).value = p[1]; $('#gH', root).value = p[2]; run(); } };
      $('#gRun', root).onclick = run;
      $('#gDl', root).onclick = () => { const c = $('#gPrev canvas', root); if (c) c.toBlob(b => download(b, s + '.png')); };
      setTimeout(run, 60); return;
    }
    if (['mock-data-generator', 'mock-json', 'mock-csv'].includes(s)) {
      root.innerHTML = `<div class="field-row"><label>数量 <input type="number" id="mockN" value="20" style="width:90px"></label><label>格式 <select id="mockFmt" style="width:auto"><option>json</option><option>csv</option><option>sql</option></select></label><button class="btn btn-primary" id="mockRun">生成</button><button class="btn" id="mockDl">下载</button></div>
        <div class="result"><pre id="mockOut"></pre></div>`;
      const run = () => {
        const n = Math.min(1000, Math.max(1, +$('#mockN', root).value)), cities = ['北京', '上海', '广州', '深圳', '杭州', '成都'], names = ['张三', '李四', '王五', '赵六', '陈七', '刘八'];
        const rows = Array.from({ length: n }, (_, i) => ({ id: i + 1, name: names[i % names.length], email: `user${i + 1}@example.com`, city: cities[i % cities.length], amount: Math.round(Math.random() * 10000) / 100, active: Math.random() > .3 }));
        const f = $('#mockFmt', root).value;
        $('#mockOut', root).textContent = f === 'json' ? JSON.stringify(rows, null, 2) : f === 'csv' ? toCsv([Object.keys(rows[0]), ...rows.map(r => Object.values(r))]) : rows.map(r => `INSERT INTO users VALUES (${r.id}, '${r.name}', '${r.email}', '${r.city}', ${r.amount}, ${r.active});`).join('\n');
      };
      $('#mockRun', root).onclick = run; $('#mockDl', root).onclick = () => downloadText($('#mockOut', root).textContent, 'mock.' + $('#mockFmt', root).value);
      setTimeout(run, 60); return;
    }
    if (s === 'amount-in-words') {
      root.innerHTML = `<div class="field"><label>金额（元）</label><input type="text" id="amt" value="12345.67"></div><div class="toolbar"><button class="btn btn-primary" id="amtRun">转换</button></div><div class="result"><pre id="amtOut"></pre></div>`;
      $('#amtRun', root).onclick = () => {
        const n = Number($('#amt', root).value);
        const digits = '零壹贰叁肆伍陆柒捌玖', units = ['', '拾', '佰', '仟'], big = ['', '万', '亿', '兆'];
        const int = Math.floor(Math.abs(n)), dec = Math.round((Math.abs(n) - int) * 100);
        let s1 = '';
        String(int).split('').reverse().forEach((d, i) => { const g = Math.floor(i / 4); s1 = (d === '0' ? '零' : digits[d] + units[i % 4]) + (i % 4 === 0 ? big[g] : '') + s1; });
        s1 = s1.replace(/零+/g, '零').replace(/零(万|亿)/g, '$1').replace(/^壹拾/, '拾') || '零';
        $('#amtOut', root).textContent = (n < 0 ? '负' : '') + s1 + '元' + (dec ? (dec >= 10 ? digits[Math.floor(dec / 10)] + '拾' : '') + (dec % 10 ? digits[dec % 10] : '零') + '分' : '整');
      };
      $('#amtRun', root).click(); return;
    }
    renderFallback({ slug: s, name: s, desc: '' }, root);
  }

  // ---------- 文件 ----------
  const FILE_SET = new Set(['zip-tool','zip-create','file-inspector','file-type-detector','file-size-analyzer','batch-rename','duplicate-files','file-compare','folder-inspector','zip-browser','hex-viewer','encrypt-file','decrypt-file']);
  const SIGS = { '89504e47': 'PNG 图片', 'ffd8ffe0': 'JPEG 图片', '47494638': 'GIF 图片', '25504446': 'PDF 文档', '504b0304': 'ZIP / Office 文档', '7f454c46': 'ELF 可执行文件', '4d5a': 'Windows 可执行文件', '1f8b': 'GZIP 压缩', '52494646': 'RIFF 音视频' };
  function detectSig(buf) { const a = new Uint8Array(buf.slice(0, 8)); const h = toHex(a); return Object.entries(SIGS).find(([k]) => h.startsWith(k))?.[1] || '未知格式'; }
  function renderFile(s, root) {
    if (s === 'encrypt-file' || s === 'decrypt-file') {
      root.innerHTML = `<div id="encZone"></div><div class="field"><label>密码</label><input type="password" id="encPwd" placeholder="记住这个密码，解密时需要"></div>
        <div class="toolbar"><button class="btn btn-primary" id="encRun" disabled>${s === 'encrypt-file' ? '加密并下载' : '解密并下载'}</button></div>
        <div class="result"><pre id="encOut">${s === 'encrypt-file' ? '加密使用 AES-256-GCM，密钥由密码派生，全程在本机完成。' : ''}</pre></div>`;
      let file = null;
      dropzone($('#encZone', root), { label: '选择文件', onFile: (f, info) => { file = f; $('#encRun', root).disabled = false; info.innerHTML = `<div class="notice">${esc(f.name)} · ${fmtSize(f.size)}</div>`; } });
      $('#encRun', root).onclick = async () => {
        const pwd = $('#encPwd', root).value; if (!pwd || !file) return T('请选择文件并输入密码');
        try {
          const buf = await readBuf(file);
          const km = await crypto.subtle.importKey('raw', bytes(pwd), 'PBKDF2', false, ['deriveKey']);
          const salt = rand(16);
          const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
          const iv = rand(12);
          let data;
          if (s === 'encrypt-file') { data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf)); const out = new Uint8Array(16 + 12 + data.length); out.set(salt, 0); out.set(iv, 16); out.set(data, 28); download(new Blob([out]), file.name + '.enc'); }
          else { const a = new Uint8Array(buf); const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(16, 28) }, key, a.slice(28)); download(new Blob([out]), file.name.replace(/\.enc$/, '') || 'decrypted.bin'); }
          $('#encOut', root).textContent = '操作完成';
        } catch (e) { $('#encOut', root).textContent = '失败：' + e.message + '（密码错误或文件不是本工具加密的）'; }
      };
      return;
    }
    if (s === 'zip-tool' || s === 'zip-browser' || s === 'zip-create') {
      root.innerHTML = `<div id="zipZone"></div><div id="zipResult" class="result"></div>`;
      dropzone($('#zipZone', root), { label: '选择 ZIP', multiple: s === 'zip-create', accept: s === 'zip-create' ? '' : '.zip', onFile: async (files, info) => {
        if (!window.JSZip) { info.innerHTML = '<div class="notice error">ZIP 模块尚未加载</div>'; return; }
        const list = Array.isArray(files) ? files : [files];
        if (s === 'zip-create') {
          const z = new JSZip();
          list.forEach(f => z.file(f.name, f));
          const b = await z.generateAsync({ type: 'blob' }); download(b, 'files.zip'); info.innerHTML = '<div class="notice">已打包 ' + list.length + ' 个文件</div>'; return;
        }
        const z = await JSZip.loadAsync(await readBuf(list[0]));
        const entries = Object.values(z.files);
        info.innerHTML = `<div class="notice">${list[0].name} · ${entries.length} 个条目</div>`;
        $('#zipResult', root).innerHTML = `<div class="table-wrap"><table><thead><tr><th>名称</th><th>大小</th><th>类型</th><th>操作</th></tr></thead><tbody>${entries.map((e, i) => `<tr><td>${esc(e.name)}</td><td>${fmtSize(e._data?.uncompressedSize || 0)}</td><td>${e.dir ? '文件夹' : '文件'}</td><td>${e.dir ? '' : `<button class="btn btn-sm" data-zi="${i}">下载</button>`}</td></tr>`).join('')}</tbody></table></div>`;
        $$('[data-zi]', root).forEach(b => b.onclick = async () => {
          const e = entries[+b.dataset.zi]; const blob = await e.async('blob'); download(blob, e.name.split('/').pop());
        });
      }});
      return;
    }
    root.innerHTML = `<div id="fileZone"></div><div class="result"><pre id="fileOut">选择文件后显示结果</pre></div>`;
    dropzone($('#fileZone', root), { label: '选择文件', multiple: ['duplicate-files', 'file-compare', 'folder-inspector', 'file-size-analyzer'].includes(s), onFile: async (files, info) => {
      const list = Array.isArray(files) ? files : [files];
      const out = [];
      if (s === 'file-inspector' || s === 'file-type-detector') {
        for (const f of list) { const b = await readBuf(f); out.push(`${f.name}\n  大小：${fmtSize(f.size)}\n  类型：${f.type || '未知'}\n  签名识别：${detectSig(b)}\n  前 32 字节：${toHex(new Uint8Array(b.slice(0, 32)))}`); }
      } else if (s === 'hex-viewer') {
        const b = new Uint8Array(await readBuf(list[0]));
        for (let i = 0; i < Math.min(b.length, 8192); i += 16) {
          const chunk = b.slice(i, i + 16);
          out.push(`${i.toString(16).padStart(8, '0')}  ${Array.from(chunk).map(x => x.toString(16).padStart(2, '0')).join(' ').padEnd(47)}  ${Array.from(chunk).map(x => x >= 32 && x < 127 ? String.fromCharCode(x) : '.').join('')}`);
        }
      } else if (s === 'file-compare') {
        if (list.length < 2) { out.push('请选择两个文件'); }
        else { const [a, b] = await Promise.all(list.slice(0, 2).map(readBuf)); const x = new Uint8Array(a), y = new Uint8Array(b); let diff = x.length === y.length ? 0 : 1; for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) diff++; out.push(diff ? `文件不同：发现 ${diff} 处差异` : '✓ 两个文件逐字节完全相同'); }
      } else if (s === 'duplicate-files' || s === 'file-size-analyzer' || s === 'folder-inspector') {
        const seen = new Map();
        for (const f of list) { const h = await sha(await readBuf(f), 'SHA-256'); const k = h + ':' + f.size; seen.set(k, [...(seen.get(k) || []), f.name]); }
        const groups = [...seen.values()].filter(g => g.length > 1);
        out.push(`文件数：${list.length}\n总大小：${fmtSize(list.reduce((a, b) => a + b.size, 0))}\n重复组：${groups.length}`);
        groups.forEach((g, i) => out.push(`组 ${i + 1}: ${g.join('、')}`));
        const byExt = {}; list.forEach(f => { const e = (f.name.match(/\.([^.]+)$/) || [, '无扩展名'])[1]; byExt[e] = (byExt[e] || 0) + 1; });
        out.push('\n按类型：\n' + Object.entries(byExt).map(([k, v]) => `${k}: ${v}`).join('\n'));
      } else if (s === 'batch-rename') {
        const prefix = prompt('文件名前缀', 'file_') || 'file_';
        list.forEach((f, i) => { const ext = (f.name.match(/\.[^.]+$/) || [''])[0]; out.push(`${f.name} → ${prefix}${String(i + 1).padStart(3, '0')}${ext}`); });
      }
      $('#fileOut', root).textContent = out.join('\n\n');
    }});
  }

  // ---------- PDF ----------
  const PDF_SET = new Set(['pdf-editor','pdf-studio','pdf-compress','pdf-viewer','pdf-merge','pdf-split','pdf-extract','pdf-delete-pages','pdf-reorder','pdf-rotate','pdf-duplicate','pdf-reverse','pdf-organizer','pdf-annotate','pdf-sign','pdf-to-images','pdf-to-text','pdf-inspector','pdf-remove-metadata','pdf-size-analyzer','pdf-watermark','pdf-page-numbers','pdf-images','pdf-screenshot','pdf-delete-blank','pdf-compare','pdf-redact','pdf-header-footer','pdf-add-date','pdf-bates','pdf-flatten','pdf-structure','pdf-page-counter','pdf-page-dimensions','pdf-version','pdf-fonts','pdf-attachments','pdf-color-space','pdf-to-html','pdf-presentation','pdf-to-webp','pdf-to-jpg','pdf-to-png','pdf-extract-odd-even','pdf-unlock','pdf-protect','pdf-change-password','pdf-restrict','pdf-n-up','pdf-booklet','pdf-crop','pdf-resize','pdf-margins','pdf-interleave','images-to-pdf','pdf-word-counter']);
  async function pdfDoc(file) { const b = await readBuf(file); return await PDFLib.PDFDocument.load(b); }
  function renderPdf(s, root) {
    if (!window.PDFLib) { root.innerHTML = '<div class="notice error">PDF 模块未加载，请检查 vendor 目录。</div>'; return; }
    const multi = ['pdf-merge', 'pdf-interleave', 'pdf-compare'].includes(s);
    const action = ['pdf-watermark', 'pdf-page-numbers', 'pdf-header-footer', 'pdf-add-date', 'pdf-bates', 'pdf-sign', 'pdf-annotate', 'pdf-redact'].includes(s);
    root.innerHTML = `
      ${action ? `<div class="field"><label>文字内容</label><input type="text" id="pdfText" value="${s === 'pdf-watermark' ? '方寸工坊' : s === 'pdf-page-numbers' ? '第 {n} 页' : '内部资料'}"></div>` : ''}
      ${['pdf-split', 'pdf-extract', 'pdf-delete-pages', 'pdf-delete-blank', 'pdf-extract-odd-even', 'pdf-n-up', 'pdf-interleave'].includes(s) ? `<div class="field"><label>页码范围（如 1-3,5，留空处理全部）</label><input type="text" id="pdfRange" placeholder="1-3,5"></div>` : ''}
      ${['pdf-rotate', 'pdf-resize', 'pdf-crop'].includes(s) ? `<div class="field"><label>参数</label><input type="text" id="pdfParam" value="${s === 'pdf-rotate' ? '90' : s === 'pdf-resize' ? 'A4' : '20'}"></div>` : ''}
      ${['pdf-protect', 'pdf-change-password', 'pdf-restrict'].includes(s) ? `<div class="field"><label>密码</label><input type="password" id="pdfPwd" value="123456"></div>` : ''}
      ${['pdf-to-images', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-webp', 'pdf-screenshot', 'pdf-images'].includes(s) ? `<div class="field"><label>分辨率 DPI</label><input type="number" id="pdfDpi" value="144"></div>` : ''}
      <div id="pdfZone"></div>
      <div class="toolbar"><button class="btn btn-primary" id="pdfRun" disabled>处理并下载</button><button class="btn" id="pdfInfo">查看文档信息</button></div>
      <div class="result"><pre id="pdfOut">选择 PDF 后点击处理。所有处理都在浏览器本地完成。</pre></div>`;
    let files = [];
    dropzone($('#pdfZone', root), { label: '选择 PDF', multiple: multi || s === 'images-to-pdf', accept: s === 'images-to-pdf' ? 'image/*' : '.pdf', onFile: (f, info) => {
      files = Array.isArray(f) ? f : [f];
      $('#pdfRun', root).disabled = false;
      info.innerHTML = `<div class="notice">已选择 ${files.length} 个文件：${files.map(x => esc(x.name)).join('、')}</div>`;
    }});
    const parseRange = (str, max) => {
      if (!str.trim()) return Array.from({ length: max }, (_, i) => i);
      const out = new Set();
      str.split(/[,，]/).forEach(p => { const [a, b] = p.split('-').map(x => parseInt(x)); if (!isNaN(a) && !isNaN(b)) for (let i = a; i <= b; i++) if (i >= 1 && i <= max) out.add(i - 1); else if (!isNaN(a) && a >= 1 && a <= max) out.add(a - 1); });
      return [...out].sort((a, b) => a - b);
    };
    const run = async () => {
      if (!files.length) return;
      const out = $('#pdfOut', root);
      try {
        if (s === 'images-to-pdf') {
          const doc = await PDFLib.PDFDocument.create();
          for (const f of files) { const im = await loadImage(await readData(f)); const arr = f.type === 'image/png' ? await doc.embedPng(await readBuf(f)) : await doc.embedJpg(await readBuf(f)); const page = doc.addPage([im.width, im.height]); page.drawImage(arr, { x: 0, y: 0, width: im.width, height: im.height }); }
          download(new Blob([await doc.save()], { type: 'application/pdf' }), 'images.pdf'); out.textContent = `已将 ${files.length} 张图片合成 PDF`; return;
        }
        const src = await pdfDoc(files[0]);
        const n = src.getPageCount();
        if (s === 'pdf-merge') {
          const merged = await PDFLib.PDFDocument.create();
          for (const f of files) { const d = await pdfDoc(f); const pages = await merged.copyPages(d, d.getPageIndices()); pages.forEach(p => merged.addPage(p)); }
          download(new Blob([await merged.save()], { type: 'application/pdf' }), 'merged.pdf'); out.textContent = `已合并 ${files.length} 个文档`; return;
        }
        if (['pdf-split', 'pdf-extract', 'pdf-delete-pages', 'pdf-delete-blank', 'pdf-extract-odd-even', 'pdf-reverse', 'pdf-duplicate', 'pdf-reorder', 'pdf-organizer'].includes(s)) {
          let idx = Array.from({ length: n }, (_, i) => i);
          const r = $('#pdfRange')?.value || '';
          if (s === 'pdf-extract') idx = parseRange(r, n);
          if (s === 'pdf-delete-pages' || s === 'pdf-delete-blank') idx = idx.filter(i => !parseRange(r, n).includes(i));
          if (s === 'pdf-split') idx = [0, ...idx];
          if (s === 'pdf-extract-odd-even') idx = idx.filter(i => (i % 2) === (r.includes('偶') ? 1 : 0));
          if (s === 'pdf-reverse') idx = idx.reverse();
          if (s === 'pdf-duplicate') idx = [...idx, ...idx];
          const nd = await PDFLib.PDFDocument.create();
          for (const i of idx) { const p = await nd.copyPages(src, [i]); nd.addPage(p[0]); }
          if (s === 'pdf-split') {
            for (let i = 1; i < nd.getPageCount(); i++) { const one = await PDFLib.PDFDocument.create(); const p = await one.copyPages(nd, [i]); one.addPage(p[0]); download(new Blob([await one.save()]), `page_${i}.pdf`); }
          } else download(new Blob([await nd.save()], { type: 'application/pdf' }), s + '.pdf');
          out.textContent = `处理完成，共 ${nd.getPageCount()} 页`; return;
        }
        if (s === 'pdf-rotate' || s === 'pdf-resize' || s === 'pdf-crop' || s === 'pdf-margins' || s === 'pdf-n-up' || s === 'pdf-booklet') {
          const p = $('#pdfParam')?.value || '90';
          if (s === 'pdf-rotate') { const deg = Number(p) || 90; src.getPages().forEach(pg => pg.setRotation(deg)); }
          else if (s === 'pdf-resize') { const map = { A4: [595, 842], A3: [842, 1191], A5: [420, 595], Letter: [612, 792], Legal: [612, 1008] }; const size = map[p.toUpperCase()] || [595, 842]; src.getPages().forEach(pg => pg.setSize(...size)); }
          else if (s === 'pdf-crop' || s === 'pdf-margins') { const m = Number(p) || 20; src.getPages().forEach(pg => { const { width, height } = pg.getSize(); pg.setCropBox(m, m, width - m, height - m); }); }
          download(new Blob([await src.save()], { type: 'application/pdf' }), s + '.pdf'); out.textContent = '处理完成'; return;
        }
        if (action) {
          const text = $('#pdfText')?.value || '方寸工坊';
          src.getPages().forEach((pg, i) => {
            const { width, height } = pg.getSize();
            if (s === 'pdf-watermark' || s === 'pdf-header-footer') { pg.drawText(s === 'pdf-watermark' ? text : `${files[0].name}  ${text}`, { x: width * .15, y: height * .5, size: 28, color: { type: 'RGB', red: .8, green: .2, blue: .15 }, opacity: .2, rotate: PDFLib.degrees(30) }); }
            else if (s === 'pdf-page-numbers' || s === 'pdf-bates' || s === 'pdf-add-date') { const v = s === 'pdf-page-numbers' ? text.replace('{n}', i + 1) : s === 'pdf-bates' ? `${text}-${String(i + 1).padStart(6, '0')}` : new Date().toLocaleDateString('zh-CN'); pg.drawText(v, { x: width / 2 - 40, y: 24, size: 11 }); }
            else if (s === 'pdf-annotate' || s === 'pdf-sign' || s === 'pdf-redact') { pg.drawRectangle({ x: 40, y: 40, width: 160, height: 44, borderColor: { type: 'RGB', red: .2, green: .4, blue: .4 }, borderWidth: 1 }); pg.drawText(text, { x: 48, y: 56, size: 14 }); }
          });
          download(new Blob([await src.save()], { type: 'application/pdf' }), s + '.pdf'); out.textContent = '已添加内容'; return;
        }
        if (['pdf-protect', 'pdf-protect', 'pdf-change-password', 'pdf-restrict'].includes(s)) {
          const pwd = $('#pdfPwd')?.value || '123456';
          const opt = { userPassword: pwd, ownerPassword: pwd, permissions: { printing: s !== 'pdf-restrict', modifying: s !== 'pdf-restrict', copying: s !== 'pdf-restrict', annotating: true } };
          download(new Blob([await src.save(opt)], { type: 'application/pdf' }), 'protected.pdf'); out.textContent = '已加密保存'; return;
        }
        if (s === 'pdf-unlock') {
          const pwd = prompt('输入 PDF 密码', '');
          if (pwd) { const d = await PDFLib.PDFDocument.load(await readBuf(files[0]), { password: pwd }); download(new Blob([await d.save()]), 'unlocked.pdf'); out.textContent = '已移除限制'; }
          return;
        }
        if (['pdf-to-images', 'pdf-to-jpg', 'pdf-to-png', 'pdf-to-webp', 'pdf-screenshot', 'pdf-images'].includes(s)) {
          if (!window.pdfjsLib) { out.textContent = '渲染模块未加载'; return; }
          const pdf = await pdfjsLib.getDocument({ data: await readBuf(files[0]) }).promise;
          const dpi = Number($('#pdfDpi')?.value || 144) / 72;
          const type = s === 'pdf-to-jpg' ? 'image/jpeg' : s === 'pdf-to-webp' ? 'image/webp' : 'image/png';
          for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
            const page = await pdf.getPage(i), vp = page.getViewport({ scale: dpi });
            const c = canvas(vp.width, vp.height);
            await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            c.toBlob(b => download(b, `page_${i}.${type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png'}`), type, .9);
          }
          out.textContent = `已导出 ${Math.min(pdf.numPages, 30)} 页图片`; return;
        }
        if (['pdf-to-text', 'pdf-word-counter', 'pdf-to-html', 'pdf-inspector', 'pdf-structure', 'pdf-page-counter', 'pdf-page-dimensions', 'pdf-version', 'pdf-fonts', 'pdf-size-analyzer', 'pdf-attachments', 'pdf-color-space', 'pdf-compress'].includes(s)) {
          if (!window.pdfjsLib) { out.textContent = '分析模块未加载'; return; }
          const pdf = await pdfjsLib.getDocument({ data: await readBuf(files[0]) }).promise;
          let text = '';
          const pages = [];
          for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i); const tc = await pg.getTextContent(); const t = tc.items.map(x => x.str).join(' '); text += `\n--- 第 ${i} 页 ---\n${t}`; pages.push({ i, size: pg.getViewport({ scale: 1 }).width + '×' + pg.getViewport({ scale: 1 }).height, chars: t.length }); }
          if (s === 'pdf-to-text') out.textContent = text.trim();
          else if (s === 'pdf-word-counter') out.textContent = `字符：${text.length}\n词语：${(text.match(/[\u4e00-\u9fa5]+|[A-Za-z]+/g) || []).length}\n页数：${pdf.numPages}`;
          else if (s === 'pdf-to-html') out.textContent = `<!doctype html><html><head><meta charset="utf-8"><title>PDF 内容</title></head><body><h1>${esc(files[0].name)}</h1>${pages.map(p => `<section><h2>第 ${p.i} 页</h2><p>${esc(text.split(`--- 第 ${p.i} 页 ---`)[1] || '')}</p></section>`).join('')}</body></html>`;
          else out.textContent = `文件：${files[0].name}\n页数：${pdf.numPages}\n大小：${fmtSize(files[0].size)}\n页面尺寸：${pages.slice(0, 5).map(p => `第${p.i}页 ${p.size}`).join('\n')}\n文字量：${text.length} 字符\n版本：PDF ${pdf._pdfInfo?.format || '—'}`;
          return;
        }
        download(new Blob([await src.save()], { type: 'application/pdf' }), s + '.pdf');
        out.textContent = '处理完成（基础实现）';
      } catch (e) { out.textContent = '处理失败：' + e.message; }
    };
    $('#pdfRun', root).onclick = run;
    $('#pdfInfo', root).onclick = async () => { if (!files.length) return T('请先选择 PDF'); $('#pdfRun', root).click(); };
  }

  // ---------- 音视频 ----------
  const MEDIA_SET = new Set(['audio-inspector','waveform-viewer','audio-trimmer','video-inspector','video-frames','video-thumbnails','video-to-gif','gif-frames','audio-spectrogram','extract-audio','audio-volume','audio-fade','video-trim','video-crop','video-compress','video-resize','mute-video','gif-maker','screen-recorder','webcam-recorder','voice-recorder','webcam-photo','audio-speed','audio-tempo','audio-pitch','reverse-audio','normalize-audio','remove-silence','stereo-to-mono','audio-converter','audio-joiner','tone-generator','noise-generator','frequency-sweep','binaural-beats','dtmf-generator','metronome','video-rotate','video-speed','video-converter']);
  function wavBlob(buf) {
    const ch = buf.numberOfChannels, len = buf.length, rate = buf.sampleRate, bytes = 44 + len * ch * 2;
    const ab = new ArrayBuffer(bytes), v = new DataView(ab);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, bytes - 8, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, len * ch * 2, true);
    const data = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
    let o = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([ab], { type: 'audio/wav' });
  }
  function canvasWave(root, buf, color = '#c3402f') {
    const c = canvas(800, 200), x = c.getContext('2d'), d = buf.getChannelData(0);
    x.fillStyle = '#f6f4ef'; x.fillRect(0, 0, 800, 200); x.strokeStyle = color; x.lineWidth = 1; x.beginPath();
    const step = Math.max(1, Math.floor(d.length / 800));
    for (let i = 0; i < 800; i++) { let mn = 1, mx = -1; for (let j = 0; j < step; j++) { const v = d[i * step + j] || 0; mn = Math.min(mn, v); mx = Math.max(mx, v); } x.moveTo(i, 100 - mx * 90); x.lineTo(i, 100 - mn * 90); }
    x.stroke(); const box = $('#mediaPrev', root); box.innerHTML = ''; c.style.maxWidth = '100%'; box.appendChild(c);
  }
  function renderMedia(s, root) {
    const isVideo = s.startsWith('video-') || ['extract-audio', 'mute-video', 'video-to-gif', 'screen-recorder', 'webcam-recorder'].includes(s);
    const isGen = ['tone-generator', 'noise-generator', 'frequency-sweep', 'binaural-beats', 'dtmf-generator', 'metronome'].includes(s);
    const isCapture = ['screen-recorder', 'webcam-recorder', 'voice-recorder', 'webcam-photo'].includes(s);
    if (isCapture) {
      const mode = s;
      root.innerHTML = `<div class="field-row"><button class="btn btn-primary" id="capStart">开始${mode === 'webcam-photo' ? '拍照' : '录制'}</button><button class="btn" id="capStop" disabled>停止${mode === 'webcam-photo' ? '' : '并下载'}</button></div>
        <div class="notice">${mode === 'screen-recorder' ? '浏览器会弹出共享选择框，请选择屏幕、窗口或标签页。' : '需要允许浏览器访问摄像头 / 麦克风。'}</div>
        <div class="preview-box" id="capPrev" style="min-height:300px"><span style="color:var(--muted);font-size:13px">等待开始…</span></div>
        <div id="capInfo" class="result"></div>`;
      let stream, rec, chunks = [];
      $('#capStart', root).onclick = async () => {
        try {
          if (mode === 'screen-recorder') stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          else if (mode === 'webcam-photo') stream = await navigator.mediaDevices.getUserMedia({ video: true });
          else if (mode === 'voice-recorder') stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          else stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          const box = $('#capPrev', root); box.innerHTML = '';
          if (mode === 'webcam-photo') { const v = document.createElement('video'); v.autoplay = true; v.srcObject = stream; v.style.maxWidth = '100%'; box.appendChild(v); }
          else { const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.srcObject = stream; v.style.maxWidth = '100%'; box.appendChild(v);
            rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
            rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
            rec.onstop = () => { const type = mode === 'voice-recorder' ? 'audio/webm' : 'video/webm'; download(new Blob(chunks, { type }), (mode === 'voice-recorder' ? 'recording.webm' : 'recording.webm')); $('#capInfo', root).textContent = '录制完成，已下载'; };
            rec.start();
          }
          $('#capStart', root).disabled = true; $('#capStop', root).disabled = false;
        } catch (e) { $('#capInfo', root).textContent = '无法开始：' + e.message; }
      };
      $('#capStop', root).onclick = () => {
        if (mode === 'webcam-photo') { const v = $('#capPrev video', root); const c = canvas(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0); c.toBlob(b => download(b, 'photo.png')); $('#capInfo', root).textContent = '照片已下载'; }
        else if (rec) rec.stop();
        stream?.getTracks().forEach(t => t.stop());
        $('#capStart', root).disabled = false; $('#capStop', root).disabled = true;
      };
      return;
    }
    if (isGen) {
      root.innerHTML = `<div class="field-row">
        <label>频率 <input type="number" id="gFreq" value="440" style="width:90px"></label>
        <label>时长（秒） <input type="number" id="gDur" value="5" style="width:80px"></label>
        <label>波形 <select id="gWave" style="width:auto"><option value="sine">正弦</option><option value="square">方波</option><option value="saw">锯齿</option><option value="triangle">三角</option><option value="noise">噪声</option></select></label>
        <label>音量 <input type="range" id="gVol" min="0" max="100" value="30"></label>
        <button class="btn btn-primary" id="gPlay">播放</button><button class="btn" id="gDl">下载 WAV</button>
      </div><div class="result"><pre id="gInfo">生成音频只使用 Web Audio API，不上传任何数据。</pre></div><div id="mediaPrev" class="preview-box"></div>`;
      let ctx, lastBuf;
      const build = async () => {
        const rate = 44100, dur = Math.min(60, +$('#gDur', root).value || 5), n = rate * dur;
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const b = ctx.createBuffer(2, n, rate), f = +$('#gFreq', root).value || 440, wave = $('#gWave', root).value, vol = +$('#gVol', root).value / 100;
        for (let c = 0; c < 2; c++) { const d = b.getChannelData(c);
          for (let i = 0; i < n; i++) { const t = i / rate; let v;
            if (wave === 'noise') v = Math.random() * 2 - 1;
            else if (s === 'frequency-sweep') { const ff = f + (i / n) * 4000; v = Math.sin(2 * Math.PI * ff * t); }
            else if (s === 'binaural-beats') v = Math.sin(2 * Math.PI * (f + (c ? 4 : 0)) * t);
            else if (s === 'dtmf-generator') { const pair = [[697, 1209], [697, 1336], [697, 1477], [770, 1209], [770, 1336], [770, 1477], [852, 1209], [852, 1336], [852, 1477], [941, 1336], [941, 1209], [941, 1477]]; const p = pair[Math.floor(t * 2) % pair.length]; v = (Math.sin(2 * Math.PI * p[0] * t) + Math.sin(2 * Math.PI * p[1] * t)) / 2; }
            else if (s === 'metronome') v = (t % (60 / 120)) < .01 ? Math.sin(2 * Math.PI * 1000 * t) : 0;
            else if (wave === 'square') v = Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1;
            else if (wave === 'saw') v = 2 * ((t * f) % 1) - 1;
            else if (wave === 'triangle') v = 2 * Math.abs(2 * ((t * f) % 1) - 1) - 1;
            else v = Math.sin(2 * Math.PI * f * t);
            d[i] = v * vol;
          }
        }
        lastBuf = b; canvasWave(root, b); return b;
      };
      $('#gPlay', root).onclick = async () => { const b = await build(); const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(); };
      $('#gDl', root).onclick = async () => { const b = lastBuf || await build(); download(wavBlob(b), s + '.wav'); };
      setTimeout(build, 60); return;
    }
    const audioOps = ['audio-inspector','waveform-viewer','audio-trimmer','audio-volume','audio-fade','audio-speed','audio-tempo','audio-pitch','reverse-audio','normalize-audio','remove-silence','stereo-to-mono','audio-converter','audio-joiner','audio-spectrogram','extract-audio'];
    const isAudio = audioOps.includes(s);
    root.innerHTML = `
      <div id="mediaZone"></div>
      ${['audio-trimmer'].includes(s) ? '<div class="field-row"><label>开始（秒） <input type="number" id="mStart" value="0" style="width:80px"></label><label>结束（秒） <input type="number" id="mEnd" value="10" style="width:80px"></label></div>' : ''}
      ${['audio-volume', 'audio-fade', 'audio-speed', 'audio-pitch', 'audio-tempo'].includes(s) ? '<div class="field"><label>参数 <input type="number" id="mParam" value="1.5" step="0.1"></label></div>' : ''}
      ${['video-frames', 'video-thumbnails'].includes(s) ? '<div class="field"><label>间隔（秒） <input type="number" id="mInterval" value="2" style="width:80px"></label></div>' : ''}
      <div class="toolbar"><button class="btn btn-primary" id="mRun" disabled>处理</button><button class="btn" id="mDl" disabled>下载结果</button></div>
      <div class="preview-box" id="mediaPrev"><span style="font-size:13px;color:var(--muted)">选择文件后显示预览</span></div>
      <div class="result"><pre id="mediaInfo"></pre></div>`;
    let files = [], result = null, ctx;
    dropzone($('#mediaZone', root), { label: '选择文件', multiple: s === 'audio-joiner', accept: isAudio ? 'audio/*' : 'video/*', onFile: async (f, info) => {
      files = Array.isArray(f) ? f : [f]; $('#mRun', root).disabled = false;
      info.innerHTML = `<div class="notice">${files.map(x => esc(x.name)).join('、')} · ${fmtSize(files.reduce((a, b) => a + b.size, 0))}</div>`;
      if (!isAudio) { const v = document.createElement('video'); v.src = URL.createObjectURL(files[0]); v.controls = true; v.style.maxWidth = '100%'; const box = $('#mediaPrev', root); box.innerHTML = ''; box.appendChild(v); }
    }});
    const run = async () => {
      if (!files.length) return;
      const info = $('#mediaInfo', root);
      try {
        if (!isAudio) {
          const v = $('#mediaPrev video', root);
          if (!v) return;
          await new Promise(r => { if (v.readyState >= 1) r(); else v.onloadedmetadata = r; });
          if (s === 'video-inspector') { info.textContent = `时长：${v.duration.toFixed(2)} 秒\n分辨率：${v.videoWidth} × ${v.videoHeight}\n文件大小：${fmtSize(files[0].size)}\n类型：${files[0].type}`; return; }
          if (s === 'video-frames' || s === 'video-thumbnails' || s === 'video-to-gif') {
            const interval = Math.max(.2, +$('#mInterval')?.value || 2), c = canvas(v.videoWidth, v.videoHeight), x = c.getContext('2d');
            const shots = [];
            for (let t = 0; t < Math.min(v.duration, 60); t += interval) {
              v.currentTime = t; await new Promise(r => { v.onseeked = r; });
              x.drawImage(v, 0, 0, c.width, c.height);
              shots.push(await new Promise(r => c.toBlob(r, 'image/jpeg', .85)));
            }
            shots.forEach((b, i) => download(b, `frame_${i + 1}.jpg`));
            info.textContent = `已提取 ${shots.length} 帧`;
            const box = $('#mediaPrev', root); box.innerHTML = ''; shots.slice(0, 12).forEach(b => { const im = new Image(); im.src = URL.createObjectURL(b); im.style.cssText = 'width:120px;margin:4px'; box.appendChild(im); });
            return;
          }
          v.currentTime = Math.min(1, v.duration / 2); await new Promise(r => { v.onseeked = r; });
          const c = canvas(v.videoWidth, v.videoHeight); c.getContext('2d').drawImage(v, 0, 0);
          const stream = c.captureStream(30);
          const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
          const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
          rec.onstop = () => { download(new Blob(chunks, { type: 'video/webm' }), s + '.webm'); info.textContent = '处理完成（实时重编码，耗时约等于视频时长）'; };
          rec.start(); v.currentTime = 0; v.play();
          v.onended = () => rec.stop();
          return;
        }
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const buffers = [];
        for (const f of files) buffers.push(await ctx.decodeAudioData(await readBuf(f)));
        let b = buffers[0];
        if (s === 'audio-joiner') {
          const len = buffers.reduce((a, x) => a + x.length, 0), merged = ctx.createBuffer(buffers[0].numberOfChannels, len, buffers[0].sampleRate);
          for (let c = 0; c < merged.numberOfChannels; c++) { let o = 0; buffers.forEach(x => { merged.getChannelData(c).set(x.getChannelData(Math.min(c, x.numberOfChannels - 1)), o); o += x.length; }); }
          b = merged;
        }
        const rate = b.sampleRate, ch = b.numberOfChannels;
        if (s === 'audio-inspector') { info.textContent = `时长：${b.duration.toFixed(2)} 秒\n采样率：${rate} Hz\n声道：${ch}\n文件大小：${fmtSize(files[0].size)}`; canvasWave(root, b); return; }
        if (s === 'waveform-viewer' || s === 'audio-spectrogram') { canvasWave(root, b); info.textContent = s === 'audio-spectrogram' ? '简化频谱视图：波形包络' : '波形图已生成'; return; }
        const nb = ctx.createBuffer(ch, b.length, rate);
        const param = Number($('#mParam')?.value || 1.5);
        for (let c = 0; c < ch; c++) {
          const src = b.getChannelData(c), dst = nb.getChannelData(c);
          if (s === 'audio-trimmer') { const a = Math.floor((+$('#mStart')?.value || 0) * rate), z = Math.min(src.length, Math.floor((+$('#mEnd')?.value || 10) * rate)); dst.set(src.slice(a, z)); }
          else if (s === 'reverse-audio') { for (let i = 0; i < src.length; i++) dst[i] = src[src.length - 1 - i]; }
          else if (s === 'stereo-to-mono') { if (c === 0) { let sum = new Float32Array(src.length); for (let k = 0; k < ch; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) sum[i] += d[i] / ch; } dst.set(sum); } }
          else {
            for (let i = 0; i < src.length; i++) {
              let v = src[i];
              if (s === 'audio-volume') v *= param;
              if (s === 'audio-fade') { const p = i / src.length; v *= Math.min(1, p * 10, (1 - p) * 10); }
              if (s === 'audio-speed') v = src[Math.min(src.length - 1, Math.floor(i * param))];
              if (s === 'audio-pitch') v = src[Math.min(src.length - 1, Math.floor(i * param))];
              if (s === 'normalize-audio') v *= 1 / Math.max(.01, Math.max(...src.slice(0, 10000).map(Math.abs)));
              if (s === 'remove-silence' && Math.abs(v) < .01) v = 0;
              dst[i] = Math.max(-1, Math.min(1, v));
            }
          }
        }
        result = wavBlob(nb); canvasWave(root, nb);
        $('#mDl', root).disabled = false; info.textContent = `处理完成：${nb.duration.toFixed(2)} 秒，${fmtSize(result.size)}`;
      } catch (e) { info.textContent = '处理失败：' + e.message; }
    };
    $('#mRun', root).onclick = run;
    $('#mDl', root).onclick = () => { if (result) download(result, s + '.wav'); };
  }

  // ---------- 参考 / 网络 / 文档 ----------
  const REF_SET = new Set(['http-status','mime-lookup','git-commands','http-headers-reference','user-agent','browser-info','keyboard-tester','cron-helper','semver-calculator','semver-parser','github-url-parser','url-parser','url-cleaner','utm-cleaner','utm-builder','query-string-builder','query-string-parser','gitignore-generator','conventional-commit','git-branch-name','sql-in-clause','sql-insert-generator']);
  const HTTP_SET = new Set(['http-client','curl-converter','curl-generator','fetch-generator','axios-generator','httpie-generator']);
  function renderReference(s, root) {
    const status = { 200: '请求成功', 201: '已创建', 204: '无内容', 301: '永久重定向', 302: '临时重定向', 304: '未修改', 400: '请求参数错误', 401: '未授权', 403: '禁止访问', 404: '资源不存在', 405: '方法不允许', 408: '请求超时', 409: '冲突', 422: '语义错误', 429: '请求过于频繁', 500: '服务器内部错误', 502: '网关错误', 503: '服务不可用', 504: '网关超时' };
    const mime = { 'html': 'text/html', 'css': 'text/css', 'js': 'application/javascript', 'json': 'application/json', 'png': 'image/png', 'jpg': 'image/jpeg', 'webp': 'image/webp', 'svg': 'image/svg+xml', 'pdf': 'application/pdf', 'zip': 'application/zip', 'mp4': 'video/mp4', 'mp3': 'audio/mpeg', 'txt': 'text/plain', 'csv': 'text/csv', 'woff2': 'font/woff2' };
    if (s === 'http-status' || s === 'mime-lookup' || s === 'http-headers-reference' || s === 'git-commands') {
      let rows = '';
      if (s === 'http-status') rows = Object.entries(status).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
      if (s === 'mime-lookup') rows = Object.entries(mime).map(([k, v]) => `<tr><td>.${k}</td><td>${v}</td></tr>`).join('');
      if (s === 'git-commands') rows = [['初始化仓库', 'git init'], ['克隆仓库', 'git clone URL'], ['查看状态', 'git status'], ['暂存文件', 'git add .'], ['提交更改', 'git commit -m "message"'], ['推送远程', 'git push origin main'], ['拉取更新', 'git pull'], ['撤销未暂存修改', 'git restore 文件名'], ['撤销上次提交（保留改动）', 'git reset --soft HEAD~1'], ['查看提交历史', 'git log --oneline'], ['创建分支', 'git switch -c 分支名'], ['合并分支', 'git merge 分支名'], ['储藏改动', 'git stash'], ['恢复储藏', 'git stash pop']].map(r => `<tr><td>${r[0]}</td><td><code>${esc(r[1])}</code></td></tr>`).join('');
      if (s === 'http-headers-reference') rows = [['Content-Type', '请求/响应体的媒体类型'], ['Authorization', '身份认证凭证'], ['Accept', '客户端可接受的响应类型'], ['User-Agent', '客户端标识'], ['Cache-Control', '缓存策略'], ['Content-Length', '响应体字节数'], ['Cookie / Set-Cookie', '会话凭证'], ['Location', '重定向目标'], ['Origin / Referer', '请求来源'], ['X-Request-ID', '链路追踪标识'], ['Access-Control-Allow-Origin', '跨域允许来源'], ['Content-Encoding', '压缩方式']].map(r => `<tr><td><code>${r[0]}</code></td><td>${r[1]}</td></tr>`).join('');
      root.innerHTML = `<div class="field"><label>快速筛选</label><input type="text" id="refFilter" placeholder="输入关键词筛选"></div><div class="table-wrap"><table id="refTable"><tbody>${rows}</tbody></table></div>`;
      $('#refFilter', root).oninput = e => { const k = e.target.value.toLowerCase(); $$('#refTable tr', root).forEach(r => r.style.display = r.innerText.toLowerCase().includes(k) ? '' : 'none'); };
      return;
    }
    if (s === 'browser-info' || s === 'user-agent' || s === 'keyboard-tester') {
      if (s === 'keyboard-tester') {
        root.innerHTML = `<div class="notice">按下任意键查看信息。快捷键也会被记录，但不会上传。</div><div class="table-wrap"><table><thead><tr><th>key</th><th>code</th><th>修饰键</th><th>组合</th></tr></thead><tbody id="kbRows"></tbody></table></div>`;
        document.addEventListener('keydown', function kb(e) {
          if (!document.body.contains($('#kbRows', root))) { document.removeEventListener('keydown', kb); return; }
          $('#kbRows', root).insertAdjacentHTML('afterbegin', `<tr><td>${esc(e.key)}</td><td>${esc(e.code)}</td><td>${[e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Meta'].filter(Boolean).join('+') || '—'}</td><td>${esc([e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Meta'].filter(Boolean).join('+') + e.key)}</td></tr>`);
        });
        return;
      }
      const ua = navigator.userAgent;
      root.innerHTML = `<pre>${esc(s === 'user-agent' ? ua : `浏览器：${ua}\n语言：${navigator.language}\n平台：${navigator.platform}\n屏幕：${screen.width} × ${screen.height}\n可用区域：${screen.availWidth} × ${screen.availHeight}\n设备像素比：${devicePixelRatio}\nCookie 开启：${navigator.cookieEnabled}\n在线状态：${navigator.onLine}\n硬件并发：${navigator.hardwareConcurrency}\n触控点：${navigator.maxTouchPoints}\n支持 WebGL：${!!document.createElement('canvas').getContext('webgl')}\n支持 AudioContext：${!!(window.AudioContext || window.webkitAudioContext)}`)}</pre>`;
      return;
    }
    if (s === 'cron-helper') {
      root.innerHTML = `<div class="field"><label>Cron 表达式（5 位）</label><input type="text" id="cronIn" value="*/5 * * * *"></div>
        <div class="toolbar"><button class="btn btn-primary" id="cronRun">解释</button></div><div class="result"><pre id="cronOut"></pre></div>`;
      const explain = c => {
        const p = c.trim().split(/\s+/); if (p.length !== 5) return '请输入 5 段表达式：分 时 日 月 周';
        const [m, h, d, mo, w] = p;
        return `分钟：${m === '*' ? '每一分钟' : m === '*/5' ? '每 5 分钟' : m + ' 分'}\n小时：${h === '*' ? '每小时' : h + ' 时'}\n日期：${d === '*' ? '每天' : d + ' 日'}\n月份：${mo === '*' ? '每月' : mo + ' 月'}\n星期：${w === '*' ? '每天' : w}\n\n最近 5 次执行时间需配合服务端时区计算。`;
      };
      $('#cronRun', root).onclick = () => $('#cronOut', root).textContent = explain($('#cronIn', root).value);
      $('#cronRun', root).click(); return;
    }
    if (s.startsWith('semver')) {
      root.innerHTML = `<div class="field"><label>版本</label><input type="text" id="svIn" value="v1.4.2-beta.1+build.5"></div><div class="result"><pre id="svOut"></pre></div>`;
      const run = () => { const m = ($('#svIn', root).value.match(/v?(\d+)\.(\d+)\.(\d+)(?:-([^+]+))?(?:\+(.+))?/) || []); $('#svOut', root).textContent = m ? `主版本：${m[1]}\n次版本：${m[2]}\n补丁：${m[3]}\n预发布：${m[4] || '无'}\n构建元数据：${m[5] || '无'}\n升级补丁：${m[1]}.${m[2]}.${+m[3] + 1}\n升级次版本：${m[1]}.${+m[2] + 1}.0\n升级主版本：${+m[1] + 1}.0.0` : '版本格式无效'; };
      $('#svIn', root).oninput = run; run(); return;
    }
    root.innerHTML = `<div class="field"><label>输入</label><textarea id="refIn" class="small" placeholder="在这里输入"></textarea></div>
      <div class="toolbar"><button class="btn btn-primary" id="refRun">处理</button><button class="btn" id="refCopy">复制结果</button></div>
      <div class="result"><pre id="refOut"></pre></div>`;
    $('#refRun', root).onclick = () => {
      const v = $('#refIn', root).value.trim(); let out = '';
      if (s === 'url-parser' || s === 'url-cleaner' || s === 'query-string-parser' || s === 'utm-cleaner') {
        try { const u = new URL(v); const q = [...u.searchParams.entries()];
          if (s === 'url-parser') out = `协议：${u.protocol}\n主机：${u.host}\n路径：${u.pathname}\n查询：${u.search}\n片段：${u.hash}`;
          else if (s === 'query-string-parser') out = q.map(([k, val]) => `${k} = ${val}`).join('\n');
          else { const bad = /^(utm_|fbclid|gclid|gbraid|wbraid|msclkid|igshid|mc_cid|mc_eid)/i; q.forEach(([k]) => { if (bad.test(k)) u.searchParams.delete(k); }); out = u.toString(); }
        } catch (e) { out = 'URL 无效：' + e.message; }
      } else if (s === 'url-cleaner') out = v.replace(/([?&])(utm_[^=]*|fbclid|gclid|gbraid|wbraid|msclkid|igshid|mc_cid|mc_eid)=[^&#]*/gi, '').replace(/[?&]$/, '');
      else if (s === 'utm-builder' || s === 'query-string-builder') {
        const u = v || 'https://example.com/page'; const p = new URL(u);
        if (s === 'utm-builder') { p.searchParams.set('utm_source', 'wechat'); p.searchParams.set('utm_medium', 'social'); p.searchParams.set('utm_campaign', 'launch'); }
        else { p.searchParams.set('key', 'value'); }
        out = p.toString();
      } else if (s === 'github-url-parser') { const m = v.match(/github\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/([^/]+)(?:\/(.+))?)?/); out = m ? `所有者：${m[1]}\n仓库：${m[2]}\n分支：${m[3] || '默认分支'}\n路径：${m[4] || '—'}\nRaw：https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3] || 'main'}/${m[4] || ''}\nClone：https://github.com/${m[1]}/${m[2]}.git\nZIP：https://github.com/${m[1]}/${m[2]}/archive/refs/heads/${m[3] || 'main'}.zip` : '不是有效的 GitHub 链接'; }
      else if (s === 'conventional-commit') { const t = v || '新增功能：支持批量处理'; const type = /修复|fix/i.test(t) ? 'fix' : /文档|docs/i.test(t) ? 'docs' : 'feat'; out = `${type}(scope): ${t.replace(/^[^：:]+[：:]\s*/, '')}`; }
      else if (s === 'git-branch-name') out = (v || '登录页面优化').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/[^\w\u4e00-\u9fa5-]/g, '');
      else if (s === 'gitignore-generator') out = ['node_modules/', 'dist/', '.env', '*.log', '.DS_Store', '__pycache__/', '.idea/', '.vscode/', 'coverage/', '*.local'].filter(x => !v || v.toLowerCase().includes(x.split('/')[0].replace('.', '')) || !v).join('\n');
      else if (s === 'sql-in-clause') out = `IN (${splitLines(v).filter(Boolean).map(x => `'${x.replace(/'/g, "''")}'`).join(', ')})`;
      else if (s === 'sql-insert-generator') out = `INSERT INTO table_name (col1, col2) VALUES\n${splitLines(v).filter(Boolean).map((x, i) => `  ('${x}', ${i})${i < splitLines(v).filter(Boolean).length - 1 ? ',' : ';'}`).join('\n')}`;
      else out = v;
      $('#refOut', root).textContent = out;
    };
    $('#refCopy', root).onclick = () => copy($('#refOut', root).textContent);
  }

  function renderHttp(s, root) {
    root.innerHTML = `
      <div class="field-row"><select id="hMethod" style="width:auto"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select>
        <input type="text" id="hUrl" placeholder="https://api.example.com/data" style="flex:1"></div>
      <div class="field"><label>请求头（每行 key: value）</label><textarea id="hHeaders" class="small" placeholder="Content-Type: application/json"></textarea></div>
      <div class="field"><label>请求体</label><textarea id="hBody" class="small" placeholder='{"key":"value"}'></textarea></div>
      <div class="toolbar">${s === 'http-client' ? '<button class="btn btn-primary" id="hSend">发送请求</button>' : ''}<button class="btn" id="hGen">生成代码</button></div>
      <div class="result"><pre id="hOut"></pre></div>`;
    const gather = () => ({ method: $('#hMethod', root).value, url: $('#hUrl', root).value, headers: Object.fromEntries(splitLines($('#hHeaders', root).value).filter(Boolean).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })), body: $('#hBody', root).value });
    $('#hGen', root).onclick = () => {
      const r = gather(); let out = '';
      if (s === 'curl-converter' || s === 'curl-generator') out = `curl -X ${r.method} '${r.url}'${Object.entries(r.headers).map(([k, v]) => ` \\\n  -H '${k}: ${v}'`).join('')}${r.body ? ` \\\n  -d '${r.body.replace(/'/g, "'\\''")}'` : ''}`;
      else if (s === 'fetch-generator') out = `fetch('${r.url}', {\n  method: '${r.method}',\n  headers: ${JSON.stringify(r.headers, null, 2)},\n  body: ${r.body ? JSON.stringify(r.body) : 'undefined'}\n})\n  .then(r => r.json())\n  .then(console.log);`;
      else if (s === 'axios-generator') out = `axios({\n  method: '${r.method.toLowerCase()}',\n  url: '${r.url}',\n  headers: ${JSON.stringify(r.headers, null, 2)},\n  data: ${r.body ? JSON.stringify(r.body) : 'undefined'}\n});`;
      else out = `http ${r.method.toLowerCase()} '${r.url}'${Object.entries(r.headers).map(([k, v]) => ` '${k}: ${v}'`).join('')}${r.body ? ` '${r.body}'` : ''}`;
      $('#hOut', root).textContent = out;
    };
    if ($('#hSend', root)) $('#hSend', root).onclick = async () => {
      const r = gather(); $('#hOut', root).textContent = '请求中…';
      try { const res = await fetch(r.url, { method: r.method, headers: r.headers, body: ['GET', 'DELETE'].includes(r.method) ? undefined : r.body }); const text = await res.text(); $('#hOut', root).textContent = `状态：${res.status} ${res.statusText}\n\n${text.slice(0, 20000)}`; }
      catch (e) { $('#hOut', root).textContent = '请求失败：' + e.message + '\n注意：浏览器跨域限制（CORS）可能阻止请求。'; }
    };
  }

  const DOC_SET = new Set(['invoice-generator','receipt-generator','quote-generator','bill-generator','expense-report','packing-slip','purchase-order','proforma-invoice','credit-note']);
  function renderDoc(s, root) {
    const names = { 'invoice-generator': '发票', 'receipt-generator': '收据', 'quote-generator': '报价单', 'bill-generator': '账单', 'expense-report': '费用报销单', 'packing-slip': '装箱单', 'purchase-order': '采购订单', 'proforma-invoice': '形式发票', 'credit-note': '贷项通知单' };
    root.innerHTML = `
      <div class="grid-2">
        <div><div class="field"><label>抬头 / 客户</label><input type="text" id="docClient" value="示例科技有限公司"></div>
          <div class="field"><label>编号</label><input type="text" id="docNo" value="FC-2026-001"></div>
          <div class="field"><label>日期</label><input type="text" id="docDate" value="${new Date().toLocaleDateString('zh-CN')}"></div>
          <div class="field"><label>明细（每行：名称,数量,单价）</label><textarea id="docItems" class="small">设计服务,1,3000\n开发服务,2,2500</textarea></div>
          <div class="field"><label>备注</label><input type="text" id="docNote" value="感谢您的信任与支持"></div>
          <div class="toolbar"><button class="btn btn-primary" id="docPrint">打印 / 保存为 PDF</button><button class="btn" id="docPreview">预览</button></div>
        </div>
        <div class="field"><label>实时预览</label><div id="docPrev" class="preview-box" style="display:block;text-align:left;background:#fff;padding:24px;min-height:420px"></div></div>
      </div>`;
    const rows = () => splitLines($('#docItems', root).value).filter(Boolean).map(l => { const [n, q, p] = l.split(/[,，]/).map(x => x.trim()); return [n || '项目', Number(q) || 1, Number(p) || 0]; });
    const html = () => {
      const rs = rows(), total = rs.reduce((a, r) => a + r[1] * r[2], 0);
      return `<div style="font-family:'PingFang SC','Microsoft YaHei',sans-serif;color:#222">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c3402f;padding-bottom:14px">
          <div><h1 style="margin:0;font-family:serif;font-size:30px">${names[s]}</h1><div style="font-size:12px;color:#666">方寸工坊 · 本地生成</div></div>
          <div style="text-align:right;font-size:12px;color:#666">编号：${esc($('#docNo', root).value)}<br>日期：${esc($('#docDate', root).value)}</div>
        </div>
        <div style="margin:20px 0;font-size:14px"><strong>客户：</strong>${esc($('#docClient', root).value)}</div>
        <table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f5f3ef"><th style="padding:9px;text-align:left;border-bottom:1px solid #ddd">项目</th><th style="padding:9px;text-align:right">数量</th><th style="padding:9px;text-align:right">单价</th><th style="padding:9px;text-align:right">金额</th></tr></thead><tbody>
        ${rs.map(r => `<tr><td style="padding:9px;border-bottom:1px solid #eee">${esc(r[0])}</td><td style="padding:9px;text-align:right">${r[1]}</td><td style="padding:9px;text-align:right">¥${r[2].toFixed(2)}</td><td style="padding:9px;text-align:right">¥${(r[1] * r[2]).toFixed(2)}</td></tr>`).join('')}
        </tbody></table>
        <div style="text-align:right;margin-top:20px;font-size:18px"><strong>合计：¥${total.toFixed(2)}</strong></div>
        <div style="margin-top:40px;padding-top:14px;border-top:1px solid #ddd;font-size:12px;color:#666">${esc($('#docNote', root).value)}</div>
      </div>`;
    };
    const refresh = () => $('#docPrev', root).innerHTML = html();
    ['docClient', 'docNo', 'docDate', 'docItems', 'docNote'].forEach(id => $('#' + id, root).addEventListener('input', () => { clearTimeout(root._t); root._t = setTimeout(refresh, 150); }));
    $('#docPreview', root).onclick = refresh;
    $('#docPrint', root).onclick = () => { const w = window.open('', '_blank'); w.document.write(`<meta charset="utf-8"><title>${names[s]}</title><style>@page{margin:18mm}body{margin:0}</style>${html()}`); w.document.close(); setTimeout(() => w.print(), 400); };
    setTimeout(refresh, 60);
  }

  function renderPrint(s, root) {
    const labels = { 'docx-to-pdf': 'Word 文档（DOCX）', 'pptx-to-pdf': 'PowerPoint（PPTX）', 'html-to-pdf': 'HTML 代码' };
    root.innerHTML = `
      <div class="notice">这里提供浏览器侧的轻量实现：粘贴文本内容或 HTML，使用系统打印功能另存为 PDF。复杂的 DOCX/PPTX 版式建议先在 office 软件中打印。</div>
      <div id="printZone"></div>
      <div class="field"><label>${labels[s]}内容</label><textarea id="printText" placeholder="粘贴要打印的内容"></textarea></div>
      <div class="toolbar"><button class="btn btn-primary" id="printBtn">打印 / 另存为 PDF</button></div>`;
    $('#printBtn', root).onclick = () => {
      const v = $('#printText', root).value;
      const w = window.open('', '_blank');
      w.document.write(`<meta charset="utf-8"><title>方寸工坊导出</title><style>body{font-family:"PingFang SC",sans-serif;max-width:800px;margin:40px auto;line-height:1.9;color:#222}@page{margin:18mm}</style>${s === 'html-to-pdf' ? v : '<pre style="white-space:pre-wrap">' + esc(v) + '</pre>'}`);
      w.document.close(); setTimeout(() => w.print(), 400);
    };
  }
  function renderPlayground(s, root) {
    const initial = s === 'javascript-playground' ? 'console.log("你好，方寸工坊");' : s === 'css-playground' ? 'h1 { color: #c3402f; }' : '<h1>你好</h1>\n<p>在这里试写代码</p>';
    root.innerHTML = `<div class="grid-2">
      <div class="field"><label>代码</label><textarea id="pgCode" style="min-height:360px">${esc(initial)}</textarea>
        <div class="toolbar"><button class="btn btn-primary" id="pgRun">运行</button></div></div>
      <div class="field"><label>预览 / 控制台</label><iframe id="pgFrame" sandbox="allow-scripts" style="width:100%;height:420px;border:1px solid var(--line);border-radius:4px;background:#fff"></iframe></div>
    </div>`;
    const run = () => {
      const v = $('#pgCode', root).value, frame = $('#pgFrame', root);
      let html = '';
      if (s === 'css-playground') html = `<style>${v}</style><h1>标题示例</h1><p>这是一段正文，用来观察样式效果。</p><button>按钮示例</button>`;
      else if (s === 'javascript-playground') html = `<pre id="log" style="font:13px monospace;padding:12px"></pre><script>const old=console.log;console.log=(...a)=>{document.getElementById('log').textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ')+'\\n';old(...a)};<\/script><script>try{${v}}catch(e){console.log('错误：'+e.message)}<\/script>`;
      else html = v;
      frame.srcdoc = html;
    };
    $('#pgRun', root).onclick = run; setTimeout(run, 60);
  }
  function renderFontInspector(root) {
    root.innerHTML = `<div id="fontZone"></div><div class="field"><label>预览文字</label><input type="text" id="fontText" value="方寸工坊 · 中文排版预览 123 ABC"></div>
      <div class="preview-box" id="fontPrev" style="display:block;min-height:200px;font-size:38px;line-height:1.6">选择本地字体文件预览</div>`;
    dropzone($('#fontZone', root), { label: '选择字体文件', accept: '.woff,.woff2,.ttf,.otf', onFile: async (f, info) => {
      const url = URL.createObjectURL(f), name = 'preview_' + Date.now();
      const face = new FontFace(name, `url(${url})`);
      try { await face.load(); document.fonts.add(face); $('#fontPrev', root).style.fontFamily = name; info.innerHTML = `<div class="notice">${esc(f.name)} · ${fmtSize(f.size)} · 已加载</div>`; }
      catch (e) { info.innerHTML = '<div class="notice error">字体加载失败：' + esc(e.message) + '</div>'; }
    }});
    $('#fontText', root).oninput = e => $('#fontPrev', root).textContent = e.target.value;
  }

  // FINAL
})();
