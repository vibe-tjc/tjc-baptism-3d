import './styles.css';
import { BAPTISM_STEPS, BAPTISM_EFFECTS, TEXTBOOK_URL } from './data/doctrine.js';

const conditionCount = BAPTISM_STEPS.filter((step) => !step.supplemental).length;
const stepLabel = (step) => step.supplemental ? '流程補充' : `條件 ${step.stepNumber}`;
const effectsCard = `<section class="overview-card"><h3>洗禮的四項功效（FAQ 2）</h3>
  <ul>${BAPTISM_EFFECTS.map(([label, refs]) => `<li><strong>${label}</strong>（${refs}）</li>`).join('')}</ul>
  <a href="${TEXTBOOK_URL}#page=2" target="_blank" rel="noopener noreferrer">查看教員本 FAQ 2</a></section>`;
import { BaptismViewer } from './scene/BaptismViewer.js';
import { createTeachingMode } from './teaching.js';

let activeIndex = 0;
let viewer = null;

// DOM elements
const canvasContainer = document.getElementById('canvas-container');
const hotspotLayer = document.getElementById('hotspot-layer');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingProgress = document.getElementById('loading-progress');

const stepListEl = document.getElementById('step-list');
const doctrinePanelEl = document.getElementById('doctrine-panel');
const doctrineContentEl = document.getElementById('doctrine-content');
const stepCounterEl = document.getElementById('step-counter');
const mobilePanelLabelEl = document.getElementById('mobile-panel-label');

const btnClarity = document.getElementById('btn-clarity');
const btnFlow = document.getElementById('btn-flow');
const btnWireframe = document.getElementById('btn-wireframe');
const btnResetCam = document.getElementById('btn-reset-cam');
const btnOverview = document.getElementById('btn-overview');
const btnTogglePanel = document.getElementById('btn-toggle-panel');
const btnPrevStep = document.getElementById('btn-prev-step');
const btnNextStep = document.getElementById('btn-next-step');

const btnPlay = document.getElementById('btn-play');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const timelineSlider = document.getElementById('timeline-slider');
const timelineStageLabel = document.getElementById('timeline-stage-label');
const timelineTicks = document.getElementById('timeline-ticks');

const overviewModal = document.getElementById('overview-modal');
const modalBody = document.getElementById('modal-body');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnModeGuided = document.getElementById('btn-mode-guided');
const btnModeTeaching = document.getElementById('btn-mode-teaching');

const teaching = createTeachingMode(document.getElementById('teaching-layer'), BAPTISM_STEPS);

function setMode(mode, { instant = false } = {}) {
  const isTeaching = mode === 'teaching';
  document.body.classList.toggle('is-teaching', isTeaching);
  btnModeGuided.classList.toggle('is-active', !isTeaching);
  btnModeTeaching.classList.toggle('is-active', isTeaching);
  btnModeGuided.setAttribute('aria-selected', String(!isTeaching));
  btnModeTeaching.setAttribute('aria-selected', String(isTeaching));
  const url = new URL(window.location.href);
  if (isTeaching) url.searchParams.set('mode', 'teaching');
  else url.searchParams.delete('mode');
  history.replaceState(null, '', url);

  if (isTeaching) {
    syncPlayIcon(false);
    teaching.enter(viewer, { instant });
  } else if (teaching.active) {
    teaching.exit();
    selectStepByIndex(activeIndex);
  }
}

function highlightVerseText(text, highlights = []) {
  let html = text;
  for (const phrase of highlights) {
    html = html.replaceAll(phrase, `<mark class="verse-mark">${phrase}</mark>`);
  }
  return html;
}

function renderStepRail() {
  stepListEl.innerHTML = BAPTISM_STEPS.map(
    (step, idx) => `
      <button type="button" class="step-item ${idx === activeIndex ? 'is-active' : ''}" data-idx="${idx}">
        <span class="step-num">${step.stepNumber ?? '↗'}</span>
        <span class="step-meta">
          <span class="step-title">${step.shortTitle}</span>
          <span class="step-badge">${step.badge}</span>
        </span>
      </button>
    `
  ).join('');

  stepListEl.querySelectorAll('.step-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectStepByIndex(Number(btn.dataset.idx));
    });
  });
}

