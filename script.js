(() => {
  const SUPABASE_URL = 'https://ceaukndlwdyotgemdyup.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_jLL04nR4IlomiWZqoqV4Lw_q3Qw3LWb';

  const progressBar = document.querySelector('.read-progress-bar');
  const printBtn = document.querySelector('[data-print-policy]');
  let activeObserver = null;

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

  const initTocObserver = () => {
    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }

    const tocLinks = Array.from(document.querySelectorAll('.legal-contents a[href^="#"]'));
    const sections = tocLinks
      .map((link) => {
        const id = link.getAttribute('href').slice(1);
        const section = document.getElementById(id);
        return section ? { link, section, id } : null;
      })
      .filter(Boolean);

    const setActiveLink = (activeId) => {
      for (const item of sections) {
        item.link.classList.toggle('is-active', item.id === activeId);
      }
    };

    if (sections.length > 0 && 'IntersectionObserver' in window) {
      activeObserver = new IntersectionObserver(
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

      sections.forEach((item) => activeObserver.observe(item.section));
      setActiveLink(window.location.hash ? window.location.hash.slice(1) : sections[0].id);
    }
  };

  const slugify = (text) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const renderMarkdownIntoArticle = (article, markdown) => {
    const rawHtml = window.marked ? window.marked.parse(markdown) : `<p>${markdown}</p>`;
    const parsed = new DOMParser().parseFromString(rawHtml, 'text/html');
    parsed.querySelectorAll('script').forEach((el) => el.remove());

    const highlights = article.querySelector('.legal-highlights');
    const fragment = document.createDocumentFragment();
    if (highlights) {
      fragment.appendChild(highlights);
    }

    const tocItems = [];
    const usedIds = new Set();
    let currentSection = null;

    const createSection = (headingEl) => {
      let baseId = slugify(headingEl.textContent || 'section');
      let id = baseId;
      let counter = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${counter++}`;
      }
      usedIds.add(id);

      const section = document.createElement('section');
      section.id = id;
      headingEl.id = `${id}-heading`;
      section.setAttribute('aria-labelledby', headingEl.id);
      section.appendChild(headingEl);
      fragment.appendChild(section);

      tocItems.push({ id, title: headingEl.textContent.trim() });
      return section;
    };

    Array.from(parsed.body.childNodes).forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'H2') {
        currentSection = createSection(node);
        return;
      }

      if (!currentSection) {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;
        currentSection = document.createElement('section');
        currentSection.id = 'overview';
        usedIds.add('overview');
        fragment.appendChild(currentSection);
      }

      currentSection.appendChild(node);
    });

    article.replaceChildren(fragment);
    return tocItems;
  };

  const updateMetadata = (doc) => {
    const metaList = document.querySelector('.legal-metadata');
    if (!metaList) return;

    const items = [];
    if (doc.effective_date) {
      items.push(`Effective Date: ${formatDate(doc.effective_date)}`);
    }
    if (doc.version !== undefined && doc.version !== null) {
      items.push(`Version: ${doc.version}`);
    }

    if (items.length > 0) {
      metaList.replaceChildren(
        ...items.map((text) => {
          const li = document.createElement('li');
          li.textContent = text;
          return li;
        })
      );
    }
  };

  const updateToc = (tocItems) => {
    const tocList = document.querySelector('.legal-contents ul');
    if (!tocList || tocItems.length === 0) return;

    tocList.replaceChildren(
      ...tocItems.map(({ id, title }) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${id}`;
        a.textContent = title;
        li.appendChild(a);
        return li;
      })
    );
  };

  const showLoading = (article) => {
    const card = document.createElement('div');
    card.className = 'legal-status-card';
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');

    const title = document.createElement('strong');
    title.textContent = 'Loading document...';

    const message = document.createElement('p');
    message.textContent = 'Fetching the latest published version.';

    card.append(title, message);
    article.replaceChildren(card);
  };

  const showError = (article, onRetry) => {
    const metaList = document.querySelector('.legal-metadata');
    if (metaList) metaList.replaceChildren();

    const tocList = document.querySelector('.legal-contents ul');
    if (tocList) tocList.replaceChildren();

    const card = document.createElement('div');
    card.className = 'legal-status-card legal-status-card--error';
    card.setAttribute('role', 'alert');

    const title = document.createElement('strong');
    title.textContent = 'Unable to load document';

    const message = document.createElement('p');
    message.textContent = "We couldn't fetch this document right now. Please try again later.";

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'legal-retry-btn';
    retryBtn.textContent = 'Try Again';
    retryBtn.addEventListener('click', onRetry);

    card.append(title, message, retryBtn);
    article.replaceChildren(card);
  };

  const loadLegalDocument = async () => {
    const article = document.querySelector('article[data-legal-slug]');
    if (!article) return;

    showLoading(article);

    const slug = article.getAttribute('data-legal-slug');
    const endpoint =
      `${SUPABASE_URL}/rest/v1/legal_documents` +
      `?slug=eq.${encodeURIComponent(slug)}` +
      `&is_published=eq.true` +
      `&order=version.desc` +
      `&limit=1`;

    try {
      const response = await fetch(endpoint, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Supabase request failed with status ${response.status}`);
      }

      const rows = await response.json();
      const doc = Array.isArray(rows) ? rows[0] : null;
      if (!doc || !doc.body_markdown) {
        throw new Error('No published legal document found.');
      }

      const tocItems = renderMarkdownIntoArticle(article, doc.body_markdown);
      updateMetadata(doc);
      updateToc(tocItems);
      initTocObserver();
      updateProgress();
    } catch (err) {
      console.warn('Could not load legal document from Supabase.', err);
      showError(article, loadLegalDocument);
    }
  };

  window.addEventListener('scroll', updateProgress, { passive: true });
  initTocObserver();
  updateProgress();
  loadLegalDocument();
})();
