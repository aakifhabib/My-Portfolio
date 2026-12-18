document.getElementById('year').textContent = new Date().getFullYear();
if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  document.querySelectorAll('.tilt-card').forEach(card => {
    card.addEventListener('pointermove', event => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--rx', ((event.clientX - rect.left) / rect.width - .5) * 2);
      card.style.setProperty('--ry', ((event.clientY - rect.top) / rect.height - .5) * 2);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', 0); card.style.setProperty('--ry', 0); });
  });
}