function renderTimelineTicks() {
  timelineTicks.innerHTML = BAPTISM_STEPS.map((step, idx) => {
    const pct = (step.animTime / 10.0) * 100;
    return `
      <button
        type="button"
        class="tick-mark ${idx === activeIndex ? 'is-active' : ''}"
        style="left: ${pct}%"
        data-idx="${idx}"
        title="${stepLabel(step)}：${step.shortTitle}"
      >
        <span class="tick-dot"></span>
        <span class="tick-label">${step.shortTitle}</span>
      </button>
    `;
  }).join('');

  timelineTicks.querySelectorAll('.tick-mark').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectStepByIndex(Number(btn.dataset.idx));
    });
  });
}

function renderDoctrinePanel(step) {
  doctrineContentEl.innerHTML = `
    <div class="doc-header">
      <span class="doc-pill">${stepLabel(step)}・${step.badge}</span>
      <h2>${step.title}</h2>
      <p class="doc-subtitle">${step.subtitle}</p>
    </div>

    <div class="doc-focus-box">
      <div class="doc-focus-title">3D 場景觀察重點</div>
      <p>${step.visualFocus}</p>
    </div>

    <div class="doc-section">
      <h3>本會的理解與做法</h3>
      <a href="${TEXTBOOK_URL}#page=3" target="_blank" rel="noopener noreferrer">教員本 FAQ 4（第 8–10 頁）</a>
      <p class="doc-body">${step.explanation}</p>
    </div>

    ${
      step.comparison
        ? `
      <div class="comparison-card">
        <div class="comp-kicker">${step.comparison.label}</div>
        <div class="comp-grid">
          <div class="comp-col comp-yes">
            <span class="comp-tag">✓ 合乎聖經原則</span>
            <strong>${step.comparison.biblical}</strong>
          </div>
          <div class="comp-col comp-no">
            <span class="comp-tag">✕ 非聖經榜樣</span>
            <strong>${step.comparison.contrast}</strong>
          </div>
        </div>
        <p class="comp-reason">${step.comparison.reason}</p>
      </div>
    `
        : ''
    }

    <div class="doc-section">
      <div class="section-heading-row">
        <h3>聖經經節佐證（和合本）</h3>
        <span class="verse-count">${step.verses.length} 處經文</span>
      </div>
      <div class="verse-list">
        ${step.verses
          .map(
            (v) => `
          <article class="verse-card">
            <div class="verse-ref">${v.ref}</div>
            <blockquote class="verse-quote">「${highlightVerseText(v.text, v.highlights)}」</blockquote>
            <p class="verse-note">${v.note}</p>
          </article>
        `
          )
          .join('')}
      </div>
    </div>
    ${step.supplemental ? effectsCard : ''}
  `;

  doctrineContentEl.scrollTop = 0;
  stepCounterEl.textContent = step.supplemental ? '補充' : `${step.stepNumber} / ${conditionCount}`;
  mobilePanelLabelEl.textContent = `${stepLabel(step)}：${step.shortTitle}（${step.verses.length} 處經節）`;
  timelineStageLabel.textContent = `${stepLabel(step)}：${step.title}`;
  btnPrevStep.disabled = activeIndex === 0;
  btnNextStep.disabled = activeIndex === BAPTISM_STEPS.length - 1;
}

function renderOverviewModal() {
  modalBody.innerHTML = `
    <div class="overview-grid">
      ${BAPTISM_STEPS.map(
        (step, idx) => `
        <section class="overview-card">
          <div class="overview-card-head">
            <span class="overview-num">${step.stepNumber ?? '↗'}</span>
            <div>
              <h3>${step.title}</h3>
              <span class="overview-badge">${step.badge}</span>
            </div>
            <button type="button" class="overview-jump-btn" data-jump-idx="${idx}">前往 3D 視角 →</button>
          </div>
          <p class="overview-desc">${step.explanation}</p>
          <div class="overview-verses">
            ${step.verses
              .map(
                (v) => `
              <div class="ov-verse">
                <strong>${v.ref}</strong>：${highlightVerseText(v.text, v.highlights)}
              </div>
            `
              )
              .join('')}
          </div>
        </section>
      `
      ).join('')}
      ${effectsCard}
    </div>
  `;

  modalBody.querySelectorAll('[data-jump-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      overviewModal.hidden = true;
      selectStepByIndex(Number(btn.dataset.jumpIdx));
    });
  });
}

