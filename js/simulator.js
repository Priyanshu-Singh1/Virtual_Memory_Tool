/* ============================================================
   simulator.js — Core Simulation Engine
   Depends on: algo-lru.js, algo-optimal.js, toast.js
   ============================================================ */

class MemorySimulator {
  constructor() {
    this.totalMemoryKB   = 64;
    this.pageSizeKB      = 4;
    this.processSizeKB   = 18;
    this.referenceString = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];

    this.frames        = [];
    this.pageTable     = new Map();
    this.accessHistory = [];
    this.stepResults   = [];   // 'fault' | 'hit' per step

    this.pageFaults  = 0;
    this.pageHits    = 0;
    this.currentStep = 0;
    this.algorithm   = 'lru';

    this.autoRunInterval = null;
    this.autoSpeed       = 1;   // 1–5

    this.processPages          = [];
    this.internalFragmentationKB = 0;

    this._bindControls();
    this.calculateProcessPages();
    this.resetSimulation();
  }

  /* ─────────────── Control Binding ─────────────── */

  _bindControls() {
    const bind = (id, prop, suffix, extra) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', e => {
        this[prop] = parseInt(e.target.value);
        const valEl = document.getElementById(id + 'Value');
        if (valEl) valEl.textContent = `${this[prop]} ${suffix}`;
        if (extra) extra();
        this.calculateProcessPages();
        this.resetSimulation();
      });
    };

    bind('memorySize',  'totalMemoryKB',  'KB');
    bind('pageSize',    'pageSizeKB',     'KB');
    bind('processSize', 'processSizeKB',  'KB');

    const refEl = document.getElementById('refString');
    if (refEl) {
      refEl.addEventListener('change', e => {
        const parsed = e.target.value
          .split(',')
          .map(Number)
          .filter(n => !isNaN(n) && n > 0);
        if (parsed.length > 0) {
          this.referenceString = parsed;
          this.resetSimulation();
        }
      });
    }
  }

  /* ─────────────── Process / Page Calc ─────────────── */

  calculateProcessPages() {
    const count = Math.ceil(this.processSizeKB / this.pageSizeKB);
    this.internalFragmentationKB = (count * this.pageSizeKB) - this.processSizeKB;
    this.processPages = [];

    for (let i = 0; i < count; i++) {
      const remaining = this.processSizeKB - (i * this.pageSizeKB);
      const usedKB    = Math.min(this.pageSizeKB, remaining);
      this.processPages.push({
        pageNum:  i + 1,
        usedKB,
        unusedKB: this.pageSizeKB - usedKB,
      });
    }

    const calcEl = document.getElementById('pageCalculation');
    if (calcEl) {
      calcEl.textContent =
        `${count} pages × ${this.pageSizeKB} KB = ${count * this.pageSizeKB} KB allocated`;
    }

    const fragEl = document.getElementById('fragmentationInfo');
    if (fragEl) {
      fragEl.textContent =
        `Internal frag: ${this.internalFragmentationKB} KB wasted in last page`;
    }
  }

  /* ─────────────── Algorithm ─────────────── */

  setAlgorithm(algo) {
    this.algorithm = algo;
  }

  _findReplacement() {
    if (this.algorithm === 'lru') {
      return lruFindReplacement(this.frames);
    }
    return optimalFindReplacement(this.frames, this.referenceString, this.currentStep);
  }

  /* ─────────────── Reset ─────────────── */

  resetSimulation() {
    this.stopAutoRun();

    const frameCount  = Math.floor(this.totalMemoryKB / this.pageSizeKB);
    this.frames       = Array(frameCount).fill(null);
    this.pageTable    = new Map();
    this.accessHistory = [];
    this.stepResults   = [];
    this.pageFaults   = 0;
    this.pageHits     = 0;
    this.currentStep  = 0;

    this._updateMetrics();
    this._renderFrames();
    this._renderPageTable();
    this._renderSequence();
    this._clearLog();
    this._hideBadges();

    const badge = document.getElementById('currentEventBadge');
    if (badge) badge.innerHTML = '';

    const prev = document.getElementById('prevStep');
    const next = document.getElementById('nextStep');
    const auto = document.getElementById('autoRun');
    if (prev) prev.disabled = true;
    if (next) next.disabled = false;
    if (auto) {
      auto.innerHTML = '<i class="fas fa-play"></i> Auto';
      auto.classList.remove('stop');
    }

    this._computeComparison();
  }

  /* ─────────────── Stepping ─────────────── */

  nextStep() {
    if (this.currentStep >= this.referenceString.length) return;

    const page       = this.referenceString[this.currentStep];
    const frameIndex = this.frames.findIndex(f => f?.pageNum === page);
    let isPageFault  = false;
    let replacedPage = null;

    if (frameIndex === -1) {
      isPageFault = true;
      this.pageFaults++;

      const replaceIndex = this._findReplacement();
      replacedPage = this.frames[replaceIndex]?.pageNum;
      if (replacedPage != null) this.pageTable.delete(replacedPage);

      const pi = this.processPages.find(p => p.pageNum === page)
        || { pageNum: page, usedKB: this.pageSizeKB, unusedKB: 0 };

      this.frames[replaceIndex] = {
        pageNum:  pi.pageNum,
        usedKB:   pi.usedKB,
        unusedKB: pi.unusedKB,
        lastUsed: this.currentStep,
      };
      this.pageTable.set(page, replaceIndex);
    } else {
      this.pageHits++;
      this.frames[frameIndex].lastUsed = this.currentStep;
    }

    this.accessHistory.push({
      step: this.currentStep,
      page, isPageFault, replacedPage,
      frames: JSON.parse(JSON.stringify(this.frames)),
    });
    this.stepResults.push(isPageFault ? 'fault' : 'hit');
    this.currentStep++;

    this._updateMetrics();
    this._renderFrames(page, isPageFault);
    this._renderPageTable();
    this._renderSequence();
    this._addLogEntry(page, isPageFault, replacedPage, this.currentStep - 1);
    this._showBadge(isPageFault);
    this._updateEventBadge(page, isPageFault, replacedPage);

    const prev = document.getElementById('prevStep');
    const next = document.getElementById('nextStep');
    if (prev) prev.disabled = false;

    const done = this.currentStep >= this.referenceString.length;
    if (next) next.disabled = done;

    if (done && this.autoRunInterval) {
      this.stopAutoRun();
      const auto = document.getElementById('autoRun');
      if (auto) { auto.innerHTML = '<i class="fas fa-play"></i> Auto'; auto.classList.remove('stop'); }
      showToast('Simulation complete!', 'info');
    }
  }

  prevStep() {
    if (this.currentStep <= 0) return;

    this.currentStep--;
    this.stepResults.pop();
    const prev = this.accessHistory.pop();

    this.frames    = JSON.parse(JSON.stringify(prev.frames));
    this.pageTable = new Map();
    this.frames.forEach((f, i) => { if (f) this.pageTable.set(f.pageNum, i); });

    if (prev.isPageFault) this.pageFaults--;
    else this.pageHits--;

    this._updateMetrics();
    this._renderFrames();
    this._renderPageTable();
    this._renderSequence();
    this._removeLastLogEntry();
    this._hideBadges();

    const badge = document.getElementById('currentEventBadge');
    if (badge) badge.innerHTML = '';

    const prevBtn = document.getElementById('prevStep');
    const nextBtn = document.getElementById('nextStep');
    if (prevBtn) prevBtn.disabled = this.currentStep <= 0;
    if (nextBtn) nextBtn.disabled = false;
  }

  /* ─────────────── Auto Run ─────────────── */

  get _autoDelay() {
    return [2000, 1500, 1000, 600, 300][Math.min(this.autoSpeed - 1, 4)];
  }

  toggleAutoRun() {
    if (this.autoRunInterval) {
      this.stopAutoRun();
      const btn = document.getElementById('autoRun');
      if (btn) { btn.innerHTML = '<i class="fas fa-play"></i> Auto'; btn.classList.remove('stop'); }
    } else {
      if (this.currentStep >= this.referenceString.length) this.resetSimulation();
      this._startAutoRun();
      const btn = document.getElementById('autoRun');
      if (btn) { btn.innerHTML = '<i class="fas fa-stop"></i> Stop'; btn.classList.add('stop'); }
    }
  }

  _startAutoRun() {
    this.autoRunInterval = setInterval(() => this.nextStep(), this._autoDelay);
  }

  stopAutoRun() {
    if (this.autoRunInterval) {
      clearInterval(this.autoRunInterval);
      this.autoRunInterval = null;
    }
  }

  increaseSpeed() {
    if (this.autoSpeed < 5) {
      this.autoSpeed++;
      const el = document.getElementById('speedVal');
      if (el) el.textContent = this.autoSpeed + '×';
      if (this.autoRunInterval) { this.stopAutoRun(); this._startAutoRun(); }
    }
  }

  decreaseSpeed() {
    if (this.autoSpeed > 1) {
      this.autoSpeed--;
      const el = document.getElementById('speedVal');
      if (el) el.textContent = this.autoSpeed + '×';
      if (this.autoRunInterval) { this.stopAutoRun(); this._startAutoRun(); }
    }
  }

  /* ─────────────── Metrics ─────────────── */

  _updateMetrics() {
    const total    = this.pageFaults + this.pageHits;
    const hitRatio = total > 0 ? Math.round((this.pageHits / total) * 100) : 0;
    const hitPct   = total > 0 ? (this.pageHits   / total) * 100 : 0;
    const faultPct = total > 0 ? (this.pageFaults  / total) * 100 : 0;
    const pct      = this.referenceString.length > 0
      ? (this.currentStep / this.referenceString.length) * 100 : 0;

    this._set('faultCount',   this.pageFaults);
    this._set('hitRatio',     `${hitRatio}%`);
    this._set('currentStep',  `${this.currentStep}/${this.referenceString.length}`);
    this._set('fragmentation',`${this.internalFragmentationKB} KB`);
    this._set('seqStepLabel', `${this.currentStep}/${this.referenceString.length}`);
    this._set('progressPct',  `${Math.round(pct)}%`);
    this._set('hitsVal',      this.pageHits);
    this._set('faultsVal',    this.pageFaults);

    const fill = document.getElementById('progressFill');
    if (fill) fill.style.width = `${pct}%`;

    const hBar = document.getElementById('hitsBar');
    const fBar = document.getElementById('faultsBar');
    if (hBar) hBar.style.width = `${hitPct}%`;
    if (fBar) fBar.style.width = `${faultPct}%`;
  }

  _set(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  /* ─────────────── Comparison ─────────────── */

  _computeComparison() {
    const runAlgo = (algo) => {
      const fc = Math.floor(this.totalMemoryKB / this.pageSizeKB);
      let frames = Array(fc).fill(null);
      let faults = 0, hits = 0;

      this.referenceString.forEach((page, step) => {
        const fi = frames.findIndex(f => f?.pageNum === page);
        if (fi === -1) {
          faults++;
          let replIdx;
          if (algo === 'lru') {
            replIdx = lruFindReplacement(frames);
          } else {
            replIdx = optimalFindReplacement(frames, this.referenceString, step);
          }
          const pi = this.processPages.find(p => p.pageNum === page)
            || { pageNum: page, usedKB: this.pageSizeKB, unusedKB: 0 };
          frames[replIdx] = { pageNum: pi.pageNum, usedKB: pi.usedKB, unusedKB: pi.unusedKB, lastUsed: step };
        } else {
          hits++;
          frames[fi].lastUsed = step;
        }
      });

      const total = faults + hits;
      return { faults, hits, hitPct: total > 0 ? Math.round((hits / total) * 100) : 0 };
    };

    const lru = runAlgo('lru');
    const opt = runAlgo('optimal');

    const set = (id, val, cls) => {
      const el = document.getElementById(id);
      if (el) { el.textContent = val; el.className = `compare-cell ${cls}`; }
    };

    const lruFaultCls = lru.faults <= opt.faults ? 'val-good' : 'val-bad';
    const optFaultCls = opt.faults <= lru.faults ? 'val-good' : 'val-bad';
    const lruHitCls   = lru.hitPct >= opt.hitPct  ? 'val-good' : 'val-bad';
    const optHitCls   = opt.hitPct >= lru.hitPct  ? 'val-good' : 'val-bad';

    // Only colour if they differ
    set('cmpLruFaults', lru.faults, lru.faults !== opt.faults ? lruFaultCls : '');
    set('cmpOptFaults', opt.faults, lru.faults !== opt.faults ? optFaultCls : '');
    set('cmpLruHit',    `${lru.hitPct}%`, lru.hitPct !== opt.hitPct ? lruHitCls : '');
    set('cmpOptHit',    `${opt.hitPct}%`, lru.hitPct !== opt.hitPct ? optHitCls : '');
  }

  /* ─────────────── Render: Frames ─────────────── */

  _renderFrames(currentPage = null, isPageFault = false) {
    const container = document.getElementById('frames');
    if (!container) return;
    container.innerHTML = '';

    const lruIdx = this.algorithm === 'lru' ? lruCandidateIndex(this.frames) : -1;

    this.frames.forEach((frame, idx) => {
      const card = document.createElement('div');
      card.className = 'frame-card' + (frame === null ? ' empty' : '');

      if (frame !== null && currentPage === frame.pageNum) {
        card.classList.add(isPageFault ? 'fault-anim' : 'hit-anim');
      }

      // Header row
      const header = document.createElement('div');
      header.className = 'frame-num';
      header.textContent = `Frame ${idx}`;
      card.appendChild(header);

      // Content
      const content = document.createElement('div');
      content.className = 'frame-content';

      if (frame !== null) {
        // LRU badge
        if (this.algorithm === 'lru' && idx === lruIdx) {
          const dot = document.createElement('div');
          dot.className = 'frame-lru-badge';
          dot.title = 'LRU candidate for eviction';
          card.appendChild(dot);
        }

        const num = document.createElement('div');
        num.className = 'frame-page-num';
        num.textContent = `P${frame.pageNum}`;
        content.appendChild(num);

        if (frame.unusedKB > 0) {
          const bar = document.createElement('div');
          bar.className = 'frame-frag-bar';
          const fill = document.createElement('div');
          fill.className = 'frame-frag-used';
          fill.style.width = `${(frame.usedKB / this.pageSizeKB) * 100}%`;
          bar.appendChild(fill);
          content.appendChild(bar);
        }

        const label = document.createElement('div');
        label.className = 'frame-frag-label';
        label.textContent = `${frame.usedKB}/${this.pageSizeKB} KB`;
        content.appendChild(label);
      } else {
        const empty = document.createElement('div');
        empty.className = 'frame-page-num';
        empty.textContent = 'empty';
        content.appendChild(empty);
      }

      card.appendChild(content);
      container.appendChild(card);
    });
  }

  /* ─────────────── Render: Page Table ─────────────── */

  _renderPageTable() {
    const tbody = document.getElementById('pageTable');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (this.pageTable.size === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; color:var(--text-dim); padding:16px">
            No pages in memory
          </td>
        </tr>`;
      return;
    }

    [...this.pageTable.entries()].forEach(([page, frame]) => {
      const fd = this.frames[frame];
      const lastAccess = fd.lastUsed != null ? `s${fd.lastUsed}` : '—';

      let nextUse = '∞';
      const remaining = this.referenceString.slice(this.currentStep);
      const fi = remaining.indexOf(page);
      if (fi !== -1) nextUse = `s${this.currentStep + fi}`;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${page}</td>
        <td>${frame}</td>
        <td>${lastAccess}</td>
        <td>${nextUse}</td>
        <td>${fd.usedKB}/${this.pageSizeKB} KB</td>
      `;
      tbody.appendChild(row);
    });
  }

  /* ─────────────── Render: Sequence ─────────────── */

  _renderSequence() {
    const container = document.getElementById('sequence');
    if (!container) return;
    container.innerHTML = '';

    this.referenceString.forEach((page, idx) => {
      const item = document.createElement('div');
      item.className = 'seq-item';
      item.textContent = page;

      if (idx < this.currentStep) {
        item.classList.add('past');
        if (this.stepResults[idx] === 'fault') item.classList.add('was-fault');
        else if (this.stepResults[idx] === 'hit') item.classList.add('was-hit');
      } else if (idx === this.currentStep) {
        item.classList.add('current');
      } else {
        item.classList.add('future');
      }

      container.appendChild(item);
    });

    const current = container.querySelector('.current');
    if (current) current.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  /* ─────────────── UI Helpers ─────────────── */

  _showBadge(isFault) {
    const faultEl = document.getElementById('faultBadge');
    const hitEl   = document.getElementById('hitBadge');
    if (faultEl) faultEl.classList.toggle('hidden', !isFault);
    if (hitEl)   hitEl.classList.toggle('hidden', isFault);
    setTimeout(() => this._hideBadges(), 1000);
  }

  _hideBadges() {
    const faultEl = document.getElementById('faultBadge');
    const hitEl   = document.getElementById('hitBadge');
    if (faultEl) faultEl.classList.add('hidden');
    if (hitEl)   hitEl.classList.add('hidden');
  }

  _updateEventBadge(page, isFault, replacedPage) {
    const el = document.getElementById('currentEventBadge');
    if (!el) return;

    if (isFault) {
      const repl = replacedPage != null ? ` (evicted P${replacedPage})` : '';
      el.innerHTML = `<span class="event-badge fault"><i class="fas fa-times-circle"></i> Fault: P${page}${repl}</span>`;
    } else {
      el.innerHTML = `<span class="event-badge hit"><i class="fas fa-check-circle"></i> Hit: P${page}</span>`;
    }

    showToast(
      isFault ? `Page fault — P${page} loaded` : `Page hit — P${page}`,
      isFault ? 'fault' : 'hit',
    );
  }

  /* ─────────────── Log ─────────────── */

  _addLogEntry(page, isFault, replacedPage, step) {
    const log = document.getElementById('logContent');
    if (!log) return;

    const empty = log.querySelector('.empty-log');
    if (empty) empty.remove();

    const replText = (isFault && replacedPage != null) ? ` → evicted P${replacedPage}` : '';
    const entry = document.createElement('div');
    entry.className = `log-entry ${isFault ? 'fault' : 'hit'}`;
    entry.innerHTML = `
      <div class="log-dot ${isFault ? 'fault' : 'hit'}"></div>
      <span class="log-step">s${step}</span>
      <span class="log-text">
        ${isFault ? 'FAULT' : 'HIT  '}: <span class="log-page">P${page}</span>${replText}
      </span>
    `;
    log.prepend(entry);
  }

  _removeLastLogEntry() {
    const log = document.getElementById('logContent');
    if (!log) return;
    if (log.firstChild) log.removeChild(log.firstChild);
    if (!log.children.length) this._clearLog();
  }

  _clearLog() {
    const log = document.getElementById('logContent');
    if (log) log.innerHTML = '<div class="empty-log">No events yet. Press Next to start.</div>';
  }

  /* ─────────────── Explanation Modal ─────────────── */

  showExplanation() {
    const isLRU = this.algorithm === 'lru';
    const html  = isLRU
      ? lruExplanationHTML(this.frames, this.pageSizeKB)
      : optimalExplanationHTML(this.frames, this.referenceString, this.currentStep);

    const title = document.getElementById('modalTitle');
    const body  = document.getElementById('modalBody');
    if (title) title.textContent = isLRU ? 'LRU Algorithm' : 'Optimal Algorithm';
    if (body)  body.innerHTML = html;

    const modal = document.getElementById('explanationModal');
    if (modal) modal.classList.add('open');
  }
}

/* ── Modal close helpers ── */
function closeModal() {
  const modal = document.getElementById('explanationModal');
  if (modal) modal.classList.remove('open');
}

document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('explanationModal');
  if (modal) {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal();
    });
  }
});
