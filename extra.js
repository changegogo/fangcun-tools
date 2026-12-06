/* 方寸工坊 · 实用计算与补齐工具引擎 */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = s => window.toast && window.toast(s);
  const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  const int = (v, d = 0) => Math.trunc(num(v, d));
  const fmt = (n, d = 2) => Number.isFinite(n) ? n.toFixed(d) : '—';
  const pad = n => String(n).padStart(2, '0');

  function gcd(a, b) { a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b)); while (b) { [a, b] = [b, a % b]; } return a || 1; }
  function lcm(a, b) { return Math.abs(a * b) / gcd(a, b); }
  function gcdBig(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a || 1n; }
  function factorialBig(n) { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; }
  function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function cryptoBytes(n) { const a = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(a); return a; }
  function randHex(len) { return Array.from(cryptoBytes(Math.ceil(len / 2)), b => b.toString(16).padStart(2, '0')).join('').slice(0, len).toUpperCase(); }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => toast('已复制')).catch(() => fallback());
    else fallback();
    function fallback() { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('已复制'); } catch { toast('复制失败，请手动选择'); } ta.remove(); }
  }
  function downloadText(text, name, type = 'text/plain;charset=utf-8') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function parseDate(v) { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; }
  function dateText(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function timeText(d) { return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
  function weekName(d) { return '日一二三四五六'[d.getDay()]; }
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const y = t.getUTCFullYear();
    return [y, Math.ceil(((t - new Date(Date.UTC(y, 0, 1))) / 86400000 + 1) / 7)];
  }
  function convert(value, from, to, table) {
    if (!(from in table) || !(to in table)) return NaN;
    return value * table[from] / table[to];
  }
  const UNITS = {
    length: { m: [1, '米'], km: [1000, '千米'], cm: [0.01, '厘米'], mm: [0.001, '毫米'], ft: [0.3048, '英尺'], inch: [0.0254, '英寸'], mile: [1609.344, '英里'], yd: [0.9144, '码'] },
    weight: { kg: [1, '千克'], g: [0.001, '克'], mg: [0.000001, '毫克'], lb: [0.45359237, '磅'], oz: [0.0283495, '盎司'], t: [1000, '吨'] },
    area: { m2: [1, '平方米'], km2: [1000000, '平方千米'], cm2: [0.0001, '平方厘米'], ha: [10000, '公顷'], ft2: [0.092903, '平方英尺'], in2: [0.00064516, '平方英寸'], acre: [4046.856, '英亩'] },
    volume: { l: [1, '升'], ml: [0.001, '毫升'], m3: [1000, '立方米'], ft3: [28.3168, '立方英尺'], gal: [3.78541, '加仑（美）'], cup: [0.236588, '杯（美）'] },
    speed: { ms: [1, '米/秒'], kmh: [1 / 3.6, '千米/时'], mph: [0.44704, '英里/时'], knot: [0.514444, '节'], fts: [0.3048, '英尺/秒'] },
    bytes: { B: [1, 'B'], KB: [1024, 'KB'], MB: [1024 ** 2, 'MB'], GB: [1024 ** 3, 'GB'], TB: [1024 ** 4, 'TB'], PB: [1024 ** 5, 'PB'] }
  };
  function unitOptions(group) { return Object.entries(UNITS[group]).map(([k, v]) => [k, v[1]]); }
  function unitFactor(group, key) { return UNITS[group][key][0]; }
  function unitName(group, key) { return UNITS[group][key][1]; }

  function numToCn(x) {
    const neg = x < 0; x = Math.abs(x);
    const digits = '零一二三四五六七八九';
    const small = ['', '十', '百', '千'];
    const big = ['', '万', '亿', '兆'];
    function section(n) {
      let s = '', zero = false;
      for (let i = 0; i < 4; i++) {
        const d = n % 10; n = Math.floor(n / 10);
        if (d === 0) { if (s && !zero) { zero = true; } continue; }
        s = digits[d] + small[i] + (zero ? '零' : '') + s; zero = false;
      }
      return s;
    }
    let ip = Math.floor(x), fp = Math.round((x - ip) * 100);
    if (!Number.isFinite(ip) || ip > 1e15) return '数值过大';
    let out = '';
    if (ip === 0) out = '零';
    else {
      let i = 0;
      while (ip > 0) {
        const part = ip % 10000; ip = Math.floor(ip / 10000);
        if (part) out = section(part) + big[i] + (out && part < 1000 ? '零' : '') + out;
        else if (out && !out.startsWith('零')) out = '零' + out;
        i++;
      }
      out = out.replace(/零+$/, '').replace(/零零+/g, '零');
    }
    if (fp > 0) out += '点' + String(fp).padStart(2, '0').replace(/0$/, '').split('').map(d => digits[+d]).join('');
    return (neg ? '负' : '') + out;
  }

  function toRoman(n) {
    n = int(n); if (n < 1 || n > 3999) return '超出范围';
    const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = ''; for (const [v, r] of table) while (n >= v) { s += r; n -= v; } return s;
  }
  function fromRoman(s) {
    const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    s = String(s).trim().toUpperCase(); if (!/^[IVXLCDM]+$/.test(s)) return NaN;
    let total = 0;
    for (let i = 0; i < s.length; i++) { const v = map[s[i]], next = map[s[i + 1]] || 0; total += next > v ? -v : v; }
    return total;
  }

  function safeCalc(expr, deg) {
    let s = String(expr).trim().replace(/π/g, 'pi').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**');
    if (!s) throw new Error('请输入表达式');
    if (!/^[0-9a-zA-Z+\-*/().,%\s]+$/.test(s)) throw new Error('表达式含非法字符');
    const rad = x => deg === 'deg' ? x * Math.PI / 180 : x;
    const scope = {
      pi: Math.PI, e: Math.E,
      sin: x => Math.sin(rad(x)), cos: x => Math.cos(rad(x)), tan: x => Math.tan(rad(x)),
      asin: x => deg === 'deg' ? Math.asin(x) * 180 / Math.PI : Math.asin(x),
      acos: x => deg === 'deg' ? Math.acos(x) * 180 / Math.PI : Math.acos(x),
      atan: x => deg === 'deg' ? Math.atan(x) * 180 / Math.PI : Math.atan(x),
      sqrt: Math.sqrt, ln: Math.log, log: Math.log10, abs: Math.abs,
      pow: Math.pow, min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round
    };
    const words = s.match(/[A-Za-z]+/g) || [];
    const bad = [...new Set(words.filter(w => !(w in scope)))];
    if (bad.length) throw new Error('不支持的标识符：' + bad.join(', '));
    const keys = Object.keys(scope);
    return Function(...keys, '"use strict"; return (' + s + ')')(...keys.map(k => scope[k]));
  }

  function fieldHtml(f) {
    const [label, id, type = 'text', def = '', opts = [], hint = ''] = f;
    let control;
    if (type === 'select') {
      control = `<select id="ex_${id}">${opts.map(o => Array.isArray(o) ? o : [o, o]).map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(def) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    } else if (type === 'textarea') {
      control = `<textarea id="ex_${id}" class="small">${esc(def)}</textarea>`;
    } else if (type === 'checkbox') {
      control = `<input id="ex_${id}" type="checkbox"${def ? ' checked' : ''}>`;
    } else {
      control = `<input id="ex_${id}" type="${type}" value="${esc(def)}"${type === 'number' ? ' step="any"' : ''}>`;
    }
    return `<div class="field"><label>${esc(label)}</label>${control}${hint ? `<p class="st-hint">${esc(hint)}</p>` : ''}</div>`;
  }

  function shell(root, cfg) {
    root.innerHTML = `
      <div class="notice">${esc(cfg.hint || '所有计算都在浏览器本地完成，数据不会上传。')}</div>
      <div class="grid-2">
        <div>${cfg.fields.map(fieldHtml).join('')}</div>
        <div class="field"><label>结果</label><div class="result"><pre id="exResult"></pre></div><div id="exExtra"></div></div>
      </div>
      <div class="toolbar">
        <button class="btn btn-primary" id="exRun">${esc(cfg.runLabel || '计算')}</button>
        <button class="btn" id="exCopy">复制结果</button>
        <button class="btn btn-ghost" id="exDownload">下载结果</button>
      </div>`;
  }

  function values(root, cfg) {
    const out = {};
    cfg.fields.forEach(f => {
      const el = $('#ex_' + f[1], root);
      if (!el) return;
      out[f[1]] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return out;
  }

  const CONFIG = {};
  function reg(slug, cfg) { CONFIG[slug] = Object.assign({ fields: [], hint: '', runLabel: '计算' }, cfg); }

  reg('add-days', {
    hint: '支持按天、周、月、年加减日期。',
    fields: [['起始日期', 'date', 'date', new Date().toISOString().slice(0, 10)], ['增减数量', 'n', 'number', 7], ['单位', 'unit', 'select', 'day', [['day', '天'], ['week', '周'], ['month', '月'], ['year', '年']]]],
    run: v => {
      const d = parseDate(v.date); if (!d) return '请选择有效日期';
      const n = num(v.n);
      if (v.unit === 'month') d.setMonth(d.getMonth() + n);
      else if (v.unit === 'year') d.setFullYear(d.getFullYear() + n);
      else d.setDate(d.getDate() + n * (v.unit === 'week' ? 7 : 1));
      return `${dateText(d)} 星期${weekName(d)}`;
    }
  });

  reg('age-calculator', {
    hint: '按出生日期计算周岁与下次生日。',
    fields: [['出生日期', 'birth', 'date', '1995-01-01']],
    run: v => {
      const b = parseDate(v.birth), now = new Date();
      if (!b || b > now) return '请输入有效生日';
      let y = now.getFullYear() - b.getFullYear(), m = now.getMonth() - b.getMonth(), d = now.getDate() - b.getDate();
      if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
      if (m < 0) { y--; m += 12; }
      const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
      if (next < now) next.setFullYear(next.getFullYear() + 1);
      const days = Math.ceil((next - now) / 86400000);
      return `周岁：${y} 岁 ${m} 个月 ${d} 天\n总天数：${Math.floor((now - b) / 86400000)} 天\n下次生日：${dateText(next)}（还有 ${days} 天）`;
    }
  });

  reg('area-converter', {
    hint: '常用面积单位互转。',
    fields: [['数值', 'v', 'number', 1], ['从', 'from', 'select', 'm2', unitOptions('area')], ['转换为', 'to', 'select', 'ft2', unitOptions('area')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.area).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('area', v.to); }
  });

  reg('average-calculator', {
    hint: '用逗号、空格或换行分隔数字。',
    fields: [['数字列表', 'list', 'textarea', '12, 18, 25, 30']],
    run: v => {
      const a = String(v.list).split(/[\s,，]+/).filter(Boolean).map(Number).filter(Number.isFinite);
      if (!a.length) return '请输入数字';
      const sum = a.reduce((x, y) => x + y, 0);
      const ar = sum / a.length;
      const geo = a.every(x => x > 0) ? Math.pow(a.reduce((x, y) => x * y, 1), 1 / a.length) : NaN;
      const har = a.every(x => x !== 0) ? a.length / a.reduce((s, x) => s + 1 / x, 0) : NaN;
      return `数量：${a.length}\n算术平均：${fmt(ar, 4)}\n几何平均：${fmt(geo, 4)}\n调和平均：${fmt(har, 4)}\n总和：${sum}`;
    }
  });

  reg('bmi-calculator', {
    hint: 'BMI = 体重(kg) ÷ 身高(m)²。',
    fields: [['身高（厘米）', 'h', 'number', 170], ['体重（千克）', 'w', 'number', 65]],
    run: v => {
      const h = num(v.h) / 100, w = num(v.w); if (h <= 0) return '请输入身高';
      const b = w / (h * h);
      const cat = b < 18.5 ? '偏瘦' : b < 24 ? '正常' : b < 28 ? '超重' : '肥胖';
      return `BMI：${fmt(b, 2)}\n分类：${cat}\n健康体重范围：${fmt(18.5 * h * h, 1)} – ${fmt(23.9 * h * h, 1)} kg`;
    }
  });

  reg('bytes-converter', {
    hint: '按 1024 进制换算存储单位。',
    fields: [['数值', 'v', 'number', 1], ['从', 'from', 'select', 'GB', unitOptions('bytes')], ['转换为', 'to', 'select', 'MB', unitOptions('bytes')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.bytes).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('bytes', v.to); }
  });

  reg('cagr-calculator', {
    hint: '复合年增长率 = (终值/初值)^(1/年数) − 1。',
    fields: [['初始值', 'start', 'number', 10000], ['最终值', 'end', 'number', 18000], ['年数', 'years', 'number', 5]],
    run: v => {
      const s = num(v.start), e = num(v.end), y = num(v.years, 1);
      if (s <= 0 || y <= 0) return '初始值和年数必须大于 0';
      const c = Math.pow(e / s, 1 / y) - 1;
      return `CAGR：${fmt(c * 100, 2)}%\n总增长率：${fmt((e / s - 1) * 100, 2)}%`;
    }
  });

  reg('calorie-calculator', {
    hint: '按 MET 值粗略估算运动热量消耗。',
    fields: [['体重（kg）', 'w', 'number', 60], ['时长（分钟）', 'min', 'number', 30], ['活动', 'met', 'select', '8', [['3.5', '快走'], ['6', '骑行'], ['8', '跑步'], ['7', '游泳'], ['5', '瑜伽']]]],
    run: v => { const k = num(v.met) * num(v.w) * (num(v.min) / 60); return `约消耗 ${fmt(k, 1)} 千卡`; }
  });

  reg('compound-interest', {
    hint: '支持按年、月、日复利。',
    fields: [['本金', 'p', 'number', 100000], ['年利率 %', 'r', 'number', 4.5], ['年数', 'y', 'number', 10], ['每年复利次数', 'n', 'number', 12]],
    run: v => {
      const p = num(v.p), r = num(v.r) / 100, y = num(v.y), n = Math.max(1, int(v.n, 1));
      const a = p * Math.pow(1 + r / n, n * y);
      return `本息合计：¥${fmt(a, 2)}\n利息：¥${fmt(a - p, 2)}\n收益率：${fmt((a / p - 1) * 100, 2)}%`;
    }
  });

  reg('date-difference', {
    hint: '计算两个日期之间的间隔。',
    fields: [['开始日期', 'a', 'date', '2026-01-01'], ['结束日期', 'b', 'date', new Date().toISOString().slice(0, 10)]],
    run: v => {
      const a = parseDate(v.a), b = parseDate(v.b); if (!a || !b) return '请选择日期';
      const diff = Math.round((b - a) / 86400000);
      return `相差 ${diff} 天\n约 ${fmt(Math.abs(diff) / 7, 2)} 周\n约 ${fmt(Math.abs(diff) / 30.44, 2)} 个月`;
    }
  });

  reg('dice-roller', {
    hint: '模拟投掷多颗骰子。',
    fields: [['骰子数量', 'count', 'number', 2], ['面数', 'sides', 'number', 6]],
    runLabel: '投掷',
    run: v => {
      const c = Math.min(100, Math.max(1, int(v.count, 1))), s = Math.max(2, int(v.sides, 6));
      const rolls = Array.from({ length: c }, () => randInt(1, s));
      return `点数：${rolls.join(' + ')}\n合计：${rolls.reduce((a, b) => a + b, 0)}`;
    }
  });

  reg('discount-calculator', {
    hint: '按折扣百分比计算到手价。',
    fields: [['原价', 'p', 'number', 1000], ['折扣 %', 'd', 'number', 20]],
    run: v => { const p = num(v.p), d = num(v.d); const pay = p * (1 - d / 100); return `折后价：¥${fmt(pay, 2)}\n节省：¥${fmt(p - pay, 2)}\n相当于 ${fmt((1 - d / 100) * 10, 2)} 折`; }
  });

  reg('duration-calculator', {
    hint: '把时分秒换算为指定单位。',
    fields: [['小时', 'h', 'number', 2], ['分钟', 'm', 'number', 30], ['秒', 's', 'number', 45], ['转换为', 'to', 'select', 's', [['s', '秒'], ['m', '分钟'], ['h', '小时']]]],
    run: v => {
      const total = num(v.h) * 3600 + num(v.m) * 60 + num(v.s);
      const out = v.to === 'm' ? total / 60 : v.to === 'h' ? total / 3600 : total;
      return `${fmt(out, 4)} ${v.to === 's' ? '秒' : v.to === 'm' ? '分钟' : '小时'}\n总秒数：${fmt(total, 0)}`;
    }
  });

  reg('electricity-cost-calculator', {
    hint: '按功率、使用时长和电价估算电费。',
    fields: [['功率（W）', 'w', 'number', 1000], ['每天小时', 'h', 'number', 8], ['天数', 'd', 'number', 30], ['电价（元/度）', 'p', 'number', 0.6]],
    run: v => { const kwh = num(v.w) / 1000 * num(v.h) * num(v.d); return `用电量：${fmt(kwh, 2)} 度\n预计电费：¥${fmt(kwh * num(v.p), 2)}`; }
  });

  reg('emi-calculator', {
    hint: '等额本息月供计算。',
    fields: [['贷款本金', 'p', 'number', 1000000], ['年利率 %', 'r', 'number', 4.2], ['期数（月）', 'n', 'number', 360]],
    run: v => {
      const p = num(v.p), r = num(v.r) / 100 / 12, n = Math.max(1, int(v.n, 12));
      const pay = r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n;
      return `月供：¥${fmt(pay, 2)}\n总还款：¥${fmt(pay * n, 2)}\n总利息：¥${fmt(pay * n - p, 2)}`;
    }
  });

  reg('exponent-calculator', {
    hint: '幂运算与科学计数法。',
    fields: [['底数', 'b', 'number', 2], ['指数', 'e', 'number', 10]],
    run: v => { const r = Math.pow(num(v.b), num(v.e)); return `结果：${r}\n科学计数法：${Number(r).toExponential(6)}`; }
  });

  reg('factorial-calculator', {
    hint: '阶乘、排列与组合。',
    fields: [['n', 'n', 'number', 10], ['r（排列组合用）', 'r', 'number', 3]],
    run: v => {
      const n = int(v.n, 1), r = int(v.r, 1);
      if (n < 0 || n > 1000 || r < 0 || r > n) return '请输入 0–1000 的 n，且 r 不大于 n';
      const f = factorialBig(n);
      const p = factorialBig(n) / factorialBig(n - r);
      const c = factorialBig(n) / (factorialBig(r) * factorialBig(n - r));
      return `${n}! = ${f}\nP(${n},${r}) = ${p}\nC(${n},${r}) = ${c}`;
    }
  });

  reg('fraction-calculator', {
    hint: '输入形如 3/4 的分数。',
    fields: [['第一个分数', 'a', 'text', '3/4'], ['运算', 'op', 'select', '+', ['+', '-', '*', '/']], ['第二个分数', 'b', 'text', '2/5']],
    run: v => {
      function parse(s) { const p = String(s).split('/'); let a = BigInt(p[0].trim() || '0'), b = BigInt((p[1] || '1').trim() || '1'); if (b === 0n) throw new Error('分母不能为 0'); if (b < 0n) { a = -a; b = -b; } return [a, b]; }
      try {
        const [a, d] = parse(v.a), [b, e] = parse(v.b);
        let n, m;
        if (v.op === '+') { n = a * e + b * d; m = d * e; }
        else if (v.op === '-') { n = a * e - b * d; m = d * e; }
        else if (v.op === '*') { n = a * b; m = d * e; }
        else { n = a * e; m = d * b; }
        if (m < 0n) { n = -n; m = -m; }
        const g = gcdBig(n, m); n /= g; m /= g;
        return `结果：${n}/${m}\n小数：${fmt(Number(n) / Number(m), 8)}${m === 1n ? '\n整数：' + n : ''}`;
      } catch (e) { return '计算失败：' + e.message; }
    }
  });

  reg('fuel-cost-calculator', {
    hint: '按百公里油耗估算油费。',
    fields: [['里程（km）', 'd', 'number', 500], ['油耗（L/100km）', 'f', 'number', 7.5], ['油价（元/L）', 'p', 'number', 8]],
    run: v => { const l = num(v.d) * num(v.f) / 100; return `油耗：${fmt(l, 2)} L\n油费：¥${fmt(l * num(v.p), 2)}`; }
  });

  reg('gcd-lcm', {
    hint: '同时求两个整数的最大公约数与最小公倍数。',
    fields: [['数字 A', 'a', 'number', 48], ['数字 B', 'b', 'number', 18]],
    run: v => { const a = int(v.a), b = int(v.b); return `最大公约数 GCD：${gcd(a, b)}\n最小公倍数 LCM：${lcm(a, b)}`; }
  });

  reg('inflation-calculator', {
    hint: '按年通胀率折算未来金额或当前购买力。',
    fields: [['金额', 'p', 'number', 100000], ['年数', 'y', 'number', 10], ['年通胀率 %', 'r', 'number', 3]],
    run: v => {
      const f = Math.pow(1 + num(v.r) / 100, num(v.y));
      return `未来同等购买力需要：¥${fmt(num(v.p) * f, 2)}\n当前金额相当于 ${num(v.y)} 年后的：¥${fmt(num(v.p) / f, 2)}`;
    }
  });

  reg('iso-8601-formatter', {
    hint: '生成标准 ISO 8601 日期时间字符串。',
    fields: [['日期', 'd', 'date', new Date().toISOString().slice(0, 10)], ['时间', 't', 'time', '12:00'], ['时区', 'z', 'select', 'local', [['local', '本地时区'], ['Z', 'UTC']]]],
    run: v => {
      const d = parseDate(v.d + 'T' + v.t); if (!d) return '请选择有效日期时间';
      return v.z === 'Z' ? d.toISOString() : new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().replace(/Z$/, '') + (d.getTimezoneOffset() <= 0 ? '+' : '-') + pad(Math.floor(Math.abs(d.getTimezoneOffset()) / 60)) + ':' + pad(Math.abs(d.getTimezoneOffset()) % 60);
    }
  });

  reg('length-converter', {
    hint: '常用长度单位互转。',
    fields: [['数值', 'v', 'number', 1], ['从', 'from', 'select', 'km', unitOptions('length')], ['转换为', 'to', 'select', 'mile', unitOptions('length')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.length).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('length', v.to); }
  });

  reg('loan-calculator', {
    hint: '比较等额本息与等额本金两种还款方式。',
    fields: [['贷款金额', 'p', 'number', 1000000], ['年利率 %', 'r', 'number', 4.2], ['年限', 'y', 'number', 30]],
    run: v => {
      const p = num(v.p), r = num(v.r) / 100 / 12, n = Math.max(1, int(v.y, 30) * 12);
      const pay = r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n;
      const first = p / n + p * r, last = p / n + p * r / n, equalPrincipalTotal = p * r * (n + 1) / 2;
      return `等额本息月供：¥${fmt(pay, 2)}\n等额本息总利息：¥${fmt(pay * n - p, 2)}\n等额本金首月：¥${fmt(first, 2)}\n等额本金末月：¥${fmt(last, 2)}\n等额本金总利息：¥${fmt(equalPrincipalTotal, 2)}`;
    }
  });

  reg('logarithm-calculator', {
    hint: '计算自然对数、常用对数与任意底对数。',
    fields: [['真数', 'x', 'number', 100], ['底数', 'b', 'number', 10]],
    run: v => {
      const x = num(v.x), b = num(v.b, 10); if (x <= 0) return '真数必须大于 0'; if (b <= 0 || b === 1) return '底数必须大于 0 且不等于 1';
      return `ln(${x}) = ${fmt(Math.log(x), 6)}\nlog10(${x}) = ${fmt(Math.log10(x), 6)}\nlog${b}(${x}) = ${fmt(Math.log(x) / Math.log(b), 6)}`;
    }
  });

  reg('modulo-calculator', {
    hint: '求整除商与余数。',
    fields: [['被除数', 'a', 'number', 17], ['除数', 'b', 'number', 5]],
    run: v => { const a = num(v.a), b = num(v.b); if (!b) return '除数不能为 0'; return `商：${Math.trunc(a / b)}\n余数：${a % b}\n向下取整商：${Math.floor(a / b)}`; }
  });

  reg('number-to-words', {
    hint: '把数字转成中文表述。',
    fields: [['数字', 'n', 'number', 12345.67]],
    run: v => numToCn(num(v.n))
  });

  reg('pace-calculator', {
    hint: '按距离与用时计算配速和速度。',
    fields: [['距离（km）', 'd', 'number', 10], ['用时（如 01:05:30）', 't', 'text', '01:05:30']],
    run: v => {
      const p = String(v.t).split(':').map(Number); const sec = p.reduce((a, b) => a * 60 + b, 0);
      const d = num(v.d); if (!d || !sec) return '请输入有效距离与时间';
      const pace = sec / d, m = Math.floor(pace / 60), s = Math.round(pace % 60);
      return `平均配速：${pad(m)}:${pad(s)} /km\n平均速度：${fmt(d / (sec / 3600), 2)} km/h\n总秒数：${sec}`;
    }
  });

  const WORDS_A = ['聪明的', '安静的', '勇敢的', '温柔的', '闪亮的', '自由的', '快乐的', '幸运的'];
  const WORDS_B = ['小猫', '河流', '星空', '森林', '云朵', '灯塔', '花园', '海风'];
  reg('passphrase-generator', {
    hint: '生成易记但不易猜的中文口令短语。',
    fields: [['词语数量', 'n', 'number', 4], ['分隔符', 'sep', 'text', '-']],
    runLabel: '生成',
    run: v => Array.from({ length: Math.min(10, Math.max(2, int(v.n, 4))) }, () => pick(WORDS_A) + pick(WORDS_B)).join(v.sep || '-')
  });

  reg('password-generator', {
    hint: '使用浏览器加密随机数生成密码。',
    fields: [['长度', 'len', 'number', 16], ['大写字母', 'up', 'checkbox', true], ['小写字母', 'low', 'checkbox', true], ['数字', 'dig', 'checkbox', true], ['符号', 'sym', 'checkbox', true]],
    runLabel: '生成',
    run: v => {
      let chars = '';
      if (v.up) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      if (v.low) chars += 'abcdefghijklmnopqrstuvwxyz';
      if (v.dig) chars += '0123456789';
      if (v.sym) chars += '!@#$%^&*()-_=+[]{}';
      if (!chars) return '请至少选择一种字符';
      const bytes = cryptoBytes(Math.min(256, Math.max(1, int(v.len, 16))));
      return Array.from(bytes, b => chars[b % chars.length]).join('');
    }
  });

  reg('percentage-calculator', {
    hint: '计算某数占总数的百分比，或按百分比求部分值。',
    fields: [['总数', 'total', 'number', 1000], ['百分比', 'p', 'number', 25]],
    run: v => { const t = num(v.total), p = num(v.p); return `${p}% 的 ${t} = ${fmt(t * p / 100, 4)}\n${fmt(t * p / 100, 4)} 占 ${t} 的 ${p}%`; }
  });

  reg('percentage-change', {
    hint: '计算从旧值到新值的变化率。',
    fields: [['原值', 'a', 'number', 100], ['新值', 'b', 'number', 125]],
    run: v => { const a = num(v.a), b = num(v.b); if (!a) return '原值不能为 0'; const d = b - a; return `变化量：${fmt(d, 4)}\n变化率：${fmt(d / a * 100, 2)}%`; }
  });

  reg('pin-generator', {
    hint: '生成随机数字 PIN。',
    fields: [['位数', 'len', 'number', 6]],
    runLabel: '生成',
    run: v => Array.from(cryptoBytes(Math.min(32, Math.max(1, int(v.len, 6)))), b => b % 10).join('')
  });

  reg('prime-checker', {
    hint: '判断一个整数是否为质数。',
    fields: [['数字', 'n', 'number', 97]],
    run: v => {
      const n = int(v.n); if (n < 2) return `${n} 不是质数`;
      let p = n === 2;
      for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; }
      const factors = []; let x = n;
      for (let i = 2; i * i <= x; i++) while (x % i === 0) { factors.push(i); x /= i; }
      if (x > 1) factors.push(x);
      return `${n} 是${p ? '' : '合数，不是'}质数\n质因数分解：${factors.join(' × ') || n}`;
    }
  });

  reg('proportion-calculator', {
    hint: '按 a:b = c:x 求未知项。',
    fields: [['a', 'a', 'number', 2], ['b', 'b', 'number', 3], ['c', 'c', 'number', 10]],
    run: v => {
      const a = num(v.a); if (!a) return 'a 不能为 0';
      const x = num(v.b) * num(v.c) / a;
      return `a:b = c:x\n${v.a}:${v.b} = ${v.c}:${fmt(x, 4)}\nx = ${fmt(x, 4)}`;
    }
  });

  reg('quadratic-solver', {
    hint: '求解 ax² + bx + c = 0。',
    fields: [['a', 'a', 'number', 1], ['b', 'b', 'number', -5], ['c', 'c', 'number', 6]],
    run: v => {
      const a = num(v.a), b = num(v.b), c = num(v.c); if (!a) return 'a 不能为 0';
      const d = b * b - 4 * a * c;
      if (d > 0) return `判别式：${d}\nx₁ = ${fmt((-b + Math.sqrt(d)) / (2 * a), 6)}\nx₂ = ${fmt((-b - Math.sqrt(d)) / (2 * a), 6)}`;
      if (Math.abs(d) < 1e-12) return `判别式：0\n重根 x = ${fmt(-b / (2 * a), 6)}`;
      return `判别式：${d}\n无实数根\n复数根：${fmt(-b / (2 * a), 4)} ± ${fmt(Math.sqrt(-d) / (2 * Math.abs(a)), 4)}i`;
    }
  });

  reg('random-base64', {
    hint: '生成安全随机 Base64 字符串。',
    fields: [['字节数', 'n', 'number', 24]],
    runLabel: '生成',
    run: v => btoa(String.fromCharCode(...cryptoBytes(Math.min(1024, Math.max(1, int(v.n, 24))))))
  });

  reg('random-color', {
    hint: '生成随机颜色及 CSS 色值。',
    fields: [['数量', 'n', 'number', 6]],
    runLabel: '生成',
    run: v => Array.from({ length: Math.min(30, Math.max(1, int(v.n, 6))) }, () => {
      const [r, g, b] = cryptoBytes(3);
      const hex = '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
      return `${hex}  rgb(${r}, ${g}, ${b})`;
    }).join('\n')
  });

  reg('random-hex', {
    hint: '生成随机十六进制字符串。',
    fields: [['字符长度', 'n', 'number', 16]],
    runLabel: '生成',
    run: v => randHex(Math.min(256, Math.max(1, int(v.n, 16))))
  });

  const CN_SURNAMES = '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤'.split('');
  const CN_NAMES = '伟芳娜秀英敏静丽强磊军洋勇艳杰娟涛明超秀霞平刚桂兰文辉力俊峰建华慧颖嘉怡宇轩子涵梓涵思远雨桐晨曦一诺浩宇'.split('');
  const EN_FIRST = ['Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Sophia', 'Mason', 'Mia', 'Lucas'];
  const EN_LAST = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor'];
  reg('random-name', {
    hint: '生成随机中文或英文姓名。',
    fields: [['数量', 'n', 'number', 10], ['类型', 'type', 'select', 'cn', [['cn', '中文姓名'], ['en', '英文姓名']]]],
    runLabel: '生成',
    run: v => Array.from({ length: Math.min(100, Math.max(1, int(v.n, 10))) }, () => v.type === 'cn' ? pick(CN_SURNAMES) + pick(CN_NAMES) : pick(EN_FIRST) + ' ' + pick(EN_LAST)).join('\n')
  });

  reg('random-number', {
    hint: '生成指定范围内的随机整数。',
    fields: [['最小值', 'min', 'number', 1], ['最大值', 'max', 'number', 100], ['数量', 'n', 'number', 10]],
    runLabel: '生成',
    run: v => {
      let a = int(v.min), b = int(v.max); if (a > b) [a, b] = [b, a];
      return Array.from({ length: Math.min(500, Math.max(1, int(v.n, 10))) }, () => randInt(a, b)).join('\n');
    }
  });

  reg('random-picker', {
    hint: '每行一个选项，随机抽取。',
    fields: [['选项列表', 'list', 'textarea', '苹果\n香蕉\n橙子\n葡萄'], ['抽取次数', 'n', 'number', 1]],
    runLabel: '抽取',
    run: v => {
      const a = String(v.list).split(/\n/).map(s => s.trim()).filter(Boolean);
      if (!a.length) return '请先输入选项';
      return Array.from({ length: Math.min(50, Math.max(1, int(v.n, 1))) }, () => pick(a)).join('\n');
    }
  });

  reg('ratio-calculator', {
    hint: '化简比例，并按比例分配总量。',
    fields: [['比例 A', 'a', 'number', 2], ['比例 B', 'b', 'number', 3], ['待分配总量', 'total', 'number', 1000]],
    run: v => {
      const a = num(v.a), b = num(v.b), g = gcd(a, b);
      const t = num(v.total), sum = a + b;
      return `化简比例：${a / g} : ${b / g}\n分配 A：${fmt(t * a / sum, 2)}\n分配 B：${fmt(t * b / sum, 2)}`;
    }
  });

  reg('relative-time', {
    hint: '把日期转换为相对当前时间的表述。',
    fields: [['日期时间', 'd', 'datetime-local', new Date().toISOString().slice(0, 16)]],
    run: v => {
      const d = parseDate(v.d); if (!d) return '请选择日期时间';
      const diff = (d - Date.now()) / 1000, abs = Math.abs(diff);
      const units = [['年', 31536000], ['个月', 2592000], ['天', 86400], ['小时', 3600], ['分钟', 60], ['秒', 1]];
      for (const [name, sec] of units) if (abs >= sec) return `${Math.round(abs / sec)} ${name}${diff >= 0 ? '后' : '前'}`;
      return '刚刚';
    }
  });

  reg('resolution-calculator', {
    hint: '计算分辨率、像素量、比例与打印尺寸。',
    fields: [['宽度', 'w', 'number', 1920], ['高度', 'h', 'number', 1080], ['DPI', 'dpi', 'number', 96]],
    run: v => {
      const w = num(v.w), h = num(v.h), g = gcd(w, h), dpi = num(v.dpi, 96);
      return `像素总量：${(w * h).toLocaleString()} px\n约 ${fmt(w * h / 1e6, 2)} MP\n宽高比：${w / g}:${h / g}\n打印尺寸：${fmt(w / dpi, 2)} × ${fmt(h / dpi, 2)} 英寸`;
    }
  });

  reg('roman-numerals', {
    hint: '数字与罗马数字互转（1–3999）。',
    fields: [['输入', 'v', 'text', '2026']],
    run: v => {
      const s = String(v.v).trim();
      if (/^\d+$/.test(s)) return toRoman(+s);
      const n = fromRoman(s);
      return Number.isNaN(n) ? '请输入数字或罗马数字' : String(n);
    }
  });

  reg('rule-of-72', {
    hint: '用 72 法则估算投资翻倍时间。',
    fields: [['年化收益率 %', 'r', 'number', 8]],
    run: v => { const r = num(v.r); if (!r) return '收益率不能为 0'; return `约 ${fmt(72 / r, 2)} 年翻倍\n精确值：${fmt(Math.log(2) / Math.log(1 + r / 100), 2)} 年`; }
  });

  reg('savings-goal', {
    hint: '按月存款与年化收益估算达成时间。',
    fields: [['目标金额', 'goal', 'number', 1000000], ['每月存入', 'pmt', 'number', 3000], ['年化收益率 %', 'r', 'number', 3]],
    run: v => {
      const goal = num(v.goal), pmt = num(v.pmt), r = num(v.r) / 100 / 12;
      if (pmt <= 0) return '每月存入必须大于 0';
      let bal = 0;
      for (let m = 1; m <= 1200; m++) { bal = bal * (1 + r) + pmt; if (bal >= goal) return `需要 ${m} 个月（约 ${fmt(m / 12, 1)} 年）\n到期金额：¥${fmt(bal, 2)}`; }
      return '100 年内无法达成，请提高月存款或降低目标';
    }
  });

  const SCI_FIELDS = [['表达式', 'expr', 'text', 'sin(30)+sqrt(16)*2'], ['角度制', 'deg', 'select', 'deg', [['deg', '角度'], ['rad', '弧度']]], ['小数位', 'p', 'number', 8]];
  const sciRun = v => { try { const r = safeCalc(v.expr, v.deg); if (!Number.isFinite(r)) return '结果不是有限数字'; return `结果：${fmt(r, Math.min(12, Math.max(0, int(v.p, 8))))}\n科学计数法：${Number(r).toExponential(6)}`; } catch (e) { return '计算失败：' + e.message; } };
  reg('scientific-calculator', { hint: '支持 + - * / ^、括号与常用函数。函数名：sin cos tan sqrt ln log abs pow 等。', fields: SCI_FIELDS, run: sciRun });
  reg('scientific-calculator-pro', { hint: '科学计算器增强版：支持角度/弧度、括号、幂函数与常用数学函数。', fields: SCI_FIELDS, run: sciRun });

  reg('sip-calculator', {
    hint: '基金定投未来价值估算。',
    fields: [['每月定投', 'pmt', 'number', 1000], ['年化收益率 %', 'r', 'number', 8], ['年数', 'y', 'number', 10]],
    run: v => {
      const p = num(v.pmt), r = num(v.r) / 100 / 12, n = Math.max(1, int(v.y, 10) * 12);
      const fv = r ? p * (Math.pow(1 + r, n) - 1) / r : p * n;
      return `期末价值：¥${fmt(fv, 2)}\n累计投入：¥${fmt(p * n, 2)}\n收益：¥${fmt(fv - p * n, 2)}`;
    }
  });

  reg('speed-converter', {
    hint: '常用速度单位互转。',
    fields: [['数值', 'v', 'number', 100], ['从', 'from', 'select', 'kmh', unitOptions('speed')], ['转换为', 'to', 'select', 'ms', unitOptions('speed')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.speed).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('speed', v.to); }
  });

  reg('split-bill', {
    hint: '按人数、税费与小费分摊账单。',
    fields: [['账单金额', 'total', 'number', 600], ['人数', 'n', 'number', 4], ['税率 %', 'tax', 'number', 0], ['小费 %', 'tip', 'number', 10]],
    run: v => {
      const n = Math.max(1, int(v.n, 1)), t = num(v.total) * (1 + num(v.tax) / 100), tip = t * num(v.tip) / 100;
      return `含税金额：¥${fmt(t, 2)}\n小费：¥${fmt(tip, 2)}\n总额：¥${fmt(t + tip, 2)}\n人均：¥${fmt((t + tip) / n, 2)}`;
    }
  });

  reg('temperature-converter', {
    hint: '摄氏度、华氏度与开尔文互转。',
    fields: [['数值', 'v', 'number', 25], ['从', 'from', 'select', 'C', [['C', '摄氏度'], ['F', '华氏度'], ['K', '开尔文']]], ['转换为', 'to', 'select', 'F', [['C', '摄氏度'], ['F', '华氏度'], ['K', '开尔文']]]],
    run: v => {
      let c = num(v.v);
      if (v.from === 'F') c = (c - 32) * 5 / 9;
      if (v.from === 'K') c -= 273.15;
      let out = c;
      if (v.to === 'F') out = c * 9 / 5 + 32;
      if (v.to === 'K') out = c + 273.15;
      return `${fmt(out, 4)} ${v.to === 'C' ? '°C' : v.to === 'F' ? '°F' : 'K'}`;
    }
  });

  reg('time-calculator', {
    hint: '对两组时分秒进行加减运算。',
    fields: [['小时 A', 'h1', 'number', 2], ['分钟 A', 'm1', 'number', 30], ['秒 A', 's1', 'number', 0], ['运算', 'op', 'select', '+', ['+', '-']], ['小时 B', 'h2', 'number', 1], ['分钟 B', 'm2', 'number', 45], ['秒 B', 's2', 'number', 20]],
    run: v => {
      const a = num(v.h1) * 3600 + num(v.m1) * 60 + num(v.s1);
      const b = num(v.h2) * 3600 + num(v.m2) * 60 + num(v.s2);
      const r = v.op === '-' ? a - b : a + b;
      const sign = r < 0 ? '-' : ''; let x = Math.abs(r);
      const h = Math.floor(x / 3600); x %= 3600; const m = Math.floor(x / 60), s = x % 60;
      return `${sign}${pad(h)}:${pad(m)}:${pad(s)}\n总秒数：${r}`;
    }
  });

  reg('tip-calculator', {
    hint: '计算小费与人均分摊。',
    fields: [['账单金额', 'bill', 'number', 200], ['小费 %', 'tip', 'number', 15], ['人数', 'n', 'number', 2]],
    run: v => {
      const b = num(v.bill), t = b * num(v.tip) / 100, n = Math.max(1, int(v.n, 1));
      return `小费：¥${fmt(t, 2)}\n总额：¥${fmt(b + t, 2)}\n人均：¥${fmt((b + t) / n, 2)}`;
    }
  });

  reg('unit-converter', {
    hint: '通用单位换算，切换类别后会自动更新单位列表。',
    fields: [['类别', 'group', 'select', 'length', [['length', '长度'], ['weight', '重量'], ['area', '面积'], ['volume', '体积'], ['speed', '速度'], ['bytes', '存储']]], ['数值', 'v', 'number', 1], ['从', 'from', 'select', 'km', []], ['转换为', 'to', 'select', 'mile', []]],
    onRender: root => {
      const group = $('#ex_group', root), from = $('#ex_from', root), to = $('#ex_to', root);
      function refresh() {
        const opts = unitOptions(group.value).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
        from.innerHTML = opts; to.innerHTML = opts;
        if (UNITS[group.value].km) { from.value = 'km'; to.value = 'mile'; }
        else { const keys = Object.keys(UNITS[group.value]); from.value = keys[0]; to.value = keys[1] || keys[0]; }
        from.dispatchEvent(new Event('change'));
      }
      group.addEventListener('change', refresh); refresh();
    },
    run: v => {
      const g = v.group;
      if (g === 'temperature') return '请使用温度换算工具';
      const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS[g]).map(([k, x]) => [k, x[0]])));
      return fmt(r, 6) + ' ' + unitName(g, v.to);
    }
  });

  reg('unit-price', {
    hint: '比较两份商品哪个单位价格更低。',
    fields: [['商品 A 价格', 'p1', 'number', 30], ['商品 A 数量', 'q1', 'number', 500], ['单位 A', 'u1', 'text', 'g'], ['商品 B 价格', 'p2', 'number', 45], ['商品 B 数量', 'q2', 'number', 750], ['单位 B', 'u2', 'text', 'g']],
    run: v => {
      const a = num(v.p1) / num(v.q1, 1), b = num(v.p2) / num(v.q2, 1);
      const better = Math.abs(a - b) < 1e-9 ? '两者相同' : a < b ? '商品 A 更划算' : '商品 B 更划算';
      return `A：¥${fmt(a, 4)} / ${v.u1}\nB：¥${fmt(b, 4)} / ${v.u2}\n结论：${better}`;
    }
  });

  reg('volume-converter', {
    hint: '常用体积单位互转。',
    fields: [['数值', 'v', 'number', 1], ['从', 'from', 'select', 'l', unitOptions('volume')], ['转换为', 'to', 'select', 'gal', unitOptions('volume')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.volume).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('volume', v.to); }
  });

  reg('week-number', {
    hint: '查询日期所在周与 ISO 周数。',
    fields: [['日期', 'd', 'date', new Date().toISOString().slice(0, 10)]],
    run: v => {
      const d = parseDate(v.d); if (!d) return '请选择日期';
      const [y, w] = isoWeek(d);
      return `日期：${dateText(d)} 星期${weekName(d)}\nISO 周：${y}-W${pad(w)}\n年内第 ${Math.ceil((d - new Date(d.getFullYear(), 0, 1)) / 86400000 / 7)} 周`;
    }
  });

  reg('weight-converter', {
    hint: '常用重量单位互转。',
    fields: [['数值', 'v', 'number', 1], ['从', 'from', 'select', 'kg', unitOptions('weight')], ['转换为', 'to', 'select', 'lb', unitOptions('weight')]],
    run: v => { const r = convert(num(v.v), v.from, v.to, Object.fromEntries(Object.entries(UNITS.weight).map(([k, x]) => [k, x[0]]))); return fmt(r, 6) + ' ' + unitName('weight', v.to); }
  });

  reg('weighted-average', {
    hint: '数值与权重按逗号或换行一一对应。',
    fields: [['数值', 'vals', 'textarea', '85, 90, 78'], ['权重', 'ws', 'textarea', '3, 2, 5']],
    run: v => {
      const a = String(v.vals).split(/[\s,，]+/).filter(Boolean).map(Number);
      const w = String(v.ws).split(/[\s,，]+/).filter(Boolean).map(Number);
      if (a.length !== w.length || !a.length) return '数值和权重数量必须一致';
      const sum = w.reduce((x, y) => x + y, 0);
      return `加权平均：${fmt(a.reduce((s, x, i) => s + x * w[i], 0) / sum, 4)}\n权重总和：${sum}`;
    }
  });

  reg('working-days', {
    hint: '计算两个日期之间的工作日数量（默认含首尾）。',
    fields: [['开始日期', 'a', 'date', '2026-01-01'], ['结束日期', 'b', 'date', '2026-01-31'], ['包含首尾', 'inc', 'checkbox', true]],
    run: v => {
      const a = parseDate(v.a), b = parseDate(v.b); if (!a || !b) return '请选择日期';
      let lo = new Date(Math.min(a, b)), hi = new Date(Math.max(a, b));
      if (!v.inc) { lo.setDate(lo.getDate() + 1); }
      let count = 0;
      for (let d = new Date(lo); d <= hi; d.setDate(d.getDate() + 1)) if (d.getDay() !== 0 && d.getDay() !== 6) count++;
      return `工作日：${count} 天\n自然日：${Math.round((hi - lo) / 86400000) + (v.inc ? 1 : 0)} 天`;
    }
  });

  function mountGeneric(slug, cfg, root) {
    shell(root, cfg);
    if (cfg.onRender) cfg.onRender(root);
    const run = () => {
      try {
        const out = cfg.run(values(root, cfg), root);
        $('#exResult', root).textContent = out == null ? '' : String(out);
      } catch (e) { $('#exResult', root).textContent = '计算失败：' + e.message; }
    };
    $$('.field input,.field select,.field textarea', root).forEach(el => {
      el.addEventListener('input', run); el.addEventListener('change', run);
    });
    $('#exRun', root).onclick = run;
    $('#exCopy', root).onclick = () => copyText($('#exResult', root).textContent);
    $('#exDownload', root).onclick = () => downloadText($('#exResult', root).textContent, slug + '.txt');
    run();
  }

  function mountClock(root, type) {
    const cfg = {
      countdown: { title: '倒计时', fields: [['目标时间', 'target', 'datetime-local', new Date(Date.now() + 3600000).toISOString().slice(0, 16)]], buttons: ['开始', '暂停', '重置'] },
      timer: { title: '计时器', fields: [['分钟', 'min', 'number', 5], ['秒', 'sec', 'number', 0]], buttons: ['开始', '暂停', '重置'] },
      stopwatch: { title: '秒表', fields: [], buttons: ['开始', '计次', '重置'] },
      pomodoro: { title: '番茄钟', fields: [['专注分钟', 'focus', 'number', 25], ['休息分钟', 'rest', 'number', 5]], buttons: ['开始', '暂停', '重置'] }
    }[type];
    root.innerHTML = `<div class="notice">${cfg.title} · 本地计时，不上传任何数据。</div>
      <div class="grid-2"><div>${cfg.fields.map(fieldHtml).join('')}</div>
      <div><div class="ex-clock" id="exClock">00:00:00</div><div class="ex-clock-sub" id="exClockSub">${type === 'pomodoro' ? '准备开始' : '准备就绪'}</div><pre id="exLaps" class="ex-laps"></pre></div></div>
      <div class="toolbar">${cfg.buttons.map((b, i) => `<button class="btn ${i === 0 ? 'btn-primary' : ''}" id="exBtn${i}">${b}</button>`).join('')}</div>`;
    let timer = null, remaining = 0, running = false, laps = [], cycles = 0;

    const pad3 = n => String(Math.floor(n)).padStart(2, '0');
    const hms = s => `${pad3(s / 3600)}:${pad3((s % 3600) / 60)}:${pad3(s % 60)}`;
    function beep() { try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); o.frequency.value = 880; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .18); } catch {} }
    function paint() { $('#exClock', root).textContent = hms(Math.max(0, remaining)); }
    function stop() { running = false; clearInterval(timer); timer = null; }
    function tick() {
      if (!root.isConnected) { stop(); return; }
      if (type === 'stopwatch') remaining += 0.1;
      else remaining -= 0.1;
      if (remaining <= 0) { remaining = 0; stop(); beep();
        $('#exClockSub', root).textContent = type === 'pomodoro' ? (cycles % 2 === 0 ? '该休息了' : '休息结束') : '时间到';
        if (type === 'pomodoro') { cycles++; remaining = (cycles % 2 ? num($('#ex_rest', root).value, 5) : num($('#ex_focus', root).value, 25)) * 60; paint(); }
        return;
      }
      paint();
    }
    function start() {
      if (running) return;
      if (type === 'countdown') {
        const d = parseDate($('#ex_target', root).value); if (!d) return toast('请选择目标时间');
        remaining = Math.max(0, (d - Date.now()) / 1000);
      } else if (!timer) {
        if (type === 'timer') remaining = num($('#ex_min', root).value, 0) * 60 + num($('#ex_sec', root).value, 0);
        else if (type === 'pomodoro' && !remaining) remaining = num($('#ex_focus', root).value, 25) * 60;
      }
      running = true; timer = setInterval(tick, 100); paint();
      $('#exClockSub', root).textContent = '运行中';
    }
    $('#exBtn0', root).onclick = start;
    $('#exBtn1', root).onclick = () => {
      if (type === 'stopwatch' && running) { laps.push(hms(remaining)); $('#exLaps', root).textContent = laps.map((x, i) => `计次 ${i + 1}: ${x}`).join('\n'); }
      else stop(), $('#exClockSub', root).textContent = '已暂停';
    };
    $('#exBtn2', root).onclick = () => { stop(); remaining = 0; laps = []; cycles = 0; paint(); $('#exLaps', root).textContent = ''; $('#exClockSub', root).textContent = '准备就绪'; };
    paint();
  }

  const CITIES = [
    ['北京', 'Asia/Shanghai'], ['上海', 'Asia/Shanghai'], ['东京', 'Asia/Tokyo'], ['首尔', 'Asia/Seoul'],
    ['新加坡', 'Asia/Singapore'], ['曼谷', 'Asia/Bangkok'], ['迪拜', 'Asia/Dubai'], ['伦敦', 'Europe/London'],
    ['巴黎', 'Europe/Paris'], ['柏林', 'Europe/Berlin'], ['纽约', 'America/New_York'], ['洛杉矶', 'America/Los_Angeles'],
    ['旧金山', 'America/Los_Angeles'], ['悉尼', 'Australia/Sydney'], ['奥克兰', 'Pacific/Auckland']
  ];
  function cityTime(zone) {
    const now = new Date();
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).formatToParts(now);
      const get = t => parts.find(p => p.type === t).value;
      const asUTC = Date.UTC(+get('year'), +get('month') - 1, +get('day'), +get('hour'), +get('minute'), +get('second'));
      const offMin = Math.round((asUTC - Math.floor(now.getTime() / 1000) * 1000) / 60000);
      const off = offMin / 60;
      return `${get('hour')}:${get('minute')}:${get('second')}  UTC${off >= 0 ? '+' : ''}${off}`;
    } catch { return '—'; }
  }
  function mountWorldClock(root, single) {
    root.innerHTML = `<div class="notice">${single ? '选择城市查看当前时间与 UTC 偏移。' : '多个城市时间实时对照。'}</div>
      ${single ? `<div class="field"><label>城市</label><select id="exCity">${CITIES.map(([n, z]) => `<option value="${z}">${n}</option>`).join('')}</select></div>` : ''}
      <div class="ex-cities" id="exCities"></div>`;
    function paint() {
      const rows = single ? CITIES.filter(c => c[1] === $('#exCity', root).value) : CITIES;
      $('#exCities', root).innerHTML = rows.map(([n, z]) => `<div class="ex-city"><strong>${n}</strong><span>${cityTime(z)}</span></div>`).join('');
    }
    if (single) $('#exCity', root).onchange = paint;
    paint();
    const id = setInterval(() => { if (!root.isConnected) { clearInterval(id); return; } paint(); }, 1000);
  }

  function mountQrScanner(root) {
    root.innerHTML = `<div class="notice">需要允许摄像头权限；识别在浏览器本地完成。</div>
      <div class="toolbar"><button class="btn btn-primary" id="exScanStart">开启摄像头</button><button class="btn" id="exScanStop">停止</button></div>
      <div class="ex-scan"><video id="exVideo" playsinline muted></video><canvas id="exScanCanvas" hidden></canvas></div>
      <div class="result"><pre id="exResult">等待扫描…</pre></div>`;
    let stream = null, raf = null;
    function stop() {
      if (raf) cancelAnimationFrame(raf); raf = null;
      if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
      $('#exVideo', root).srcObject = null;
    }
    $('#exScanStop', root).onclick = () => { stop(); $('#exResult', root).textContent = '已停止'; };
    $('#exScanStart', root).onclick = async () => {
      if (!('BarcodeDetector' in window)) { $('#exResult', root).textContent = '当前浏览器不支持 BarcodeDetector，请使用 Chrome/Edge 最新版本。'; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const video = $('#exVideo', root); video.srcObject = stream; await video.play();
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a'] });
        const loop = async () => {
          if (!root.isConnected || !stream) return;
          if (video.readyState >= 2) {
            const cv = $('#exScanCanvas', root); cv.width = video.videoWidth; cv.height = video.videoHeight;
            cv.getContext('2d').drawImage(video, 0, 0);
            try { const codes = await detector.detect(cv); if (codes.length) { $('#exResult', root).textContent = codes.map(c => c.rawValue).join('\n'); stop(); return; } } catch {}
          }
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch (e) { $('#exResult', root).textContent = '无法开启摄像头：' + e.message; }
    };
  }

  function mountWifiQr(root) {
    root.innerHTML = `<div class="notice">生成可扫码连接的 Wi-Fi 二维码，信息不会上传。</div>
      <div class="grid-2"><div>
        <div class="field"><label>网络名称 SSID</label><input id="exSsid" type="text" value=""></div>
        <div class="field"><label>密码</label><input id="exPass" type="text" value=""></div>
        <div class="field"><label>加密方式</label><select id="exEnc"><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option><option value="nopass">无密码</option></select></div>
        <div class="field"><label>隐藏网络</label><input id="exHidden" type="checkbox"></div>
        <div class="toolbar"><button class="btn btn-primary" id="exMake">生成二维码</button><button class="btn" id="exSave">下载 PNG</button></div>
      </div><div><div class="ex-qr"><canvas id="exQrCanvas"></canvas></div><div class="result"><pre id="exResult"></pre></div></div></div>`;
    function text() {
      const escQr = s => String(s).replace(/([\\;,:"])/g, '\\$1');
      return `WIFI:T:${$('#exEnc', root).value};S:${escQr($('#exSsid', root).value)};P:${escQr($('#exPass', root).value)};H:${$('#exHidden', root).checked ? 'true' : 'false'};;`;
    }
    function make() {
      const t = text(); $('#exResult', root).textContent = t;
      if (!window.QRCode) return toast('二维码库尚未加载');
      QRCode.toCanvas($('#exQrCanvas', root), t, { width: 320, margin: 2 }).catch(e => toast('生成失败：' + e.message));
    }
    $('#exMake', root).onclick = make;
    $('#exSave', root).onclick = () => { const cv = $('#exQrCanvas', root); const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'wifi-qr.png'; a.click(); };
    make();
  }

  const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const EAN_R = EAN_L.map(s => s.split('').map(c => c === '0' ? '1' : '0').join(''));
  const EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  function checkDigit(digits) {
    let sum = 0;
    for (let i = digits.length - 1, w = 1; i >= 0; i--, w++) sum += (+digits[i]) * (w % 2 ? 3 : 1);
    return (10 - sum % 10) % 10;
  }
  function drawBarcode(root, type) {
    const digits = String($('#exCode', root).value).replace(/\D/g, '');
    const need = type === 'ean' ? 12 : 11;
    if (digits.length !== need) { $('#exResult', root).textContent = `请输入 ${need} 位数字`; return; }
    const full = digits + checkDigit(digits);
    let bits = '101';
    if (type === 'ean') {
      const parity = EAN_PARITY[+full[0]];
      for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? EAN_L : EAN_G)[+full[i]];
      bits += '01010';
      for (let i = 7; i <= 12; i++) bits += EAN_R[+full[i]];
    } else {
      for (let i = 0; i <= 5; i++) bits += EAN_L[+full[i]];
      bits += '01010';
      for (let i = 6; i <= 11; i++) bits += EAN_R[+full[i]];
    }
    bits += '101';
    const cv = $('#exBarcode', root), unit = 2, quiet = 20;
    cv.width = quiet * 2 + bits.length * unit; cv.height = 120;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#111';
    for (let i = 0; i < bits.length; i++) if (bits[i] === '1') x.fillRect(quiet + i * unit, 8, unit, 88);
    x.font = '16px monospace'; x.textAlign = 'center'; x.fillText(full, cv.width / 2, 116);
    $('#exResult', root).textContent = `完整编码：${full}\n校验位：${full.slice(-1)}`;
  }
  function mountBarcode(root, type) {
    root.innerHTML = `<div class="notice">${type === 'ean' ? '输入 12 位数字，自动生成 EAN-13（含校验位）。' : '输入 11 位数字，自动生成 UPC-A（含校验位）。'}</div>
      <div class="field"><label>数字编码</label><input id="exCode" type="text" value="${type === 'ean' ? '690123456789' : '03600029145'}" maxlength="${type === 'ean' ? 12 : 11}"></div>
      <div class="toolbar"><button class="btn btn-primary" id="exDraw">生成条码</button><button class="btn" id="exSave">下载 PNG</button></div>
      <div class="ex-qr"><canvas id="exBarcode"></canvas></div><div class="result"><pre id="exResult"></pre></div>`;
    $('#exDraw', root).onclick = () => drawBarcode(root, type);
    $('#exCode', root).oninput = () => drawBarcode(root, type);
    $('#exSave', root).onclick = () => { const a = document.createElement('a'); a.href = $('#exBarcode', root).toDataURL('image/png'); a.download = type + '-barcode.png'; a.click(); };
    drawBarcode(root, type);
  }

  const ALIAS = {
    'audio-waveform': 'waveform-viewer',
    'exif-viewer': 'image-metadata',
    'exif-remover': 'remove-metadata',
    'jwt-inspect': 'jwt-decoder',
    'gif-maker-media': 'gif-maker'
  };
  const CUSTOM = {
    'countdown-timer': r => mountClock(r, 'countdown'),
    'timer': r => mountClock(r, 'timer'),
    'stopwatch': r => mountClock(r, 'stopwatch'),
    'pomodoro-timer': r => mountClock(r, 'pomodoro'),
    'world-clock': r => mountWorldClock(r, false),
    'timezone-converter': r => mountWorldClock(r, true),
    'qr-scanner': mountQrScanner,
    'wifi-qr': mountWifiQr,
    'ean-barcode': r => mountBarcode(r, 'ean'),
    'upc-barcode': r => mountBarcode(r, 'upc')
  };

  const baseMount = window.Engines && window.Engines.mount ? window.Engines.mount.bind(window.Engines) : null;

  window.ExtraEngines = {
    handles(s) { return s in CONFIG || s in CUSTOM || s in ALIAS; },
    mount(tool, root) {
      const s = tool.slug;
      if (s in ALIAS && baseMount) return baseMount(Object.assign({}, tool, { slug: ALIAS[s] }), root);
      if (s in CUSTOM) return CUSTOM[s](root);
      if (s in CONFIG) return mountGeneric(s, CONFIG[s], root);
      if (baseMount) return baseMount(tool, root);
      root.innerHTML = '<div class="notice error">工具引擎未加载</div>';
    }
  };

  if (window.Engines && window.Engines.mount) {
    window.Engines.mount = function (tool, root) {
      if (window.ExtraEngines.handles(tool.slug)) return window.ExtraEngines.mount(tool, root);
      return baseMount(tool, root);
    };
  }
})();