function syncToolbarButtons(step) {
  btnClarity.classList.toggle('is-active', Boolean(step.underwaterClarity));
  btnFlow.classList.toggle('is-active', Boolean(step.showFlowArrows));
}

function syncPlayIcon(playing) {
  iconPlay.style.display = playing ? 'none' : 'block';
  iconPause.style.display = playing ? 'block' : 'none';
  btnPlay.classList.toggle('is-playing', playing);
}

function selectStepByIndex(idx, { animateCamera = true } = {}) {
  activeIndex = Math.max(0, Math.min(BAPTISM_STEPS.length - 1, idx));
  const step = BAPTISM_STEPS[activeIndex];

  renderDoctrinePanel(step);
  syncToolbarButtons(step);
  syncPlayIcon(false);
  timelineSlider.value = String(step.animTime);

  stepListEl.querySelectorAll('.step-item').forEach((el, i) => {
    el.classList.toggle('is-active', i === activeIndex);
  });
  timelineTicks.querySelectorAll('.tick-mark').forEach((el, i) => {
    el.classList.toggle('is-active', i === activeIndex);
  });

  if (viewer) {
    viewer.focusStep(step, { animateCamera });
  }
}

function findNearestStepIndex(timeSec) {
  let bestIdx = 0;
  let bestDist = Infinity;
  BAPTISM_STEPS.forEach((s, i) => {
    const d = Math.abs(s.animTime - timeSec);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  });
  return bestIdx;
}

// Resolve optional initial ?step=<id> deep-link
const urlParams = new URLSearchParams(window.location.search);
const initialStepParam = urlParams.get('step');
if (initialStepParam) {
  const foundIdx = BAPTISM_STEPS.findIndex((s) => s.id === initialStepParam);
  if (foundIdx !== -1) activeIndex = foundIdx;
}
const startInTeaching = urlParams.get('mode') === 'teaching';

// Initialize UI & 3D Viewer
renderStepRail();
renderTimelineTicks();
renderDoctrinePanel(BAPTISM_STEPS[activeIndex]);
renderOverviewModal();

try {
viewer = new BaptismViewer(canvasContainer, hotspotLayer, BAPTISM_STEPS, {
  onProgress: (pct) => {
    loadingProgress.textContent = `正在載入 Blender 3D 場景 (${pct}%)…`;
  },
  onLoaded: () => {
    loadingOverlay.classList.add('is-hidden');
    setTimeout(() => loadingOverlay.remove(), 450);
    selectStepByIndex(activeIndex, { animateCamera: false });
    viewer.setAnimTimeImmediate(BAPTISM_STEPS[activeIndex].animTime);
    const cam = BAPTISM_STEPS[activeIndex].camera;
    viewer.camera.position.set(...cam.position);
    viewer.controls.target.set(...cam.target);
    viewer.controls.update();
    if (startInTeaching) setMode('teaching', { instant: true });
  },
  onFrame: () => teaching.update(),
  onError: () => {
    loadingProgress.textContent = '3D 模型載入失敗，請重新整理頁面。';
  },
  onSelectStep: (stepId) => {
    const idx = BAPTISM_STEPS.findIndex((s) => s.id === stepId);
    if (idx !== -1) {
      selectStepByIndex(idx);
      if (window.innerWidth <= 960) {
        doctrinePanelEl.classList.add('is-expanded');
      }
    }
  },
  onTimeUpdate: (t, isAutoPlay) => {
    timelineSlider.value = t.toFixed(2);
    if (isAutoPlay) {
      const nearIdx = findNearestStepIndex(t);
      if (nearIdx !== activeIndex) {
        activeIndex = nearIdx;
        const step = BAPTISM_STEPS[activeIndex];
        renderDoctrinePanel(step);
        stepListEl.querySelectorAll('.step-item').forEach((el, i) => {
          el.classList.toggle('is-active', i === activeIndex);
        });
        timelineTicks.querySelectorAll('.tick-mark').forEach((el, i) => {
          el.classList.toggle('is-active', i === activeIndex);
        });
      }
    }
  },
});
} catch (error) {
  console.warn('3D viewer unavailable:', error);
  loadingProgress.textContent = '此瀏覽器無法開啟 WebGL；仍可閱讀教材。';
  loadingOverlay.style.pointerEvents = 'none';
  for (const control of [btnClarity, btnFlow, btnWireframe, btnResetCam, btnPlay, timelineSlider, btnModeTeaching]) control.disabled = true;
  doctrinePanelEl.classList.add('is-expanded');
}

