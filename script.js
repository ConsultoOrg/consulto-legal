(() => {
  const tocLinks = Array.from(document.querySelectorAll('.legal-contents a[href^="#"]'));
  const sections = tocLinks
    .map((link) => {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      return section ? { link, section, id } : null;
    })
    .filter(Boolean);

  const progressBar = document.querySelector('.read-progress-bar');
  const printBtn = document.querySelector('[data-print-policy]');

  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  const updateProgress = () => {
    if (!progressBar) return;
    const scrollTop = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
    progressBar.style.width = `${pct.toFixed(1)}%`;
  };

  const setActiveLink = (activeId) => {
    for (const item of sections) {
      item.link.classList.toggle('is-active', item.id === activeId);
    }
  };

  if (sections.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0) {
          setActiveLink(visible[0].target.id);
        }
      },
      {
        rootMargin: '-18% 0px -65% 0px',
        threshold: 0,
      }
    );

    sections.forEach((item) => observer.observe(item.section));
    setActiveLink(window.location.hash ? window.location.hash.slice(1) : sections[0].id);
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
})();
