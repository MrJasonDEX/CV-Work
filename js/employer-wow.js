/* Employer-facing interaction layer. GSAP is optional; all core navigation works without it. */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gate = document.getElementById('destinationGate');
  const portfolioLink = document.getElementById('enterPortfolio');

  // Subtle pointer-follow light on the two destination cards.
  document.querySelectorAll('.destination-option').forEach(card => {
    card.addEventListener('pointermove', event => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--pointer-x', (event.clientX - rect.left) + 'px');
      card.style.setProperty('--pointer-y', (event.clientY - rect.top) + 'px');
    }, { passive: true });
  });

  // Animate the portfolio once its original lime intro has finished.
  const animatePortfolio = () => {
    if (reduceMotion || !window.gsap) return;
    const gsap = window.gsap;
    const lines = document.querySelectorAll('.hero h1 .line');
    if (!lines.length) return;
    gsap.fromTo(lines, { y: 55, opacity: 0, filter: 'blur(8px)' }, {
      y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.05,
      stagger: 0.12, ease: 'power4.out', clearProps: 'filter'
    });
    gsap.fromTo('.hero-description', { y: 24, opacity: 0 }, {
      y: 0, opacity: 1, duration: .8, delay: .25, ease: 'power3.out'
    });
    gsap.fromTo('.hero-art', { scale: .88, opacity: 0, rotate: -5 }, {
      scale: 1, opacity: 1, rotate: 0, duration: 1.2, delay: .18, ease: 'power3.out'
    });
    gsap.fromTo('.hero-cta', { y: 16, opacity: 0 }, {
      y: 0, opacity: 1, duration: .65, delay: .48, stagger: .1, ease: 'power3.out'
    });
  };

  if (portfolioLink) {
    portfolioLink.addEventListener('click', () => {
      window.setTimeout(animatePortfolio, 1850);
    });
  }

  // Scroll progress indicator, using the existing portfolio element.
  const progress = document.getElementById('scrollLine');
  let ticking = false;
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const amount = max > 0 ? window.scrollY / max : 0;
    if (progress) progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, amount)) + ')';
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateProgress);
      ticking = true;
    }
  }, { passive: true });
  updateProgress();

  // Keep the navigation context clear as visitors move through the portfolio.
  const navLinks = [...document.querySelectorAll('.navlinks a[href^="#"]')];
  const sections = navLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(link => {
          const active = link.getAttribute('href') === '#' + entry.target.id;
          link.classList.toggle('is-current', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-25% 0px -60% 0px', threshold: 0 });
    sections.forEach(section => observer.observe(section));
  }

  // Gentle reveal motion for content not already managed by the portfolio's own reveal system.
  if (!reduceMotion && window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    window.gsap.utils.toArray('.world, .project-card, .career-row').forEach((item, index) => {
      window.gsap.fromTo(item, { y: 22, opacity: 0.35 }, {
        y: 0, opacity: 1, duration: .75, ease: 'power3.out',
        scrollTrigger: { trigger: item, start: 'top 88%', once: true }
      });
    });
  }
})();