// Toolbar & Controls events
btnModeGuided.addEventListener('click', () => setMode('guided'));
btnModeTeaching.addEventListener('click', () => setMode('teaching'));

btnClarity.addEventListener('click', () => {
  const next = !btnClarity.classList.contains('is-active');
  btnClarity.classList.toggle('is-active', next);
  viewer.setUnderwaterClarity(next);
});

btnFlow.addEventListener('click', () => {
  const next = !btnFlow.classList.contains('is-active');
  btnFlow.classList.toggle('is-active', next);
  viewer.setFlowArrowsVisible(next);
});

btnWireframe.addEventListener('click', () => {
  const next = !btnWireframe.classList.contains('is-active');
  btnWireframe.classList.toggle('is-active', next);
  viewer.setWireframe(next);
});

btnResetCam.addEventListener('click', () => {
  viewer.resetStepCamera(BAPTISM_STEPS[activeIndex]);
});

btnOverview.addEventListener('click', () => {
  overviewModal.hidden = false;
});

btnCloseModal.addEventListener('click', () => {
  overviewModal.hidden = true;
});

overviewModal.addEventListener('click', (e) => {
  if (e.target === overviewModal) overviewModal.hidden = true;
});

btnPrevStep.addEventListener('click', () => {
  if (activeIndex > 0) selectStepByIndex(activeIndex - 1);
});

btnNextStep.addEventListener('click', () => {
  if (activeIndex < BAPTISM_STEPS.length - 1) selectStepByIndex(activeIndex + 1);
});

btnTogglePanel.addEventListener('click', () => {
  doctrinePanelEl.classList.toggle('is-expanded');
});

btnPlay.addEventListener('click', () => {
  const nextPlay = !viewer.isPlaying;
  viewer.setPlaying(nextPlay);
  syncPlayIcon(nextPlay);
});

timelineSlider.addEventListener('input', (e) => {
  const t = Number(e.target.value);
  syncPlayIcon(false);
  viewer.setAnimTimeImmediate(t);
  const nearIdx = findNearestStepIndex(t);
  if (nearIdx !== activeIndex) {
    activeIndex = nearIdx;
    renderDoctrinePanel(BAPTISM_STEPS[activeIndex]);
    stepListEl.querySelectorAll('.step-item').forEach((el, i) => {
      el.classList.toggle('is-active', i === activeIndex);
    });
    timelineTicks.querySelectorAll('.tick-mark').forEach((el, i) => {
      el.classList.toggle('is-active', i === activeIndex);
    });
  }
});

// Keyboard shortcuts (Left/Right arrows, Space for play/pause, Esc closes modal)
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !overviewModal.hidden) {
    overviewModal.hidden = true;
    return;
  }
  if (!overviewModal.hidden) return;
  if (teaching.active) {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && teaching.handleKey(e)) e.preventDefault();
    return;
  }
  if (e.key === 'ArrowRight') {
    if (activeIndex < BAPTISM_STEPS.length - 1) selectStepByIndex(activeIndex + 1);
  } else if (e.key === 'ArrowLeft') {
    if (activeIndex > 0) selectStepByIndex(activeIndex - 1);
  } else if (e.key === ' ') {
    e.preventDefault();
    const nextPlay = !viewer.isPlaying;
    viewer.setPlaying(nextPlay);
    syncPlayIcon(nextPlay);
  }
});
