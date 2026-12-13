/* 웹 전용 영수증 글자 읽기: 사진은 이 폰(브라우저) 안에서만 읽고 어디에도 보내지 않아요.
   글자 인식 도구: tesseract.js-core 7.0.0 (Apache-2.0), 한국어 데이터: tessdata_fast kor (Apache-2.0) */
'use strict';
let ready = null;
function init() {
  if (ready) return ready;
  ready = (async () => {
    importScripts('tesseract-core-simd-lstm.js');
    const M = await self.TesseractCore({ locateFile: f => f });
    const res = await fetch('kor.traineddata');
    if (!res.ok) throw new Error('data');
    M.FS.writeFile('kor.traineddata', new Uint8Array(await res.arrayBuffer()));
    const api = new M.TessBaseAPI();
    if (api.Init(null, 'kor') !== 0) throw new Error('init');
    return { M, api };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
self.onmessage = async e => {
  const d = e.data || {};
  try {
    const { M, api } = await init();
    if (!(d.png instanceof ArrayBuffer) || d.png.byteLength > 8e6) throw new Error('img');
    M.FS.writeFile('/input', new Uint8Array(d.png));
    api.SetImageFile();
    // 줄마다 글자를 모아요 (TSV: level 5 = 단어, 2~4열 = 블록·문단·줄 번호)
    const lines = [], idx = {};
    String(api.GetTSVText(0) || '').split('\n').forEach(r => {
      const c = r.split('\t');
      if (c[0] !== '5' || !c[11] || !c[11].trim()) return;
      const k = c.slice(1, 5).join('.');
      if (!(k in idx)) { idx[k] = lines.length; lines.push([]); }
      lines[idx[k]].push(c[11]);
    });
    self.postMessage({ id: d.id, lines: lines.map(w => w.join(' ').slice(0, 200)).slice(0, 400) });
  } catch (err) {
    self.postMessage({ id: d.id, error: String(err && err.message || err).slice(0, 40) });
  }
};
