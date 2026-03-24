/* ============================================================
   toast.js — Global Toast Notification Utility
   ============================================================ */

/**
 * Show a brief toast notification at the bottom of the screen.
 * @param {string} msg   - Message text
 * @param {'info'|'fault'|'hit'} type - Visual style
 * @param {number} duration - Auto-dismiss delay in ms
 */
function showToast(msg, type = 'info', duration = 1800) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  const iconMap = { fault: 'times', hit: 'check', info: 'info' };
  const icon = iconMap[type] || 'info';

  toast.className = `toast ${type} show`;
  toast.innerHTML = `<i class="fas fa-${icon}-circle"></i> ${msg}`;

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), duration);
}
