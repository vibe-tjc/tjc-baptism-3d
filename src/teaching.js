import { TEACHING_VIEW } from './data/doctrine.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const KEY_HELP = '點選圓點或按數字鍵 1–5 逐項揭曉 · T 切換無文字／提示 · R 全部揭曉／隱藏 · C 水下透視 · 0 重置全景';

/** Overview camera, pulled back on portrait screens so all five anchors stay in frame. */
function overviewCamera() {
  const { position, target } = TEACHING_VIEW.camera;
  const k = Math.min(1.8, Math.max(1, 0.85 / (window.innerWidth / window.innerHeight)));
  return { target, position: position.map((p, i) => target[i] + (p - target[i]) * k) };
}

function highlight(text, phrases = []) {
  return phrases.reduce((html, p) => html.replaceAll(p, `<mark class="verse-mark">${p}</mark>`), text);
}

/**
 * Presentation mode for classes: the scene freezes at full immersion and shows only numbered
 * markers on the five conditions, so the teacher asks and reveals each answer in turn.
 */
export function createTeachingMode(layer, steps) {
  const items = steps.filter((s) => s.teaching);
  const state = { active: false, labelMode: 'none', revealed: new Set(), openId: null, clarity: true };
  let viewer = null;

  layer.innerHTML = `
    <svg class="teach-lines" aria-hidden="true"></svg>
    <div class="teach-callouts"></div>
    <aside class="teach-card" hidden></aside>
    <nav class="teach-bar" aria-label="展示模式控制列">
      <div class="teach-bar-row">
        <div class="teach-seg" role="group" aria-label="標記文字">
          <button type="button" data-label="none">無文字</button>
          <button type="button" data-label="hint">簡易提示</button>
        </div>
        <button type="button" class="teach-btn" data-act="reveal"></button>
        <button type="button" class="teach-btn" data-act="clarity">水下透視</button>
        <button type="button" class="teach-btn" data-act="reset">重置全景</button>
      </div>
      <p class="teach-help">${KEY_HELP}</p>
    </nav>`;

  const svg = layer.querySelector('.teach-lines');
  const calloutLayer = layer.querySelector('.teach-callouts');
  const card = layer.querySelector('.teach-card');
  const els = new Map();

  for (const step of items) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.innerHTML = `<line stroke-width="1.6"></line>
      <circle r="9" fill="${step.teaching.accent}" fill-opacity="0.28"></circle>
      <circle r="4.4" fill="${step.teaching.accent}" stroke="#ffffff" stroke-width="1.6"></circle>`;
    svg.appendChild(g);
    const callout = document.createElement('div');
    callout.className = 'teach-callout';
    callout.style.setProperty('--accent', step.teaching.accent);
    calloutLayer.appendChild(callout);
    els.set(step.id, { g, line: g.querySelector('line'), callout });
    callout.addEventListener('click', (e) => {
      if (e.target.closest('[data-open]')) setOpen(state.openId === step.id ? null : step.id);
      else toggle(step.id);
    });
  }

  layer.querySelector('.teach-seg').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-label]');
    if (btn) setLabelMode(btn.dataset.label);
  });
  layer.querySelector('[data-act="reveal"]').addEventListener('click', toggleAll);
  layer.querySelector('[data-act="clarity"]').addEventListener('click', toggleClarity);
  layer.querySelector('[data-act="reset"]').addEventListener('click', resetView);
  card.addEventListener('click', (e) => {
    const act = e.target.closest('[data-card]')?.dataset.card;
    if (act === 'close') setOpen(null);
    if (act === 'focus') viewer?.flyTo(items.find((s) => s.id === state.openId).teaching.camera);
    if (act === 'back') resetView();
  });

  function render() {
    for (const step of items) {
      const { line, callout } = els.get(step.id);
      const shown = state.revealed.has(step.id);
      const hint = state.labelMode === 'hint';
      line.setAttribute('stroke', shown ? step.teaching.accent : 'rgba(255,255,255,0.85)');
      line.setAttribute('stroke-dasharray', shown ? '' : '4 4');
      callout.classList.toggle('is-revealed', shown);
      callout.classList.toggle('is-open', state.openId === step.id);
      callout.innerHTML = shown
        ? `<button type="button" class="teach-answer" title="點擊收回">
             <span class="teach-num">${step.stepNumber}</span><span>${step.shortTitle}</span><span class="teach-check">✓</span>
           </button>
           <button type="button" class="teach-open" data-open aria-label="檢視「${step.shortTitle}」經文">經文</button>`
        : `<button type="button" class="teach-pin ${hint ? 'has-hint' : ''}" aria-label="條件 ${step.stepNumber}${hint ? `（${step.teaching.hint}）` : ''}，點擊揭曉">
             <span class="teach-num">${step.stepNumber}</span>${hint ? `<span>${step.teaching.hint}</span>` : ''}
           </button>`;
    }
    layer.querySelectorAll('[data-label]').forEach((b) => b.classList.toggle('is-active', b.dataset.label === state.labelMode));
    const all = state.revealed.size === items.length;
    layer.querySelector('[data-act="reveal"]').textContent = all ? '全部隱藏' : `全部揭曉（${state.revealed.size}/${items.length}）`;
    layer.querySelector('[data-act="clarity"]').classList.toggle('is-active', state.clarity);
    renderCard();
  }

  function renderCard() {
    const step = items.find((s) => s.id === state.openId);
    card.hidden = !step;
    if (!step) return;
    const verse = step.verses[0];
    card.style.setProperty('--accent', step.teaching.accent);
    card.innerHTML = `
      <div class="teach-card-head">
        <span class="teach-num">${step.stepNumber}</span>
        <div><h3>${step.shortTitle}</h3><p>${step.badge}</p></div>
        <button type="button" class="teach-card-close" data-card="close" aria-label="關閉經文卡片">✕</button>
      </div>
      <p class="teach-card-detail">${step.teaching.detail}</p>
      <blockquote class="teach-card-verse"><cite>${verse.ref}</cite>「${highlight(verse.text, verse.highlights)}」</blockquote>
      <div class="teach-card-actions">
        <button type="button" data-card="focus">拉近觀察此處</button>
        <button type="button" data-card="back">返回全景</button>
      </div>`;
  }

  function toggle(id) {
    if (state.revealed.delete(id)) {
      if (state.openId === id) state.openId = null;
    } else {
      state.revealed.add(id);
    }
    render();
  }

  function toggleAll() {
    if (state.revealed.size === items.length) {
      state.revealed.clear();
      state.openId = null;
    } else {
      items.forEach((s) => state.revealed.add(s.id));
    }
    render();
  }

  function setLabelMode(mode) {
    state.labelMode = mode;
    render();
  }

  function setOpen(id) {
    state.openId = id;
    render();
  }

  function toggleClarity() {
    state.clarity = !state.clarity;
    viewer?.setUnderwaterClarity(state.clarity);
    render();
  }

  function resetView() {
    viewer?.flyTo(overviewCamera());
  }

  return {
    get active() {
      return state.active;
    },

    enter(v, { instant = false } = {}) {
      viewer = v;
      state.active = true;
      state.revealed.clear();
      state.openId = null;
      layer.hidden = false;
      if (viewer) {
        viewer.showDepthGuide = false;
        viewer.setAnimTimeImmediate(TEACHING_VIEW.animTime);
        viewer.setUnderwaterClarity(state.clarity);
        viewer.setFlowArrowsVisible(true);
        const cam = overviewCamera();
        if (instant) {
          viewer.camera.position.set(...cam.position);
          viewer.controls.target.set(...cam.target);
          viewer.controls.update();
        } else {
          viewer.flyTo(cam);
        }
      }
      render();
    },

    exit() {
      state.active = false;
      layer.hidden = true;
    },

    /** Returns true when the key was handled. */
    handleKey(e) {
      const key = e.key.toLowerCase();
      const n = Number(e.key);
      if (n >= 1 && n <= items.length) toggle(items[n - 1].id);
      else if (key === 't') setLabelMode(state.labelMode === 'none' ? 'hint' : 'none');
      else if (key === 'r') toggleAll();
      else if (key === 'c') toggleClarity();
      else if (key === '0') resetView();
      else if (key === 'escape' && state.openId) setOpen(null);
      else return false;
      return true;
    },

    /** Called every rendered frame so markers stay pinned to the 3D anchors. */
    update() {
      if (!state.active || !viewer) return;
      const w = layer.clientWidth;
      const h = layer.clientHeight;
      const scale = w < 640 ? 0.62 : w < 1024 ? 0.82 : 1;
      for (const step of items) {
        const { g, line, callout } = els.get(step.id);
        const p = viewer.projectToScreen(step.teaching.anchor);
        const visible = Boolean(p);
        g.style.opacity = visible ? '1' : '0';
        callout.style.opacity = visible ? '1' : '0';
        callout.style.pointerEvents = visible ? 'auto' : 'none';
        if (!p) continue;
        const [ox, oy] = step.teaching.calloutOffset;
        const half = callout.offsetWidth / 2 + 8;
        const cx = Math.min(Math.max(p.x + ox * scale, half), w - half);
        const cy = Math.min(Math.max(p.y + oy * scale, 96), h - 120);
        g.lastElementChild.setAttribute('cx', p.x.toFixed(1));
        g.lastElementChild.setAttribute('cy', p.y.toFixed(1));
        g.children[1].setAttribute('cx', p.x.toFixed(1));
        g.children[1].setAttribute('cy', p.y.toFixed(1));
        line.setAttribute('x1', p.x.toFixed(1));
        line.setAttribute('y1', p.y.toFixed(1));
        line.setAttribute('x2', cx.toFixed(1));
        line.setAttribute('y2', cy.toFixed(1));
        callout.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    },
  };
}
