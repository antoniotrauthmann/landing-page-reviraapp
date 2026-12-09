document.querySelectorAll('[data-carousel]').forEach((carousel) => {
  const track = carousel.querySelector('[data-carousel-track]');
  const previous = carousel.querySelector('[data-carousel-prev]');
  const next = carousel.querySelector('[data-carousel-next]');
  const status = carousel.querySelector('[data-carousel-status]');

  if (!track || !previous || !next || !status) return;

  const slides = Array.from(track.children);
  if (slides.length === 0) return;

  const getCurrentSlide = () => {
    const trackLeft = track.getBoundingClientRect().left;
    let nearestSlide = 0;
    let nearestDistance = Infinity;

    slides.forEach((slide, index) => {
      const slideLeft = slide.getBoundingClientRect().left - trackLeft + track.scrollLeft;
      const distance = Math.abs(slideLeft - track.scrollLeft);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestSlide = index;
      }
    });

    return nearestSlide;
  };
  const update = () => {
    const currentSlide = getCurrentSlide();
    const title = slides[currentSlide].dataset.carouselTitle || `Seção ${currentSlide + 1}`;
    status.textContent = `${title} · ${currentSlide + 1} / ${slides.length}`;
    status.setAttribute('aria-label', `${title}, seção ${currentSlide + 1} de ${slides.length}`);
    const hidePrevious = currentSlide === 0;
    const hideNext = currentSlide === slides.length - 1;

    previous.hidden = hidePrevious;
    next.hidden = hideNext;
    if (hidePrevious && !hideNext && document.activeElement === previous) next.focus({ preventScroll: true });
    if (hideNext && !hidePrevious && document.activeElement === next) previous.focus({ preventScroll: true });
    previous.disabled = hidePrevious;
    next.disabled = hideNext;
  };
  const goToSlide = (index) => {
    const slide = slides[index];
    if (!slide) return;

    const trackLeft = track.getBoundingClientRect().left;
    const left = slide.getBoundingClientRect().left - trackLeft + track.scrollLeft;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    track.scrollTo({ left, behavior });
  };
  const goToHash = () => {
    const id = window.location.hash.slice(1);
    const index = slides.findIndex((slide) => slide.id === id);
    if (index !== -1) goToSlide(index);
  };

  previous.addEventListener('click', () => goToSlide(getCurrentSlide() - 1));
  next.addEventListener('click', () => goToSlide(getCurrentSlide() + 1));
  track.addEventListener('scroll', () => window.requestAnimationFrame(update), { passive: true });
  track.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    goToSlide(Math.max(0, Math.min(slides.length - 1, getCurrentSlide() + direction)));
  });
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const id = link.getAttribute('href').slice(1);
    const index = slides.findIndex((slide) => slide.id === id);
    if (index !== -1) window.requestAnimationFrame(() => goToSlide(index));
  });
  window.addEventListener('hashchange', goToHash);
  window.addEventListener('resize', update);

  update();
  goToHash();
});

const pointerGlow = document.querySelector('[data-pointer-glow]');

if (pointerGlow && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let pointerX = 0;
  let pointerY = 0;
  let animationFrame = 0;

  const updateGlow = (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerGlow.classList.add('is-active');
    document.documentElement.classList.add('has-pointer-glow');

    if (animationFrame) return;
    animationFrame = window.requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--pointer-x', `${pointerX}px`);
      document.documentElement.style.setProperty('--pointer-y', `${pointerY}px`);
      animationFrame = 0;
    });
  };
  const hideGlow = () => {
    pointerGlow.classList.remove('is-active');
    document.documentElement.classList.remove('has-pointer-glow');
  };

  window.addEventListener('pointermove', updateGlow, { passive: true });
  window.addEventListener('pointerdown', updateGlow, { passive: true });
  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') hideGlow();
  });
  window.addEventListener('pointercancel', hideGlow);
}

const autoplayVideos = Array.from(document.querySelectorAll('video[autoplay]'));
const tryPlayVideo = (video, fallback) => {
  video.play().then(() => {
    fallback.hidden = true;
  }).catch((error) => {
    if (error.name === 'NotAllowedError') {
      fallback.hidden = false;
      return;
    }

    fallback.disabled = true;
    fallback.textContent = '!';
    fallback.setAttribute('aria-label', 'Não foi possível reproduzir este vídeo');
    fallback.hidden = false;
    console.error(`Falha ao reproduzir o vídeo ${video.currentSrc}`, error);
  });
};

autoplayVideos.forEach((video) => {
  const container = video.closest('.hero-device, .demo-card');
  if (!container) return;

  const fallback = document.createElement('button');
  fallback.className = 'video-play-fallback';
  fallback.type = 'button';
  fallback.textContent = '▶';
  fallback.setAttribute('aria-label', `Reproduzir ${video.title || 'vídeo'}`);
  fallback.hidden = true;
  container.append(fallback);

  fallback.addEventListener('click', () => tryPlayVideo(video, fallback));
  video.addEventListener('playing', () => {
    fallback.hidden = true;
  });
  tryPlayVideo(video, fallback);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;

  autoplayVideos.forEach((video) => {
    if (video.paused) {
      const container = video.closest('.hero-device, .demo-card');
      const fallback = container && container.querySelector('.video-play-fallback');
      if (fallback) tryPlayVideo(video, fallback);
    }
  });
});
