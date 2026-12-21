// Each team poster slides together the first time it scrolls into view.
(function () {
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.remove('banner--wait');
      seen.unobserve(e.target);
    });
  }, { threshold: 0.3 });

  document.querySelectorAll('.banner').forEach((poster) => {
    if (poster.getBoundingClientRect().top < innerHeight) return;   // already on screen
    poster.classList.add('banner--wait');
    seen.observe(poster);
  });
})();

// Point at a poster (or tap it on a touch screen) and the name and the person move apart.
(function () {
  const touch = matchMedia('(hover: none)').matches;
  document.querySelectorAll('.banner[data-photo]').forEach((poster) => {
    if (touch) return poster.addEventListener('click', () => poster.classList.toggle('banner--open'));
    poster.addEventListener('mouseenter', () => poster.classList.add('banner--open'));
    poster.addEventListener('mouseleave', () => poster.classList.remove('banner--open'));
  });
})();
