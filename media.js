/* 方寸工坊 · 真实音视频工具引擎 */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = s => window.toast && window.toast(s);
  const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  const int = (v, d = 0) => Math.trunc(num(v, d));
  const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  function fieldsHtml(fields) {
    return fields.map(f => {
      const [label, id, type = 'text', def = '', opts = []] = f;
      let c;
      if (type === 'select') c = `<select id="mp_${id}">${opts.map(o => Array.isArray(o) ? o : [o, o]).map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(def) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
      else if (type === 'textarea') c = `<textarea id="mp_${id}" class="small">${esc(def)}</textarea>`;
      else c = `<input id="mp_${id}" type="${type}" value="${esc(def)}"${type === 'number' ? ' step="any"' : ''}>`;
      return `<div class="field"><label>${esc(label)}</label>${c}</div>`;
    }).join('');
  }
  function readFields(root, fields) {
    const o = {}; fields.forEach(f => { const el = $('#mp_' + f[1], root); o[f[1]] = el ? el.value : ''; }); return o;
  }

  async function decodeAudio(ctx, file) {
    const buf = await file.arrayBuffer();
    return await ctx.decodeAudioData(buf);
  }

  function wavBlob(buffer, targetRate) {
    const rate = targetRate || buffer.sampleRate;
    let source = buffer;
    if (targetRate && targetRate !== buffer.sampleRate) source = resample(buffer, targetRate / buffer.sampleRate);
    const ch = source.numberOfChannels, len = source.length;
    const data = Array.from({ length: ch }, (_, i) => source.getChannelData(i));
    const bytes = 44 + len * ch * 2, ab = new ArrayBuffer(bytes), dv = new DataView(ab);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); str(8, 'WAVE'); str(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * ch * 2, true);
    dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, len * ch * 2, true);
    let off = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) {
      let v = Math.max(-1, Math.min(1, data[c][i]));
      dv.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true); off += 2;
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  function resample(buffer, ratio) {
    const len = Math.max(1, Math.floor(buffer.length / ratio));
    const ctx = new OfflineAudioContext(1, 1, buffer.sampleRate);
    const out = ctx.createBuffer(buffer.numberOfChannels, len, buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c), dst = out.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const pos = i * ratio, i0 = Math.floor(pos), f = pos - i0, a = src[i0] || 0, b = src[i0 + 1] || a;
        dst[i] = a + (b - a) * f;
      }
    }
    return out;
  }

  function timeStretch(buffer, speed) {
    if (Math.abs(speed - 1) < .001) return buffer;
    const ctx = new OfflineAudioContext(1, 1, buffer.sampleRate);
    const N = 2048, Ha = 1024, Hs = Math.max(1, Math.round(Ha / speed));
    const outLen = Math.max(N, Math.floor((buffer.length - N) / Ha) * Hs + N);
    const out = ctx.createBuffer(buffer.numberOfChannels, outLen, buffer.sampleRate);
    const win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)));
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c), dst = out.getChannelData(c);
      const norm = new Float32Array(outLen);
      for (let k = 0, pos = 0; pos + N <= src.length; k++, pos = k * Ha) {
        const d = k * Hs; if (d + N > outLen) break;
        for (let i = 0; i < N; i++) { dst[d + i] += src[pos + i] * win[i]; norm[d + i] += win[i]; }
      }
      for (let i = 0; i < outLen; i++) dst[i] = norm[i] > .0001 ? dst[i] / norm[i] : 0;
    }
    return out;
  }

  function pitchShift(buffer, semis) {
    if (!semis) return buffer;
    const ratio = Math.pow(2, semis / 12);
    const fast = resample(buffer, ratio);
    return timeStretch(fast, ratio);
  }

  function normalizeBuffer(buffer, peak) {
    const out = new OfflineAudioContext(1, 1, buffer.sampleRate).createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    let max = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) for (const v of buffer.getChannelData(c)) max = Math.max(max, Math.abs(v));
    const g = max > .0001 ? peak / max : 1;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c), dst = out.getChannelData(c);
      for (let i = 0; i < src.length; i++) dst[i] = Math.max(-1, Math.min(1, src[i] * g));
    }
    return out;
  }

  function monoBuffer(buffer, mode) {
    const m = mode === 'swap' ? Math.min(2, buffer.numberOfChannels) : 1;
    const out = new OfflineAudioContext(1, 1, buffer.sampleRate).createBuffer(m, buffer.length, buffer.sampleRate);
    const chans = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    if (m === 1) {
      const dst = out.getChannelData(0);
      for (let i = 0; i < buffer.length; i++) { let s = 0; for (const c of chans) s += c[i]; dst[i] = s / chans.length; }
    } else {
      out.getChannelData(0).set(chans[1] || chans[0]); out.getChannelData(1).set(chans[0]);
    }
    return out;
  }

  function removeSilence(buffer, threshold, minMs) {
    const minLen = Math.floor(buffer.sampleRate * minMs / 1000);
    const ctx = new OfflineAudioContext(1, 1, buffer.sampleRate);
    const ranges = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c); let start = -1;
      for (let i = 0; i < data.length; i++) {
        if (Math.abs(data[i]) > threshold) { if (start < 0) start = i; }
        else if (start >= 0 && i - start >= minLen) { ranges.push([start, i]); start = -1; }
      }
      if (start >= 0) ranges.push([start, data.length]);
      break;
    }
    const keep = ranges.length ? ranges : [[0, buffer.length]];
    const len = keep.reduce((s, [a, b]) => s + b - a, 0);
    const out = ctx.createBuffer(buffer.numberOfChannels, Math.max(1, len), buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c), dst = out.getChannelData(c); let o = 0;
      keep.forEach(([a, b]) => { dst.set(src.subarray(a, b), o); o += b - a; });
    }
    return out;
  }

  function trimBuffer(buffer, start, end) {
    const a = Math.max(0, Math.floor(start * buffer.sampleRate));
    const b = Math.min(buffer.length, Math.floor(end * buffer.sampleRate));
    const ctx = new OfflineAudioContext(1, 1, buffer.sampleRate);
    const out = ctx.createBuffer(buffer.numberOfChannels, Math.max(1, b - a), buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) out.getChannelData(c).set(buffer.getChannelData(c).subarray(a, b));
    return out;
  }

  function joinBuffers(ctx, buffers) {
    const rate = buffers[0].sampleRate, ch = Math.max(...buffers.map(b => b.numberOfChannels));
    const len = buffers.reduce((s, b) => s + b.length, 0);
    const out = ctx.createBuffer(ch, len, rate);
    for (let c = 0; c < ch; c++) {
      const dst = out.getChannelData(c); let o = 0;
      buffers.forEach(b => { dst.set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), o); o += b.length; });
    }
    return out;
  }

  function drawWave(canvas, buffer) {
    const w = canvas.width = Math.min(1000, Math.max(320, canvas.parentElement.clientWidth - 40));
    const h = canvas.height = 180, x = canvas.getContext('2d');
    x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9c5ba'; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    x.fillStyle = '#c3402f';
    const chans = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));
    for (let px = 0; px < w; px++) {
      const a = Math.floor(px / w * buffer.length), b = Math.floor((px + 1) / w * buffer.length);
      let min = 1, max = -1;
      for (const d of chans) for (let i = a; i < b; i++) { min = Math.min(min, d[i]); max = Math.max(max, d[i]); }
      x.fillRect(px, (1 - max) * h / 2, 1, Math.max(1, (max - min) * h / 2));
    }
    canvas.hidden = false;
  }

  function drawSpectrogram(canvas, buffer) {
    const w = canvas.width = Math.min(900, Math.max(320, canvas.parentElement.clientWidth - 40));
    const h = canvas.height = 220, x = canvas.getContext('2d');
    const data = buffer.getChannelData(0), cols = Math.min(420, w), bins = 64, win = 1024;
    const img = x.createImageData(cols, bins);
    for (let cx = 0; cx < cols; cx++) {
      const off = Math.floor(cx / cols * (data.length - win));
      for (let k = 0; k < bins; k++) {
        let re = 0, im = 0;
        const f = k * 2;
        for (let i = 0; i < win; i += 2) {
          const a = 2 * Math.PI * f * i / win;
          re += data[off + i] * Math.cos(a); im -= data[off + i] * Math.sin(a);
        }
        const mag = Math.min(1, Math.sqrt(re * re + im * im) / (win / 4));
        const v = Math.floor(255 * Math.pow(mag, .35));
        const p = ((bins - 1 - k) * cols + cx) * 4;
        img.data[p] = Math.floor(v * .2); img.data[p + 1] = v; img.data[p + 2] = Math.floor(v * .65); img.data[p + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0); canvas.hidden = false;
  }

  function lzwEncode(indices, minCodeSize) {
    const clear = 1 << minCodeSize, eoi = clear + 1;
    let dict = new Map(), codeSize = minCodeSize + 1, next = eoi + 1;
    const bytes = []; let cur = 0, bits = 0;
    function emit(code) { cur |= code << bits; bits += codeSize; while (bits >= 8) { bytes.push(cur & 255); cur >>= 8; bits -= 8; } }
    function reset() { dict = new Map(); for (let i = 0; i < clear; i++) dict.set(String.fromCharCode(i), i); next = eoi + 1; codeSize = minCodeSize + 1; }
    reset(); emit(clear);
    let prefix = String.fromCharCode(indices[0]);
    for (let i = 1; i < indices.length; i++) {
      const k = String.fromCharCode(indices[i]), combo = prefix + k;
      if (dict.has(combo)) { prefix = combo; continue; }
      emit(dict.get(prefix));
      if (next < 4096) { dict.set(combo, next++); if (next > (1 << codeSize) - 1 && codeSize < 12) codeSize++; }
      else { emit(clear); reset(); }
      prefix = k;
    }
    emit(dict.get(prefix)); emit(eoi);
    if (bits > 0) bytes.push(cur & 255);
    const out = []; let p = 0;
    while (p < bytes.length) { const len = Math.min(255, bytes.length - p); out.push(len, ...bytes.slice(p, p + len)); p += len; }
    out.push(0); return out;
  }

  function gifBlob(frames, w, h, delayCs) {
    const b = [];
    const u16 = n => { b.push(n & 255, n >> 8); };
    const str = s => { for (const c of s) b.push(c.charCodeAt(0)); };
    str('GIF89a'); u16(w); u16(h); b.push(0xF7, 0, 0);
    for (let i = 0; i < 256; i++) {
      if (i < 216) { const r = Math.floor(i / 36), g = Math.floor((i % 36) / 6), bl = i % 6; b.push(Math.round(r * 255 / 5), Math.round(g * 255 / 5), Math.round(bl * 255 / 5)); }
      else b.push(0, 0, 0);
    }
    b.push(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); b.push(3, 1, 0, 0, 0);
    for (const frame of frames) {
      const idx = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4, r = Math.round(frame.data[p] / 255 * 5), g = Math.round(frame.data[p + 1] / 255 * 5), bl = Math.round(frame.data[p + 2] / 255 * 5);
        idx[i] = r * 36 + g * 6 + bl;
      }
      b.push(0x21, 0xF9, 4, 4, delayCs & 255, delayCs >> 8, 0, 0);
      b.push(0x2C); u16(0); u16(0); u16(w); u16(h); b.push(0);
      b.push(8, ...lzwEncode(idx, 8));
    }
    b.push(0x3B);
    return new Blob([new Uint8Array(b)], { type: 'image/gif' });
  }

  async function loadVideo(url) {
    const v = document.createElement('video'); v.src = url; v.playsInline = true; v.muted = true; v.preload = 'auto';
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('视频无法读取')); });
    return v;
  }

  async function seek(v, t) { v.currentTime = t; await new Promise(r => { v.onseeked = r; setTimeout(r, 1500); }); }

  async function captureFrames(v, cfg, max, maxW) {
    const scale = Math.min(1, maxW / v.videoWidth);
    const w = Math.max(1, Math.round(v.videoWidth * scale)), h = Math.max(1, Math.round(v.videoHeight * scale));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
    const frames = [], blobs = [], interval = Math.max(.2, num(cfg.interval, 2));
    for (let t = num(cfg.start, 0); t < Math.min(num(cfg.end, v.duration || 999), v.duration || 999) && frames.length < max; t += interval) {
      await seek(v, t); x.drawImage(v, 0, 0, w, h);
      frames.push(x.getImageData(0, 0, w, h));
      blobs.push(await new Promise(r => cv.toBlob(r, 'image/jpeg', .85)));
    }
    return { frames, blobs, w, h };
  }

  function drawVideoFrame(x, v, cfg, w, h) {
    const angle = num(cfg.angle, 0), flip = cfg.flip || 'none';
    x.clearRect(0, 0, w, h); x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w / 2, h / 2);
    if (angle) x.rotate(angle * Math.PI / 180);
    if (flip === 'x') x.scale(-1, 1); if (flip === 'y') x.scale(1, -1);
    let sx = 0, sy = 0, sw = v.videoWidth, sh = v.videoHeight;
    if (cfg.crop) { sx = sw * num(cfg.x, 0) / 100; sy = sh * num(cfg.y, 0) / 100; sw = sw * num(cfg.w, 100) / 100; sh = sh * num(cfg.h, 100) / 100; }
    const scale = Math.max(w / (angle % 180 ? v.videoHeight : v.videoWidth), h / (angle % 180 ? v.videoWidth : v.videoHeight));
    x.drawImage(v, sx, sy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale);
    x.restore();
  }

  async function renderVideo(v, cfg) {
    const angle = num(cfg.angle, 0), swap = angle % 180 !== 0;
    const baseW = swap ? v.videoHeight : v.videoWidth, baseH = swap ? v.videoWidth : v.videoHeight;
    let w = num(cfg.width, 0) || Math.round(baseW * num(cfg.scale, 1));
    let h = num(cfg.height, 0) || Math.round(baseH * num(cfg.scale, 1));
    w = Math.max(16, Math.min(4096, w)); h = Math.max(16, Math.min(4096, h));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    const stream = cv.captureStream(30);
    if (!cfg.mute) { try { const at = v.captureStream().getAudioTracks()[0]; if (at) stream.addTrack(at); } catch {} }
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: num(cfg.bitrate, 2500000) });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = () => res(new Blob(chunks, { type: 'video/webm' })); });
    const start = Math.max(0, num(cfg.start, 0)), end = Math.min(v.duration || Infinity, num(cfg.end, v.duration || Infinity));
    await seek(v, start); v.playbackRate = Math.max(.25, Math.min(4, num(cfg.speed, 1)));
    drawVideoFrame(x, v, cfg, w, h); rec.start(); await v.play();
    await new Promise(resolve => {
      function frame() { if (v.currentTime >= end || v.ended) { try { v.pause(); } catch {} rec.stop(); resolve(); return; } drawVideoFrame(x, v, cfg, w, h); requestAnimationFrame(frame); }
      requestAnimationFrame(frame);
    });
    return done;
  }

  const CFG = {
    'audio-inspector': { kind: 'audio', label: '查看音频信息', fields: [], ext: '' },
    'waveform-viewer': { kind: 'audio', label: '生成波形', fields: [], ext: '' },
    'audio-waveform': { kind: 'audio', label: '生成波形', fields: [], ext: '' },
    'audio-spectrogram': { kind: 'audio', label: '生成频谱图', fields: [], ext: '' },
    'audio-trimmer': { kind: 'audio', label: '裁剪音频', fields: [['开始（秒）', 'start', 'number', 0], ['结束（秒）', 'end', 'number', 10]], ext: 'wav' },
    'audio-volume': { kind: 'audio', label: '调整音量', fields: [['音量倍数', 'gain', 'number', 1.5]], ext: 'wav' },
    'audio-fade': { kind: 'audio', label: '淡入淡出', fields: [['淡入秒数', 'fin', 'number', 1], ['淡出秒数', 'fout', 'number', 1]], ext: 'wav' },
    'audio-speed': { kind: 'audio', label: '变速', fields: [['速度倍数', 'speed', 'number', 1.25]], ext: 'wav' },
    'audio-tempo': { kind: 'audio', label: '变速不变调', fields: [['速度倍数', 'speed', 'number', 1.25]], ext: 'wav' },
    'audio-pitch': { kind: 'audio', label: '升降调', fields: [['半音（正为升调）', 'semi', 'number', 2]], ext: 'wav' },
    'reverse-audio': { kind: 'audio', label: '倒放', fields: [], ext: 'wav' },
    'normalize-audio': { kind: 'audio', label: '标准化', fields: [['目标峰值', 'peak', 'number', .95]], ext: 'wav' },
    'remove-silence': { kind: 'audio', label: '去静音', fields: [['静音阈值', 'th', 'number', .01], ['最短静音（毫秒）', 'ms', 'number', 300]], ext: 'wav' },
    'stereo-to-mono': { kind: 'audio', label: '处理声道', fields: [['模式', 'mode', 'select', 'mono', [['mono', '合并为单声道'], ['swap', '左右声道互换']]]], ext: 'wav' },
    'audio-converter': { kind: 'audio', label: '转换为 WAV', fields: [['目标采样率', 'rate', 'select', '0', [['0', '保持原采样率'], ['44100', '44100 Hz'], ['48000', '48000 Hz'], ['22050', '22050 Hz']]]], ext: 'wav' },
    'audio-joiner': { kind: 'audio', multiple: true, label: '拼接音频', fields: [], ext: 'wav' },
    'extract-audio': { kind: 'video', label: '提取音轨', fields: [], ext: 'wav' },
    'video-inspector': { kind: 'video', label: '查看信息', fields: [], ext: '' },
    'video-frames': { kind: 'video', label: '提取帧', fields: [['间隔（秒）', 'interval', 'number', 2], ['最多帧数', 'max', 'number', 60]], ext: 'zip' },
    'video-thumbnails': { kind: 'video', label: '生成缩略图', fields: [['间隔（秒）', 'interval', 'number', 3], ['最多张数', 'max', 'number', 24]], ext: 'zip' },
    'video-trim': { kind: 'video', label: '裁剪视频', fields: [['开始（秒）', 'start', 'number', 0], ['结束（秒）', 'end', 'number', 10]], ext: 'webm' },
    'video-crop': { kind: 'video', label: '裁剪画面', fields: [['左 %', 'x', 'number', 10], ['上 %', 'y', 'number', 10], ['宽 %', 'w', 'number', 80], ['高 %', 'h', 'number', 80]], ext: 'webm', crop: true },
    'video-resize': { kind: 'video', label: '调整尺寸', fields: [['宽度（0 为按比例）', 'width', 'number', 1280], ['高度（0 为按比例）', 'height', 'number', 0]], ext: 'webm' },
    'video-compress': { kind: 'video', label: '压缩视频', fields: [['尺寸比例 %', 'scale', 'number', 70], ['码率（kbps）', 'bitrate', 'number', 1500]], ext: 'webm' },
    'mute-video': { kind: 'video', label: '静音', fields: [], ext: 'webm', mute: true },
    'video-rotate': { kind: 'video', label: '旋转翻转', fields: [['角度', 'angle', 'select', '90', ['0', '90', '180', '270']], ['翻转', 'flip', 'select', 'none', [['none', '不翻转'], ['x', '水平镜像'], ['y', '垂直镜像']]]], ext: 'webm' },
    'video-speed': { kind: 'video', label: '变速', fields: [['速度倍数', 'speed', 'number', 1.5]], ext: 'webm' },
    'video-converter': { kind: 'video', label: '转换格式', fields: [['尺寸比例 %', 'scale', 'number', 100], ['码率（kbps）', 'bitrate', 'number', 2500]], ext: 'webm' },
    'video-to-gif': { kind: 'video', label: '转为 GIF', fields: [['间隔（秒）', 'interval', 'number', .5], ['最大宽度', 'maxW', 'number', 480], ['帧延迟（毫秒）', 'delay', 'number', 500]], ext: 'gif' },
    'gif-maker-media': { kind: 'video', label: '转为 GIF', fields: [['间隔（秒）', 'interval', 'number', .5], ['最大宽度', 'maxW', 'number', 480], ['帧延迟（毫秒）', 'delay', 'number', 500]], ext: 'gif' }
  };

  async function runAudio(slug, cfg, p, files, ctx, root, info) {
    let buffer;
    if (slug === 'audio-joiner') {
      const buffers = []; for (const f of files) buffers.push(await decodeAudio(ctx, f));
      buffer = joinBuffers(ctx, buffers);
    } else buffer = await decodeAudio(ctx, files[0]);

    if (slug === 'audio-inspector') {
      info.textContent = `文件名：${files[0].name}\n时长：${buffer.duration.toFixed(2)} 秒\n采样率：${buffer.sampleRate} Hz\n声道：${buffer.numberOfChannels}\n大小：${fmtSize(files[0].size)}`;
      drawWave($('#mpWave', root), buffer); return null;
    }
    if (slug === 'waveform-viewer' || slug === 'audio-waveform') { drawWave($('#mpWave', root), buffer); info.textContent = `波形已生成 · ${buffer.duration.toFixed(2)} 秒`; return null; }
    if (slug === 'audio-spectrogram') { drawSpectrogram($('#mpWave', root), buffer); info.textContent = `频谱图已生成 · ${buffer.duration.toFixed(2)} 秒`; return null; }

    let out = buffer;
    const rate = buffer.sampleRate;
    if (slug === 'audio-trimmer') out = trimBuffer(buffer, num(p.start, 0), Math.max(num(p.start, 0) + .1, num(p.end, 10)));
    else if (slug === 'audio-volume') {
      const g = num(p.gain, 1), ctx2 = new OfflineAudioContext(1, 1, rate); out = ctx2.createBuffer(buffer.numberOfChannels, buffer.length, rate);
      for (let c = 0; c < buffer.numberOfChannels; c++) { const s = buffer.getChannelData(c), d = out.getChannelData(c); for (let i = 0; i < s.length; i++) d[i] = Math.max(-1, Math.min(1, s[i] * g)); }
    } else if (slug === 'audio-fade') {
      const fi = Math.max(0, num(p.fin, 1)), fo = Math.max(0, num(p.fout, 1)), ctx2 = new OfflineAudioContext(1, 1, rate);
      out = ctx2.createBuffer(buffer.numberOfChannels, buffer.length, rate);
      for (let c = 0; c < buffer.numberOfChannels; c++) { const s = buffer.getChannelData(c), d = out.getChannelData(c); for (let i = 0; i < s.length; i++) { const t = i / rate; const g = Math.min(1, t / Math.max(.01, fi), (buffer.duration - t) / Math.max(.01, fo)); d[i] = s[i] * Math.max(0, g); } }
    } else if (slug === 'audio-speed') out = resample(buffer, num(p.speed, 1.25));
    else if (slug === 'audio-tempo') out = timeStretch(buffer, num(p.speed, 1.25));
    else if (slug === 'audio-pitch') out = pitchShift(buffer, num(p.semi, 2));
    else if (slug === 'reverse-audio') {
      const ctx2 = new OfflineAudioContext(1, 1, rate); out = ctx2.createBuffer(buffer.numberOfChannels, buffer.length, rate);
      for (let c = 0; c < buffer.numberOfChannels; c++) { const s = buffer.getChannelData(c), d = out.getChannelData(c); for (let i = 0; i < s.length; i++) d[i] = s[s.length - 1 - i]; }
    } else if (slug === 'normalize-audio') out = normalizeBuffer(buffer, Math.min(1, Math.max(.01, num(p.peak, .95))));
    else if (slug === 'remove-silence') out = removeSilence(buffer, num(p.th, .01), num(p.ms, 300));
    else if (slug === 'stereo-to-mono') out = monoBuffer(buffer, p.mode);

    if (slug === 'audio-converter') {
      const converted = wavBlob(buffer, +p.rate || 0);
      info.textContent = `转换完成 · ${buffer.duration.toFixed(2)} 秒`;
      return converted;
    }
    drawWave($('#mpWave', root), out);
    info.textContent = `${cfg.label}完成 · ${out.duration.toFixed(2)} 秒`;
    return wavBlob(out);
  }

  async function runExtractAudio(file, url, info) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    try { return await wavBlob(await decodeAudio(ctx, file)); } catch {}
    const v = await loadVideo(url);
    const stream = v.captureStream(); const track = stream.getAudioTracks()[0];
    if (!track) throw new Error('这个视频没有音轨');
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => { rec.onstop = () => r(new Blob(chunks, { type: 'audio/webm' })); });
    rec.start(); await v.play(); await new Promise(r => { v.onended = r; setTimeout(r, Math.min(300000, (v.duration + 2) * 1000)); }); rec.stop();
    return done;
  }

  async function runVideo(slug, cfg, p, file, url, root, info) {
    const v = await loadVideo(url);
    if (slug === 'video-inspector') {
      info.textContent = `文件名：${file.name}\n时长：${v.duration.toFixed(2)} 秒\n分辨率：${v.videoWidth} × ${v.videoHeight}\n大小：${fmtSize(file.size)}\n类型：${file.type || '未知'}`;
      return null;
    }
    if (slug === 'video-frames' || slug === 'video-thumbnails') {
      const shots = await captureFrames(v, p, Math.min(120, Math.max(1, int(p.max, 60))), slug === 'video-thumbnails' ? 360 : 960);
      if (!window.JSZip) throw new Error('打包组件未加载');
      const zip = new JSZip();
      shots.blobs.forEach((b, i) => zip.file(`frame_${String(i + 1).padStart(3, '0')}.jpg`, b));
      const box = $('#mpPreview', root); box.innerHTML = '';
      shots.blobs.slice(0, 12).forEach(b => { const im = new Image(); im.src = URL.createObjectURL(b); im.style.cssText = 'width:110px;margin:4px'; box.appendChild(im); });
      info.textContent = `已提取 ${shots.blobs.length} 张图片`;
      return await zip.generateAsync({ type: 'blob' });
    }
    if (slug === 'video-to-gif' || slug === 'gif-maker-media') {
      const shots = await captureFrames(v, p, 60, num(p.maxW, 480));
      if (!shots.frames.length) throw new Error('没有可转换的帧');
      const b = gifBlob(shots.frames, shots.w, shots.h, Math.max(2, Math.round(num(p.delay, 500) / 10)));
      const im = new Image(); im.src = URL.createObjectURL(b); const box = $('#mpPreview', root); box.innerHTML = ''; box.appendChild(im); im.style.maxWidth = '100%';
      info.textContent = `GIF 已生成 · ${shots.frames.length} 帧 · ${shots.w}×${shots.h}`;
      return b;
    }
    const finalCfg = Object.assign({}, p);
    if (cfg.crop) finalCfg.crop = true;
    if (cfg.mute) finalCfg.mute = true;
    if (p.bitrate) finalCfg.bitrate = num(p.bitrate, 2500) * 1000;
    if (p.scale) finalCfg.scale = num(p.scale, 100) / 100;
    const b = await renderVideo(v, finalCfg);
    info.textContent = `处理完成 · ${fmtSize(b.size)} · ${Math.round(num(p.speed, 1) * 100) / 100}× 速度`;
    const box = $('#mpPreview', root); box.innerHTML = ''; const nv = document.createElement('video'); nv.src = URL.createObjectURL(b); nv.controls = true; nv.style.maxWidth = '100%'; box.appendChild(nv);
    return b;
  }

  function mount(slug, root) {
    const cfg = CFG[slug];
    root.innerHTML = `
      <div class="notice">${esc(cfg.label)} · 文件只在当前浏览器处理，不会上传。</div>
      <div class="grid-2">
        <div>
          <label class="dropzone" id="mpDrop"><span class="dz-icon">⇪</span><strong>点击选择${cfg.kind === 'audio' ? '音频' : '视频'}文件</strong><p>也可以把文件拖到这里</p></label>
          <input type="file" id="mpFile" ${cfg.kind === 'audio' ? 'accept="audio/*"' : 'accept="video/*"'} ${cfg.multiple ? 'multiple' : ''} hidden>
          <div id="mpFileInfo"></div>
          <div id="mpParams">${fieldsHtml(cfg.fields)}</div>
          <div class="toolbar">
            <button class="btn btn-primary" id="mpRun" disabled>${esc(cfg.label)}</button>
            <button class="btn" id="mpDl" disabled>下载结果</button>
            <button class="btn btn-ghost" id="mpPlay" disabled>试听结果</button>
          </div>
        </div>
        <div>
          <div class="preview-box" id="mpPreview"><span style="font-size:13px;color:var(--muted)">选择文件后显示预览</span></div>
          <canvas id="mpWave" hidden style="max-width:100%;margin-top:12px;border:1px solid var(--line);border-radius:4px"></canvas>
          <div class="result"><pre id="mpInfo">等待选择文件…</pre></div>
        </div>
      </div>`;
    const fileInput = $('#mpFile', root), drop = $('#mpDrop', root), info = $('#mpInfo', root);
    const state = { files: [], url: null, result: null, audioResult: null };
    drop.onclick = () => fileInput.click();
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files); };
    fileInput.onchange = () => handle(fileInput.files);

    function handle(list) {
      state.files = Array.from(list || []); if (!state.files.length) return;
      if (state.url) URL.revokeObjectURL(state.url); state.url = URL.createObjectURL(state.files[0]);
      $('#mpFileInfo', root).innerHTML = `<div class="notice">已选择：${state.files.map(f => esc(f.name)).join('、')} · ${fmtSize(state.files.reduce((s, f) => s + f.size, 0))}</div>`;
      $('#mpRun', root).disabled = false;
      const box = $('#mpPreview', root); box.innerHTML = '';
      if (cfg.kind === 'audio') { const a = document.createElement('audio'); a.controls = true; a.src = state.url; a.style.width = '100%'; box.appendChild(a); }
      else { const v = document.createElement('video'); v.controls = true; v.src = state.url; v.style.maxWidth = '100%'; box.appendChild(v); }
      info.textContent = '文件已就绪，点击开始处理。';
    }

    $('#mpRun', root).onclick = async () => {
      if (!state.files.length) return;
      info.textContent = '正在处理，请稍候…'; $('#mpRun', root).disabled = true;
      try {
        const p = readFields(root, cfg.fields);
        let blob = null;
        if (cfg.kind === 'audio') {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          blob = await runAudio(slug, cfg, p, state.files, ctx, root, info);
          if (blob && slug !== 'audio-converter') {
            state.audioResult = blob;
            $('#mpPlay', root).disabled = false;
          }
        } else if (slug === 'extract-audio') {
          blob = await runExtractAudio(state.files[0], state.url, info);
          state.audioResult = blob; $('#mpPlay', root).disabled = false;
          info.textContent = '音轨已提取';
        } else {
          blob = await runVideo(slug, cfg, p, state.files[0], state.url, root, info);
        }
        state.result = blob;
        $('#mpDl', root).disabled = !blob;
        if (blob) info.textContent = info.textContent.replace(/^正在处理[^\n]*\n?/, '') + `\n结果大小：${fmtSize(blob.size)}`;
      } catch (e) { info.textContent = '处理失败：' + (e.message || e); toast('处理失败'); }
      $('#mpRun', root).disabled = false;
    };
    $('#mpDl', root).onclick = () => { if (state.result) download(state.result, `${slug}.${cfg.ext || 'bin'}`); };
    $('#mpPlay', root).onclick = () => { if (!state.audioResult || !window.AudioContext) return; const a = new Audio(URL.createObjectURL(state.audioResult)); a.play(); };
  }

  const base = window.Engines && window.Engines.mount ? window.Engines.mount.bind(window.Engines) : null;
  window.MediaEngines = {
    handles(s) { return s in CFG; },
    mount(tool, root) { if (tool.slug in CFG) return mount(tool.slug, root); return base ? base(tool, root) : root.innerHTML = '<div class="notice error">引擎未加载</div>'; }
  };
  if (window.Engines && window.Engines.mount) {
    window.Engines.mount = function (tool, root) {
      if (window.MediaEngines.handles(tool.slug)) return window.MediaEngines.mount(tool, root);
      return base(tool, root);
    };
  }
})();
