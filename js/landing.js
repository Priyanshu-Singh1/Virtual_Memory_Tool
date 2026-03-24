/* ============================================================
   landing.js — Hero Memory Grid Animation
   ============================================================ */

(function buildHeroGrid() {
  const grid = document.getElementById('heroGrid');
  if (!grid) return;

  const colors = [
    { c: 'var(--cyan-glow)',   bc: 'rgba(0,212,255,0.3)' },
    { c: 'var(--green-glow)',  bc: 'rgba(0,255,159,0.3)' },
    { c: 'var(--amber-glow)',  bc: 'rgba(255,165,2,0.3)' },
    { c: 'var(--red-glow)',    bc: 'rgba(255,71,87,0.3)' },
  ];

  for (let i = 0; i < 64; i++) {
    const cell = document.createElement('div');
    cell.className = 'mem-cell';
    const color = colors[Math.floor(Math.random() * colors.length)];
    cell.style.setProperty('--c',     color.c);
    cell.style.setProperty('--bc',    color.bc);
    cell.style.setProperty('--d',     `${2 + Math.random() * 4}s`);
    cell.style.setProperty('--delay', `${Math.random() * 4}s`);
    grid.appendChild(cell);
  }
})();
