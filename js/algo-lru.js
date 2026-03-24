/* ============================================================
   algo-lru.js — LRU Page Replacement Algorithm
   ============================================================ */

/**
 * Find the frame index to replace using the LRU strategy.
 * Returns the index of the frame whose page was least recently used.
 *
 * @param {Array} frames - Current frame array (each entry: { pageNum, lastUsed, ... } | null)
 * @returns {number} Frame index to evict
 */
function lruFindReplacement(frames) {
  // 1. Prefer an empty frame first
  const emptyIdx = frames.findIndex(f => f === null);
  if (emptyIdx !== -1) return emptyIdx;

  // 2. Find the frame with the smallest lastUsed timestamp
  let oldest = Infinity;
  let idx = 0;

  for (let i = 0; i < frames.length; i++) {
    if (frames[i].lastUsed < oldest) {
      oldest = frames[i].lastUsed;
      idx = i;
    }
  }

  return idx;
}

/**
 * Return the index of the current LRU candidate (used for UI badge).
 * Returns -1 if all frames are empty.
 *
 * @param {Array} frames
 * @returns {number}
 */
function lruCandidateIndex(frames) {
  let oldest = Infinity;
  let idx = -1;

  for (let i = 0; i < frames.length; i++) {
    if (frames[i] && frames[i].lastUsed < oldest) {
      oldest = frames[i].lastUsed;
      idx = i;
    }
  }

  return idx;
}

/**
 * Build the explanation HTML for the LRU algorithm modal.
 *
 * @param {Array}  frames      - Current frames snapshot
 * @param {number} pageSizeKB
 * @returns {string} HTML string
 */
function lruExplanationHTML(frames, pageSizeKB) {
  const framesSummary = frames.map(f => f ? `P${f.pageNum}` : '·').join(', ');
  const lruIdx = lruCandidateIndex(frames);
  const candidateText = lruIdx >= 0
    ? `Frame ${lruIdx} (P${frames[lruIdx].pageNum})`
    : 'All frames empty';

  return `
    <h3>Least Recently Used (LRU)</h3>
    <p>
      When a page fault occurs, LRU selects the page that was last accessed furthest in
      the past for eviction. The assumption: if a page hasn't been used recently, it is
      less likely to be needed soon.
    </p>
    <h3>How it works</h3>
    <ol>
      <li>On each memory access, record the step number as the page's <em>access timestamp</em>.</li>
      <li>On a page fault, scan all frames to find the one with the <strong>smallest timestamp</strong>.</li>
      <li>Evict that page and load the newly requested page into its frame.</li>
    </ol>
    <h3>Current Memory State</h3>
    <div class="state-box">
      Frames: <span>${framesSummary}</span><br>
      LRU candidate: <span>${candidateText}</span>
    </div>
    <p style="margin-top:14px">
      <strong>Trade-offs:</strong> LRU is a strong approximation of optimal in practice.
      Real hardware uses approximate LRU (reference bits, clock algorithm) since true
      per-access timestamps are expensive.
    </p>
  `;
}
