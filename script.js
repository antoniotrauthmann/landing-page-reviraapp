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

  const setGlowPosition = (clientX, clientY) => {
    pointerX = clientX;
    pointerY = clientY;
    pointerGlow.classList.add('is-active');
    document.documentElement.classList.add('has-pointer-glow');

    if (animationFrame) return;
    animationFrame = window.requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--pointer-x', `${pointerX}px`);
      document.documentElement.style.setProperty('--pointer-y', `${pointerY}px`);
      animationFrame = 0;
    });
  };
  const updatePointerGlow = (event) => setGlowPosition(event.clientX, event.clientY);
  const updateTouchGlow = (event) => {
    const touch = event.touches[0];
    if (touch) setGlowPosition(touch.clientX, touch.clientY);
  };
  const finishTouchGlow = (event) => {
    if (event.touches.length > 0) {
      updateTouchGlow(event);
      return;
    }

    hideGlow();
  };
  const hideGlow = () => {
    pointerGlow.classList.remove('is-active');
    document.documentElement.classList.remove('has-pointer-glow');
  };

  window.addEventListener('pointermove', updatePointerGlow, { passive: true });
  window.addEventListener('pointerdown', updatePointerGlow, { passive: true });
  window.addEventListener('pointercancel', (event) => {
    if (event.pointerType !== 'touch') hideGlow();
  });
  window.addEventListener('touchstart', updateTouchGlow, { passive: true });
  window.addEventListener('touchmove', updateTouchGlow, { passive: true });
  window.addEventListener('touchend', finishTouchGlow, { passive: true });
  window.addEventListener('touchcancel', finishTouchGlow, { passive: true });
}

const videos = Array.from(document.querySelectorAll('video[data-play-when-visible]'));
const visibleVideos = new Set();
let videoObserver = null;

const isVideoInViewport = (video) => {
  const bounds = video.getBoundingClientRect();
  return bounds.bottom > 0 && bounds.right > 0
    && bounds.top < window.innerHeight && bounds.left < window.innerWidth;
};
const isVideoVisible = (video) => videoObserver
  ? visibleVideos.has(video)
  : isVideoInViewport(video);
const getVideoFallback = (video) => {
  const container = video.closest('.hero-device, .demo-card');
  return container && container.querySelector('.video-play-fallback');
};

const tryPlayVideo = (video, fallback) => {
  if (!isVideoVisible(video) || document.visibilityState !== 'visible') return;

  video.play().then(() => {
    fallback.hidden = true;
  }).catch((error) => {
    if (error.name === 'AbortError') return;
    if (!isVideoVisible(video) || document.visibilityState !== 'visible') return;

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

videos.forEach((video) => {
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
    if (!isVideoVisible(video) || document.visibilityState !== 'visible') {
      video.pause();
      return;
    }

    fallback.hidden = true;
  });
});

if ('IntersectionObserver' in window) {
  videoObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const video = entry.target;
      const isVisible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      const fallback = getVideoFallback(video);

      if (isVisible) {
        visibleVideos.add(video);
        if (fallback) tryPlayVideo(video, fallback);
        return;
      }

      visibleVideos.delete(video);
      video.pause();
      if (fallback) fallback.hidden = true;
    });
  }, { threshold: 0.25 });

  videos.forEach((video) => videoObserver.observe(video));
} else {
  const updateVideosInViewport = () => {
    videos.forEach((video) => {
      const fallback = getVideoFallback(video);
      if (isVideoInViewport(video) && fallback) {
        tryPlayVideo(video, fallback);
      } else {
        video.pause();
        if (fallback) fallback.hidden = true;
      }
    });
  };

  window.addEventListener('scroll', updateVideosInViewport, { passive: true });
  window.addEventListener('resize', updateVideosInViewport);
  updateVideosInViewport();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    videos.forEach((video) => video.pause());
    return;
  }

  videos.forEach((video) => {
    if (!video.paused) return;
    const fallback = getVideoFallback(video);
    if (fallback && isVideoVisible(video)) tryPlayVideo(video, fallback);
  });
});
