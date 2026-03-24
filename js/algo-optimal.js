/* ============================================================
   algo-optimal.js — Optimal Page Replacement Algorithm
   ============================================================ */

/**
 * Find the frame index to replace using the Optimal (Bélády's) strategy.
 * Evicts the page whose next use is furthest in the future (or never used again).
 *
 * @param {Array}  frames          - Current frames array
 * @param {Array}  referenceString - Full reference string
 * @param {number} currentStep     - Current step index (0-based)
 * @returns {number} Frame index to evict
 */
function optimalFindReplacement(frames, referenceString, currentStep) {
  // 1. Prefer an empty frame first
  const emptyIdx = frames.findIndex(f => f === null);
  if (emptyIdx !== -1) return emptyIdx;

  // 2. Look ahead in the reference string
  const futureRefs = referenceString.slice(currentStep + 1);
  let furthest = -1;
  let idx = 0;

  for (let i = 0; i < frames.length; i++) {
    const page = frames[i].pageNum;
    const nextUseIndex = futureRefs.indexOf(page);

    if (nextUseIndex === -1) {
      // This page is never used again — perfect eviction candidate
      return i;
    }

    if (nextUseIndex > furthest) {
      furthest = nextUseIndex;
      idx = i;
    }
  }

  return idx;
}

/**
 * Build the explanation HTML for the Optimal algorithm modal.
 *
 * @param {Array}  frames          - Current frames snapshot
 * @param {Array}  referenceString - Full reference string
 * @param {number} currentStep
 * @returns {string} HTML string
 */
function optimalExplanationHTML(frames, referenceString, currentStep) {
  const framesSummary = frames.map(f => f ? `P${f.pageNum}` : '·').join(', ');
  const remaining = referenceString.slice(currentStep);
  const futureText = remaining.length > 0 ? remaining.join(', ') : '(end of string)';

  return `
    <h3>Optimal Page Replacement (Bélády's Algorithm)</h3>
    <p>
      The Optimal algorithm replaces the page whose <strong>next use is furthest in the
      future</strong>. It is provably the best possible strategy and produces the fewest
      page faults — but it requires knowing the entire future reference string, making it
      impossible to implement in a real OS.
    </p>
    <h3>How it works</h3>
    <ol>
      <li>On a page fault, scan all currently loaded pages.</li>
      <li>For each page in memory, find its next occurrence in the remaining reference string.</li>
      <li>Evict the page with the furthest (or absent) next use.</li>
    </ol>
    <h3>Current Memory State</h3>
    <div class="state-box">
      Frames: <span>${framesSummary}</span><br>
      Remaining refs: <span>${futureText}</span>
    </div>
    <p style="margin-top:14px">
      <strong>Use:</strong> Optimal serves as a theoretical benchmark. Comparing LRU's
      fault count against Optimal shows how close the practical algorithm comes to the
      best achievable performance.
    </p>
  `;
}
