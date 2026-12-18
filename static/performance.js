(() => {
  // The build also installs this class inline in <head>, before first paint.
  // React hydration reconciles the <html> class list and can remove the cover
  // before the enhanced hero is ready. Keep it synchronized until reveal.
  window.__portfolioBootActive = true;
  document.documentElement.classList.add('portfolio-booting');
  if (!window.__portfolioBootObserver) {
    const holdBootCover = () => {
      if (
        window.__portfolioBootActive
        && !document.documentElement.classList.contains('portfolio-booting')
      ) {
        document.documentElement.classList.add('portfolio-booting');
      }
    };
    window.__portfolioBootObserver = new MutationObserver(holdBootCover);
    window.__portfolioBootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }
  const ensureBootLoader = () => {
    if (window.__portfolioBootLoader) return window.__portfolioBootLoader;
    const source = document.querySelector('.site-loader');
    if (!source) return null;
    const loader = source.cloneNode(true);
    loader.classList.add('portfolio-boot-loader');
    loader.removeAttribute('role');
    loader.removeAttribute('aria-live');
    loader.setAttribute('aria-hidden', 'true');
    window.__portfolioBootLoader = loader;
    const continueBootLoader = () => {
      if (
        !window.__portfolioBootActive
        || loader.isConnected
        || document.querySelector('.site-loader:not(.portfolio-boot-loader)')
      ) return;
      document.body.append(loader);
    };
    window.__portfolioBootLoaderObserver = new MutationObserver(continueBootLoader);
    window.__portfolioBootLoaderObserver.observe(document.body, { childList: true });
    continueBootLoader();
    return loader;
  };
  ensureBootLoader();
  const projectImagePattern = /^\/projects\/.*\.(?:webp|png)$/i;
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

  async function revealEnhancedSite() {
    const heroTitle = document.querySelector('.hero .hero-stage > h1');
    const fontReadiness = document.fonts?.load
      ? Promise.race([
        Promise.allSettled([
          document.fonts.load('800 100px "roc-grotesk"', 'BRENDA BALTIERI'),
          document.fonts.load('900 100px "roc-grotesk-extrawide"', 'BRENDA BALTIERI'),
          document.fonts.ready,
        ]),
        wait(3500),
      ])
      : Promise.resolve();
    const heroReadiness = (async () => {
      const deadline = performance.now() + 3500;
      while (
        heroTitle?.isConnected
        && !heroTitle.classList.contains('hero-inflate-ready')
        && performance.now() < deadline
      ) {
        await nextFrame();
      }
    })();

    // Prepare fonts and glyph measurements in parallel so neither can hold the
    // first reveal indefinitely on a slow connection.
    await Promise.all([fontReadiness, heroReadiness]);

    // Allow layout and canvas sizing to settle before the cover fades away.
    await nextFrame();
    window.__portfolioBootActive = false;
    window.__portfolioBootObserver?.disconnect();
    window.__portfolioBootLoaderObserver?.disconnect();
    clearTimeout(window.__portfolioBootTimeout);
    document.documentElement.dataset.portfolioEnhanced = 'true';
    document.documentElement.classList.add('portfolio-revealing');
    window.setTimeout(() => {
      window.__portfolioBootLoader?.remove();
      document.documentElement.classList.remove('portfolio-booting', 'portfolio-revealing');
    }, 180);
  }

  function enhanceImage(image) {
    const source = image.getAttribute('src');
    if (!source || !projectImagePattern.test(source) || image.dataset.responsive === 'true') {
      return;
    }

    const base = source.replace(/\.(?:webp|png)$/i, '');
    image.srcset = `${base}-mobile.webp 960w, ${base}-desktop.webp 2000w`;
    image.sizes = image.closest('.popup-slide')
      ? '(max-width: 760px) calc(100vw - 44px), 86vw'
      : '(max-width: 900px) calc(100vw - 44px), 52vw';
    image.decoding = 'async';
    image.dataset.responsive = 'true';
  }

  function enhanceImages(root = document) {
    root.querySelectorAll('img[src^="/projects/"]').forEach(enhanceImage);
  }

  const arrowGlyphPattern = /\s*([↗↘→↓↑←])\s*$/u;
  const arrowDirectionClass = {
    '↘': 'site-arrow--south-east',
    '↗': 'site-arrow--north-east',
    '→': 'site-arrow--east',
    '↓': 'site-arrow--south',
    '↑': 'site-arrow--north',
    '←': 'site-arrow--west',
  };

  function trailingTextNode(element) {
    const visit = (node) => {
      for (let child = node.lastChild; child; child = child.previousSibling) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) return child;
        if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('site-arrow')) {
          const nested = visit(child);
          if (nested) return nested;
        }
      }
      return null;
    };
    return visit(element);
  }

  function enhanceLinkArrow(element) {
    if (!(element instanceof Element)) return;
    if (element.classList.contains('about-cv-arrow')) {
      element.classList.add('site-arrow', 'site-arrow--south-east', 'site-arrow--large');
      return;
    }

    const textNode = trailingTextNode(element);
    const match = textNode?.textContent.match(arrowGlyphPattern);
    if (!match) return;
    textNode.textContent = textNode.textContent.replace(arrowGlyphPattern, '').replace(/\s+$/u, '');

    if (element.matches('.contact-option')) {
      element.querySelectorAll(':scope > .site-arrow').forEach((arrow) => arrow.remove());
      return;
    }

    let arrow = Array.from(element.children).find((child) => child.classList.contains('site-arrow'));
    if (!arrow) {
      arrow = document.createElement('span');
      arrow.className = 'site-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      element.append(arrow);
    }
    Object.values(arrowDirectionClass).forEach((className) => arrow.classList.remove(className));
    arrow.classList.add(arrowDirectionClass[match[1]] || 'site-arrow--south-east');
    arrow.dataset.direction = match[1];
  }

  function enhanceLinkArrows(root = document) {
    const selector = [
      '.about-cv-arrow',
      '.project-cta',
      '.hero-value-cta',
      '.hero-contact-option',
      '.hero-contact-submit',
      '.contact-option',
      '.contact-copy-button',
      '.socials a',
      '.tag-project-actions a',
      '.project-tag-link',
      '.case-nav button',
      'footer a',
    ].join(',');
    if (root.matches?.(selector)) enhanceLinkArrow(root);
    root.querySelectorAll?.(selector).forEach(enhanceLinkArrow);
  }

  function enhanceProject(project) {
    const image = project.querySelector('.project-image');
    const opener = project.querySelector('.project-open');
    if (!image || !opener) return;

    const english = document.documentElement.lang.startsWith('en');
    const projectTitle = project.querySelector('.project-title')?.textContent?.trim() || 'project';
    const openLabel = `${english ? 'View project' : 'Ver projeto'} ${projectTitle}`;

    if (project.dataset.interactiveImage !== 'true') {
      image.setAttribute('role', 'button');
      image.setAttribute('tabindex', '0');
      image.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        opener.click();
      });
      image.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        opener.click();
      });
      project.addEventListener('click', (event) => {
        const separateAction = event.target.closest('button, a');
        if (separateAction && separateAction !== opener) return;
        if (event.target !== opener) opener.click();
      });
      project.dataset.interactiveImage = 'true';
    }

    image.setAttribute('aria-label', openLabel);
    opener.setAttribute('aria-label', openLabel);

    project.querySelectorAll(':scope > .project-like').forEach((button) => button.remove());
  }

  function enhanceProjects(root = document) {
    if (root.matches?.('.project-grid > .project')) enhanceProject(root);
    root.querySelectorAll?.('.project-grid > .project').forEach(enhanceProject);
  }

  const glyphMorphControllers = new WeakMap();

  function destroyGlyphMorph(element) {
    const controller = glyphMorphControllers.get(element);
    if (!controller) return;
    controller.destroy();
    glyphMorphControllers.delete(element);
  }

  function prepareGlyphMorph(element) {
    if (!element) return;
    element.classList.add('morph-text');
    const letters = Array.from(element.querySelectorAll('.morph-letter'))
      .filter((letter) => (letter.dataset.glyph ?? letter.textContent ?? '').trim());
    const signature = letters.map((letter) => letter.dataset.glyph ?? letter.textContent).join('');
    const previous = glyphMorphControllers.get(element);
    if (previous?.signature === signature && previous.letters.length === letters.length) return;
    destroyGlyphMorph(element);
    const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!precisePointer.matches || reducedMotion.matches || !letters.length) return;

    const interactionSurface = element.matches('.hero .hero-stage > h1, .hero .hero-bottom > .hero-value-headline')
      ? element.closest('.hero')
      : element.matches('.footer-signature h2')
        ? element.closest('.footer-signature')
        : element.closest('section') || element.parentElement || element;
    const states = letters.map((letter) => ({ letter, current: 0, target: 0 }));
    let frame = 0;
    let inside = false;
    const animate = () => {
      frame = 0;
      let moving = false;
      states.forEach((state) => {
        const delta = state.target - state.current;
        state.current += delta * (inside ? 0.16 : 0.11);
        if (Math.abs(delta) > 0.002 || state.current > 0.004) moving = true;
        if (state.current > 0.004) {
          state.letter.style.setProperty('--morph-weight', state.current.toFixed(4));
        } else if (!inside) {
          state.current = 0;
          state.letter.style.removeProperty('--morph-weight');
        }
      });
      if (moving) frame = window.requestAnimationFrame(animate);
      else element.classList.remove('is-morphing');
    };
    const requestAnimation = () => {
      element.classList.add('is-morphing');
      if (!frame) frame = window.requestAnimationFrame(animate);
    };
    const handleMove = (event) => {
      inside = true;
      const fontSize = parseFloat(getComputedStyle(element).fontSize) || 80;
      const elementRect = element.getBoundingClientRect();
      const radius = Math.max(fontSize * 2.6, Math.min(elementRect.width * 0.42, 560));
      states.forEach((state) => {
        const rect = state.letter.getBoundingClientRect();
        const distance = Math.hypot(
          event.clientX - (rect.left + rect.width / 2),
          event.clientY - (rect.top + rect.height / 2),
        );
        const proximity = Math.max(0, 1 - distance / radius);
        const easedProximity = proximity * proximity * (3 - 2 * proximity);
        state.target = easedProximity;
      });
      requestAnimation();
    };
    const handleLeave = () => {
      inside = false;
      states.forEach((state) => { state.target = 0; });
      requestAnimation();
    };
    interactionSurface.addEventListener('pointermove', handleMove, { passive: true });
    interactionSurface.addEventListener('pointerleave', handleLeave, { passive: true });
    glyphMorphControllers.set(element, {
      signature,
      letters,
      destroy() {
        cancelAnimationFrame(frame);
        interactionSurface.removeEventListener('pointermove', handleMove);
        interactionSurface.removeEventListener('pointerleave', handleLeave);
        element.classList.remove('is-morphing');
        states.forEach((state) => {
          state.letter.style.removeProperty('--morph-weight');
        });
      },
    });
  }

  function appendMorphGlyphs(container, text) {
    Array.from(text).forEach((glyph) => {
      if (/\s/.test(glyph)) {
        container.append(document.createTextNode(glyph));
        return;
      }
      const letter = document.createElement('span');
      letter.className = 'morph-letter';
      letter.dataset.glyph = glyph;
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = glyph;
      container.append(letter);
    });
  }

  function renderMorphText(heading, text) {
    const mark = heading.querySelector(':scope > .inline-mark');
    destroyGlyphMorph(heading);
    const fragment = document.createDocumentFragment();
    appendMorphGlyphs(fragment, text);
    heading.replaceChildren(fragment);
    if (mark) heading.append(mark);
    heading.setAttribute('aria-label', text);
    heading.dataset.sectionDisplayTitle = text;
  }

  function wrapExistingMorphText(element) {
    if (!element || element.querySelector('.morph-letter')) return;
    const ignored = '.inline-mark, [aria-hidden="true"], script, style';
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent?.trim() || node.parentElement?.closest(ignored)) continue;
      nodes.push(node);
    }
    if (!nodes.length) return;
    const accessibleText = element.textContent.replace(/\s+/g, ' ').trim();
    nodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      appendMorphGlyphs(fragment, node.textContent);
      node.replaceWith(fragment);
    });
    if (accessibleText) element.setAttribute('aria-label', accessibleText);
  }

  function prepareHeroNameMorph(element) {
    if (!element) return;
    element.querySelectorAll('.hero-letter').forEach((letter) => {
      const nestedLetter = letter.querySelector(':scope > .morph-letter');
      if (nestedLetter) letter.textContent = nestedLetter.textContent;
      letter.classList.add('morph-letter');
      letter.dataset.glyph ||= letter.textContent;
    });
  }

  function setSectionDisplayTitle(heading, text) {
    if (!heading) return;
    if (heading.dataset.sectionDisplayTitle !== text || !heading.querySelector(':scope > .morph-letter')) {
      renderMorphText(heading, text);
    }
    heading.classList.add('section-display-title', 'morph-text');
    prepareGlyphMorph(heading);
  }

  function enhanceMorphText(root = document) {
    const selector = '.section-display-title, .footer-signature h2';
    const candidates = [];
    if (root.matches?.(selector)) candidates.push(root);
    root.querySelectorAll?.(selector).forEach((item) => candidates.push(item));
    candidates.forEach((element) => {
      prepareGlyphMorph(element);
    });
  }

  function enhanceAboutGrid(grid) {
    const copy = grid.querySelector('.about-copy');
    if (!copy) return;
    const english = document.documentElement.lang.startsWith('en');
    setSectionDisplayTitle(
      grid.querySelector(':scope > .mega'),
      english ? 'ABOUT ME' : 'SOBRE MIM',
    );
    const lead = english
      ? 'I am Brenda, a graphic designer based in São Paulo. For 6 years I have worked on branding, visual identity, packaging and campaigns, in agencies, companies and independent projects.\n\nI start by looking for the idea that holds the brand together. The typography, the colors and the rules that make a business card, a package and a post feel like one family all come from it.\n\nI also know the production side: dielines, folds, paper and finishes come up early, before they become a problem at the printer.\n\nI work remotely with clients in Brazil and abroad.'
      : 'Sou a Brenda, designer gráfica em São Paulo. Há 6 anos trabalho com branding, identidade visual, embalagens e campanhas, em agências, empresas e projetos independentes.\n\nComeço procurando a ideia que sustenta a marca. Dela saem a tipografia, as cores e as regras que fazem um cartão, uma embalagem e um post parecerem da mesma família.\n\nTambém conheço o lado da produção: faca, dobra, papel e acabamento entram na conversa cedo, antes de virarem problema na gráfica.\n\nAtendo a distância, no Brasil e em outros países.';
    const paragraph = copy.querySelector(':scope > p');
    const small = copy.querySelector(':scope > small');
    if (paragraph && paragraph.textContent !== lead) paragraph.textContent = lead;
    if (small) small.remove();
    grid.querySelectorAll('.portrait-placeholder, .about-gif').forEach((portrait) => portrait.remove());
    let photoStack = grid.querySelector(':scope > .about-photo-stack');
    if (!photoStack) {
      grid.querySelector(':scope > .about-photo-space')?.remove();
      photoStack = document.createElement('div');
      photoStack.className = 'about-photo-stack';
      const space = document.createElement('figure');
      space.className = 'about-photo-space';
      const image = document.createElement('img');
      image.src = '/brand/brenda-about-portrait.webp';
      image.alt = english ? 'Portrait of Brenda Baltieri' : 'Retrato de Brenda Baltieri';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.width = 1600;
      image.height = 1687;
      space.append(image);
      const download = document.createElement('a');
      download.className = 'about-cv-download';
      const label = document.createElement('span');
      label.className = 'about-cv-label';
      const arrow = document.createElement('span');
      arrow.className = 'about-cv-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      download.append(label, arrow);
      photoStack.append(space, download);
      grid.prepend(photoStack);
    }
    const downloadLabel = photoStack.querySelector('.about-cv-label');
    const downloadText = english ? 'DOWNLOAD RÉSUMÉ' : 'BAIXAR CURRÍCULO';
    if (downloadLabel && downloadLabel.textContent !== downloadText) {
      downloadLabel.textContent = downloadText;
    }
    const downloadLink = photoStack.querySelector('.about-cv-download');
    if (downloadLink) {
      downloadLink.href = english
        ? '/cv/brenda-baltieri-resume-en.pdf'
        : '/cv/brenda-baltieri-curriculo-pt.pdf';
      downloadLink.download = english
        ? 'Brenda-Baltieri-Resume-EN.pdf'
        : 'Brenda-Baltieri-Curriculo-PT.pdf';
      downloadLink.lang = english ? 'en' : 'pt-BR';
      downloadLink.setAttribute('aria-label', english
        ? 'Download Brenda Baltieri résumé in PDF'
        : 'Baixar currículo de Brenda Baltieri em PDF');
    }
    const portrait = photoStack.querySelector('.about-photo-space img');
    if (portrait) portrait.alt = english ? 'Portrait of Brenda Baltieri' : 'Retrato de Brenda Baltieri';

    copy.querySelector(':scope > .about-practice')?.remove();
    grid.classList.remove('about-gif-layout');
    grid.classList.add('about-photo-layout');
  }

  function enhanceAbout(root = document) {
    if (root.matches?.('.about-grid')) enhanceAboutGrid(root);
    root.querySelectorAll?.('.about-grid').forEach(enhanceAboutGrid);
  }

  function simplifyProfile() {
    document.querySelectorAll('a[href="#experience"]').forEach((link) => link.remove());
    document.querySelectorAll('section.experience, section.skills').forEach((section) => section.remove());

    // The underlay is a visual-only clone used by the About brush reveal.
    // Hide it from assistive technology so the profile content is announced once.
    document.querySelectorAll('.about-underlay').forEach((underlay) => {
      if (underlay.getAttribute('aria-hidden') !== 'true') {
        underlay.setAttribute('aria-hidden', 'true');
      }
      underlay.inert = true;
      underlay.setAttribute('inert', '');
    });

    document.querySelectorAll('section.about .section-label').forEach((label) => {
      const english = document.documentElement.lang.startsWith('en');
      const prefix = english ? '03 / ABOUT ' : '03 / SOBRE ';
      const textNode = Array.from(label.childNodes).find((node) => node.nodeType === Node.TEXT_NODE);
      if (textNode && textNode.nodeValue !== prefix) textNode.nodeValue = prefix;
    });

    document.querySelectorAll('.marquee.marquee-slow').forEach((marquee) => {
      if (marquee.nextElementSibling?.matches('.contact')) marquee.remove();
    });

    document.querySelectorAll('section.contact').forEach((contact) => {
      const label = contact.querySelector(':scope > .section-label');
      if (!label) return;
      const english = document.documentElement.lang.startsWith('en');
      const prefix = english ? '04 / CONTACT ' : '04 / CONTATO ';
      const textNode = Array.from(label.childNodes).find((node) => node.nodeType === Node.TEXT_NODE);
      if (textNode && textNode.nodeValue !== prefix) textNode.nodeValue = prefix;
    });
  }

  const projectOrder = [
    'MORNING / EVENING / NIGHT',
    'VISTAS DO ITAQUERI',
    'CASAMAR',
    'RYZON',
    'LABIRINTO NOIR',
    'GURU SPIRIT / PACKAGING',
    'GURU SPIRIT / FOLDER',
    'GRUPO PIRASA',
    'DEPÓSITO 23',
    'EPJ CORRIDA',
    'MALHAFIL',
    'AGÊNCIA TRÊES / CARNAVAL',
    'FLUIS',
    'VIÉS / LIBERDADE SEM RÓTULOS',
  ];

  function enhanceNavigation() {
    document.querySelectorAll('.header nav, .mobile-menu nav, .mobile-menu').forEach((nav) => {
      if (!nav.querySelector('a[href="#work"]') || !nav.querySelector('a[href="#about"]')) return;
      let servicesLink = nav.querySelector('a[href="#services"]');
      if (!servicesLink) {
        servicesLink = document.createElement('a');
        servicesLink.href = '#services';
        nav.querySelector('a[href="#about"]').before(servicesLink);
      }
      const label = document.documentElement.lang.startsWith('en') ? 'SERVICES' : 'SERVIÇOS';
      if (servicesLink.textContent !== label) servicesLink.textContent = label;
      if (nav.closest('.mobile-menu')) {
        nav.querySelectorAll('a[href^="#"]').forEach((link) => {
          if (link.dataset.mobileNavigationBound === 'true') return;
          link.dataset.mobileNavigationBound = 'true';
          link.addEventListener('click', (event) => {
            event.preventDefault();
            const targetId = link.getAttribute('href')?.slice(1);
            requestAnimationFrame(() => {
              const menuButton = document.querySelector('.header .menu-button[aria-expanded="true"]');
              menuButton?.click();
              requestAnimationFrame(() => {
                const target = targetId ? document.getElementById(targetId) : null;
                if (!target) return;
                window.history.pushState(null, '', `#${targetId}`);
                target.scrollIntoView({
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  block: 'start',
                });
              });
            });
          });
        });
      }
    });

    const menuButton = document.querySelector('.header .menu-button');
    if (menuButton) {
      const english = document.documentElement.lang.startsWith('en');
      const expanded = menuButton.getAttribute('aria-expanded') === 'true';
      menuButton.setAttribute('aria-label', english
        ? (expanded ? 'Close menu' : 'Open menu')
        : (expanded ? 'Fechar menu' : 'Abrir menu'));
    }
  }

  function syncPageIsolation() {
    const customDialogOpen = Boolean(document.querySelector('.modal-backdrop'));
    const mobileMenuOpen = Boolean(document.querySelector('.mobile-menu'));
    const targets = [
      document.querySelector('header.header'),
      document.querySelector('main'),
      document.querySelector('footer'),
    ].filter(Boolean);

    targets.forEach((target) => {
      const shouldIsolate = customDialogOpen || (mobileMenuOpen && target.matches('main, footer'));
      if (shouldIsolate) {
        if (target.dataset.isolationAriaHidden === undefined) {
          target.dataset.isolationAriaHidden = target.getAttribute('aria-hidden') ?? '';
        }
        target.inert = true;
        target.setAttribute('aria-hidden', 'true');
      } else if (target.dataset.isolationAriaHidden !== undefined) {
        const previous = target.dataset.isolationAriaHidden;
        target.inert = false;
        if (previous) target.setAttribute('aria-hidden', previous);
        else target.removeAttribute('aria-hidden');
        delete target.dataset.isolationAriaHidden;
      }
    });
  }

  // Kept in memory only, so closing the brief by accident does not lose it.
  let briefDraft = null;

  function openProjectContactModal() {
    const english = document.documentElement.lang.startsWith('en');
    const showDialog = (target) => {
      const brandCursor = document.querySelector('body > .brand-cursor');
      if (
        brandCursor &&
        window.matchMedia('(hover:hover) and (pointer:fine)').matches &&
        !window.matchMedia('(prefers-reduced-motion:reduce)').matches
      ) {
        target.append(brandCursor);
      }
      if (!target.open) target.showModal();
    };
    let dialog = document.querySelector('.hero-contact-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'hero-contact-dialog';
      document.body.append(dialog);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => {
        const brandCursor = dialog.querySelector(':scope > .brand-cursor');
        if (brandCursor) document.body.prepend(brandCursor);
      });
    }
    // A brief still being sent keeps its form, so reopening cannot send it twice.
    if (dialog.dataset.sending === 'true') {
      showDialog(dialog);
      return;
    }
    const copy = english
      ? {
        eyebrow: 'NEW PROJECT',
        close: 'CLOSE',
        whatsapp: 'WHATSAPP',
        whatsappDetail: 'Start a direct conversation before filling out the brief',
        formTitle: 'TELL ME ABOUT YOUR PROJECT',
        name: 'NAME',
        emailLabel: 'E-MAIL',
        phone: 'WHATSAPP / PHONE',
        service: 'WHAT DO YOU NEED?',
        select: 'SELECT A SERVICE',
        details: 'TELL ME A LITTLE ABOUT THE PROJECT',
        detailsPlaceholder: 'Context, goals, deliverables and expected timing.',
        submit: 'SEND BRIEF',
        sending: 'SENDING...',
        sent: 'BRIEF SENT ✓',
        sentDetail: 'Thank you! Your project details were sent successfully.',
        sendError: 'Unable to send right now. Please try again or use WhatsApp.',
        required: 'Required fields',
        blank: 'Please fill out this field.',
        serviceOptions: ['Branding', 'Visual Identity', 'Social Media Design', 'UX / UI Design', 'Packaging / Editorial', 'Other'],
      }
      : {
        eyebrow: 'NOVO PROJETO',
        close: 'FECHAR',
        whatsapp: 'WHATSAPP',
        whatsappDetail: 'Comece uma conversa direta antes de preencher o briefing',
        formTitle: 'CONTE SOBRE O SEU PROJETO',
        name: 'NOME',
        emailLabel: 'E-MAIL',
        phone: 'WHATSAPP / TELEFONE',
        service: 'O QUE VOCÊ PRECISA?',
        select: 'SELECIONE UM SERVIÇO',
        details: 'CONTE UM POUCO SOBRE O PROJETO',
        detailsPlaceholder: 'Contexto, objetivo, entregas e prazo esperado.',
        submit: 'ENVIAR BRIEFING',
        sending: 'ENVIANDO...',
        sent: 'BRIEFING ENVIADO ✓',
        sentDetail: 'Obrigada! As informações do seu projeto foram enviadas com sucesso.',
        sendError: 'Não foi possível enviar agora. Tente novamente ou use o WhatsApp.',
        required: 'Campos obrigatórios',
        blank: 'Preencha este campo.',
        serviceOptions: ['Branding', 'Identidade Visual', 'Design para Redes Sociais', 'UX / UI Design', 'Embalagens / Editorial', 'Outro'],
      };
    const carriedCursor = dialog.querySelector(':scope > .brand-cursor');
    if (carriedCursor) document.body.prepend(carriedCursor);
    dialog.replaceChildren();
    const shell = document.createElement('div');
    shell.className = 'hero-contact-shell';
    const top = document.createElement('div');
    top.className = 'hero-contact-top';
    const eyebrow = document.createElement('span');
    eyebrow.textContent = copy.eyebrow;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = `${copy.close} ×`;
    close.addEventListener('click', () => dialog.close());
    top.append(eyebrow, close);
    const title = document.createElement('h2');
    title.textContent = copy.formTitle;
    title.classList.add('is-form-title');
    const makeOption = (element, labelText, detailText) => {
      element.className = 'hero-contact-option';
      const label = document.createElement('strong');
      label.textContent = labelText;
      const detail = document.createElement('small');
      detail.textContent = detailText;
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      element.append(label, detail, arrow);
      return element;
    };
    const whatsapp = makeOption(document.createElement('a'), copy.whatsapp, copy.whatsappDetail);
    whatsapp.href = english
      ? 'https://wa.me/5511984298730?text=Hi%20Brenda%2C%20I%20saw%20your%20portfolio%20and%20would%20like%20to%20discuss%20a%20project.'
      : 'https://wa.me/5511984298730?text=Ol%C3%A1%20Brenda%2C%20vi%20seu%20portf%C3%B3lio%20e%20gostaria%20de%20conversar%20sobre%20um%20projeto.';
    whatsapp.target = '_blank';
    whatsapp.rel = 'noreferrer';
    whatsapp.classList.add('hero-contact-whatsapp');

    const form = document.createElement('form');
    form.className = 'hero-contact-form';
    form.noValidate = false;

    const honeypot = document.createElement('input');
    honeypot.type = 'text';
    honeypot.name = 'website';
    honeypot.tabIndex = -1;
    honeypot.autocomplete = 'off';
    honeypot.setAttribute('aria-hidden', 'true');
    honeypot.className = 'hero-contact-honeypot';

    const makeField = (labelText, control) => {
      const label = document.createElement('label');
      const caption = document.createElement('span');
      caption.textContent = labelText;
      label.append(caption, control);
      return label;
    };

    const name = document.createElement('input');
    name.name = 'name';
    name.autocomplete = 'name';
    name.required = true;
    const emailInput = document.createElement('input');
    emailInput.type = 'email';
    emailInput.name = 'email';
    emailInput.autocomplete = 'email';
    emailInput.required = true;
    const phone = document.createElement('input');
    phone.type = 'tel';
    phone.name = 'phone';
    phone.autocomplete = 'tel';
    const service = document.createElement('select');
    service.name = 'service';
    service.required = true;
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = copy.select;
    placeholder.disabled = true;
    placeholder.selected = true;
    service.append(placeholder);
    copy.serviceOptions.forEach((optionText) => {
      const option = document.createElement('option');
      option.value = optionText;
      option.textContent = optionText;
      service.append(option);
    });
    const details = document.createElement('textarea');
    details.name = 'details';
    details.rows = 5;
    details.required = true;
    details.placeholder = copy.detailsPlaceholder;

    const fields = document.createElement('div');
    fields.className = 'hero-contact-fields';
    fields.append(
      makeField(`${copy.name} *`, name),
      makeField(`${copy.emailLabel} *`, emailInput),
      makeField(copy.phone, phone),
      makeField(`${copy.service} *`, service),
      makeField(`${copy.details} *`, details),
    );

    const actions = document.createElement('div');
    actions.className = 'hero-contact-form-actions';
    const required = document.createElement('small');
    required.textContent = `* ${copy.required}`;
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'hero-contact-submit';
    submit.textContent = `${copy.submit} ↗`;
    const feedback = document.createElement('p');
    feedback.className = 'hero-contact-feedback';
    feedback.setAttribute('aria-live', 'polite');
    feedback.hidden = true;
    actions.append(required, feedback, submit);
    form.append(honeypot, fields, actions);

    if (briefDraft) {
      name.value = briefDraft.name;
      emailInput.value = briefDraft.email;
      phone.value = briefDraft.phone;
      service.selectedIndex = briefDraft.service;
      details.value = briefDraft.details;
    }
    form.addEventListener('input', () => {
      name.setCustomValidity('');
      details.setCustomValidity('');
      briefDraft = {
        name: name.value,
        email: emailInput.value,
        phone: phone.value,
        service: service.selectedIndex,
        details: details.value,
      };
    });
    const showFeedback = (message, stateClass) => {
      feedback.textContent = message;
      feedback.classList.add(stateClass);
      feedback.hidden = false;
      // The message sits below the button and would stay out of view on phones.
      requestAnimationFrame(() => actions.scrollIntoView({ block: 'end', behavior: 'instant' }));
    };
    const resetForm = () => {
      form.reset();
      service.selectedIndex = 0;
      briefDraft = null;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      [name, details].forEach((field) => {
        field.setCustomValidity(field.value.trim() ? '' : copy.blank);
      });
      if (!form.reportValidity()) return;
      dialog.dataset.sending = 'true';
      submit.disabled = true;
      submit.textContent = copy.sending;
      feedback.hidden = true;
      feedback.className = 'hero-contact-feedback';

      try {
        if (honeypot.value) {
          resetForm();
          showFeedback(copy.sentDetail, 'is-success');
          submit.textContent = copy.sent;
          return;
        }

        const response = await fetch('https://formsubmit.co/ajax/brenda.baltieri01@gmail.com', {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            Nome: name.value.trim(),
            Email: emailInput.value.trim(),
            'WhatsApp / telefone': phone.value.trim() || 'Não informado',
            Serviço: service.value,
            'Sobre o projeto': details.value.trim(),
            Idioma: english ? 'Inglês' : 'Português',
            'Página de origem': window.location.href,
            _replyto: emailInput.value.trim(),
            _subject: `Novo briefing do portfólio — ${name.value.trim()}`,
            _template: 'table',
            _captcha: 'false',
            _honey: '',
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.success !== 'true') throw new Error('Brief delivery failed.');

        resetForm();
        showFeedback(copy.sentDetail, 'is-success');
        submit.textContent = copy.sent;
      } catch {
        showFeedback(copy.sendError, 'is-error');
        submit.disabled = false;
        submit.textContent = `${copy.submit} ↗`;
      } finally {
        delete dialog.dataset.sending;
      }
    });
    shell.append(top, title, whatsapp, form);
    dialog.append(shell);
    showDialog(dialog);
    requestAnimationFrame(() => name.focus({ preventScroll: true }));
  }

  function enhanceHeroCopy() {
    const bottom = document.querySelector('.hero .hero-bottom');
    if (!bottom) return;
    const english = document.documentElement.lang.startsWith('en');
    const copy = english
      ? {
        headline: 'BRANDS YOU RECOGNIZE BEFORE YOU SEE THE LOGO.',
        headlineLines: ['BRANDS YOU RECOGNIZE', 'BEFORE YOU SEE THE LOGO.'],
        subhead: 'I create visual identities and packaging for people launching a brand or repositioning the one they have. You work directly with me, from the first conversation to the final files.',
        primary: 'DISCUSS MY PROJECT',
        secondary: 'VIEW PROJECTS ↓',
      }
      : {
        headline: 'MARCAS RECONHECÍVEIS ANTES MESMO DO LOGOTIPO.',
        headlineLines: ['MARCAS RECONHECÍVEIS', 'ANTES MESMO DO LOGOTIPO.'],
        subhead: 'Crio identidades visuais e embalagens para quem está lançando uma marca ou precisa reposicionar a que já tem. Você trata direto comigo, da primeira conversa aos arquivos finais.',
        primary: 'FALAR SOBRE MEU PROJETO',
        secondary: 'VER PROJETOS ↓',
      };
    const signature = `${document.documentElement.lang}|${copy.headline}`;
    if (bottom.dataset.copySignature === signature && bottom.querySelector('.hero-value-headline')) return;

    const headline = document.createElement('h2');
    headline.className = 'hero-value-headline';
    headline.setAttribute('aria-label', copy.headline);
    headline.append(document.createTextNode(copy.headlineLines[0]));
    const lineBreak = document.createElement('br');
    lineBreak.className = 'hero-value-line-break';
    headline.append(lineBreak, document.createTextNode(` ${copy.headlineLines[1]}`));
    const subhead = document.createElement('p');
    subhead.className = 'hero-value-subhead';
    subhead.textContent = copy.subhead;
    const actions = document.createElement('div');
    actions.className = 'hero-value-actions';
    const primary = document.createElement('a');
    primary.className = 'hero-value-cta hero-value-cta-primary';
    primary.href = '#contact';
    primary.textContent = copy.primary;
    primary.setAttribute('aria-haspopup', 'dialog');
    primary.addEventListener('click', (event) => {
      event.preventDefault();
      openProjectContactModal();
    });
    const secondary = document.createElement('a');
    secondary.className = 'hero-value-cta hero-value-cta-secondary';
    secondary.href = '#work';
    secondary.textContent = copy.secondary;
    actions.append(primary, secondary);
    const side = document.createElement('div');
    side.className = 'hero-value-side';
    side.append(subhead, actions);
    const rule = document.createElement('div');
    rule.className = 'hero-value-rule';
    rule.setAttribute('aria-hidden', 'true');
    bottom.replaceChildren(headline, side, rule);
    bottom.dataset.copySignature = signature;
  }

  function enhanceProjectGrid() {
    const grid = document.querySelector('.project-grid');
    if (!grid) return;
    const projects = Array.from(grid.querySelectorAll(':scope > .project'));
    const byTitle = new Map(projects.map((project) => [
      project.querySelector('.project-title')?.textContent.trim().toUpperCase(),
      project,
    ]));
    const orderedProjects = [
      ...projectOrder.map((title) => byTitle.get(title)).filter(Boolean),
      ...projects.filter((project) => !projectOrder.includes(
        project.querySelector('.project-title')?.textContent.trim().toUpperCase(),
      )),
    ];
    if (orderedProjects.some((project, index) => projects[index] !== project)) {
      grid.append(...orderedProjects);
    }
    Array.from(grid.querySelectorAll(':scope > .project')).forEach((project, index) => {
      const number = String(index + 1).padStart(2, '0');
      project.id = `projeto-${number}`;
      project.dataset.archiveIndex = String(index);
      const projectNumber = project.querySelector('.project-number');
      const posterIndex = project.querySelector('.poster-index');
      if (projectNumber && projectNumber.textContent !== number) projectNumber.textContent = number;
      if (posterIndex && posterIndex.textContent !== `BB—${number}`) posterIndex.textContent = `BB—${number}`;
    });

    const english = document.documentElement.lang.startsWith('en');
    const authorial = english ? 'AUTHOR-LED PROJECT' : 'PROJETO AUTORAL';
    const categoryTranslations = new Map([
      ['BRANDING / IDENTIDADE VISUAL', 'BRANDING / VISUAL IDENTITY'],
      ['MÍDIAS SOCIAIS / DIREÇÃO DE ARTE', 'SOCIAL MEDIA / ART DIRECTION'],
      ['MÍDIAS SOCIAIS / CAMPANHA', 'SOCIAL MEDIA / CAMPAIGN'],
      ['MÍDIAS SOCIAIS / ILUSTRAÇÃO', 'SOCIAL MEDIA / ILLUSTRATION'],
      ['MÍDIAS SOCIAIS / CORPORATIVO', 'SOCIAL MEDIA / CORPORATE'],
      ['MÍDIAS SOCIAIS / SAÚDE', 'SOCIAL MEDIA / HEALTH'],
      ['REBRANDING / EMBALAGENS', 'REBRANDING / PACKAGING'],
      ['REBRANDING / DESIGN IMPRESSO', 'REBRANDING / PRINT DESIGN'],
      ['EMBALAGENS / 3D', 'PACKAGING / 3D'],
      ['EDITORIAL / DESIGN IMPRESSO', 'EDITORIAL / PRINT DESIGN'],
    ]);
    const categoryTranslationsReverse = new Map(
      Array.from(categoryTranslations, ([portuguese, translated]) => [translated, portuguese]),
    );
    grid.querySelectorAll(':scope > .project .project-meta').forEach((meta) => {
      const parts = meta.innerHTML.split(/<br\s*\/?\s*>/i);
      const rawCategory = parts[0].replace(/\s+—\s+(?:PROJETO AUTORAL|AUTHOR-LED PROJECT)$/i, '').trim();
      const category = english
        ? (categoryTranslations.get(rawCategory) || rawCategory)
        : (categoryTranslationsReverse.get(rawCategory) || rawCategory);
      const suffix = /\s+—\s+(?:PROJETO AUTORAL|AUTHOR-LED PROJECT)$/i.test(parts[0])
        ? ` — ${authorial}` : '';
      const desired = `${category}${suffix}<br>${(parts[1] || '').trim()}`;
      if (meta.innerHTML !== desired) meta.innerHTML = desired;
    });
    ['CASAMAR', 'LABIRINTO NOIR', 'VIÉS / LIBERDADE SEM RÓTULOS'].forEach((title) => {
      const project = byTitle.get(title);
      const meta = project?.querySelector('.project-meta');
      if (!meta) return;
      const parts = meta.innerHTML.split(/<br\s*\/?\s*>/i);
      const category = parts[0].replace(/\s+—\s+(?:PROJETO AUTORAL|AUTHOR-LED PROJECT)$/i, '').trim();
      const year = (parts[1] || '').trim();
      const desired = `${category} — ${authorial}<br>${year}`;
      if (meta.innerHTML !== desired) meta.innerHTML = desired;
    });

    const work = document.querySelector('.work');
    const count = work?.querySelector('.section-label span');
    if (count) {
      const desired = english ? 'ARCHIVE [ 14 ]' : 'ARQUIVO [ 14 ]';
      if (count.textContent !== desired) count.textContent = desired;
    }
    const mega = work?.querySelector(':scope > .mega');
    if (mega) {
      setSectionDisplayTitle(mega, english ? 'SELECTED WORK' : 'PROJETOS SELECIONADOS');
      let intro = work.querySelector(':scope > .work-intro');
      if (!intro) {
        intro = document.createElement('p');
        intro.className = 'work-intro';
        mega.after(intro);
      }
      const text = english
        ? 'Identities, packaging and campaigns made between 2024 and 2026. Each project covers what needed solving and the decisions I made.'
        : 'Identidades, embalagens e campanhas feitas entre 2024 e 2026. Em cada projeto, conto o que precisava ser resolvido e as decisões que tomei.';
      if (intro.textContent !== text) intro.textContent = text;
    }
  }

  // The four main services, in the order of the cards.
  const MAIN_SERVICE_DETAILS = [
    {
      pt: ['Branding', 'Antes do logotipo vem a conversa: para quem é a marca, o que ela promete e do que precisa se afastar. Dali sai o conceito. Depois vêm a direção visual e o guia de marca.', 'A Labirinto Noir precisava parecer exclusiva sem perder a energia da noite. O fundo escuro, as cores vibrantes e a tipografia expressiva saíram dessa tensão.'],
      en: ['Branding', 'Before the logo comes the conversation: who the brand is for, what it promises and what it needs to move away from. The concept comes from there. Then come the visual direction and the brand guidelines.', 'Labirinto Noir had to feel exclusive without losing the energy of the night. The dark background, vibrant colors and expressive type came from that tension.'],
      projects: ['LABIRINTO NOIR', 'CASAMAR', 'VIÉS / LIBERDADE SEM RÓTULOS'],
    },
    {
      pt: ['Identidade Visual', 'O logotipo é só uma parte. Defino também a tipografia, as cores e as regras de uso, para a marca continuar a mesma no cartão, na sacola e na tela, com qualquer fornecedor.', 'Na Vistas do Itaqueri, o símbolo é o perfil da serra desenhado em um traço contínuo. A paleta vem dos tons da paisagem.'],
      en: ['Visual identity', 'The logo is only one part. I also define typography, colors and usage rules, so the brand stays the same on the card, the bag and the screen, with any supplier.', 'For Vistas do Itaqueri, the symbol is the outline of the mountain range drawn in one continuous line. The palette comes from the tones of the landscape.'],
      projects: ['VISTAS DO ITAQUERI', 'RYZON', 'CASAMAR'],
    },
    {
      pt: ['Embalagens', 'Uma embalagem precisa funcionar na prateleira, na mão e na gráfica. Começo pelo layout, confiro em 3D como ela dobra e fecha, e entrego a faca pronta para produção.', 'Na Sadhu, cada linha tem seu papel e suas cores. Quatro mascotes com o mesmo traço mantêm tudo na mesma família.'],
      en: ['Packaging', 'Packaging has to work on the shelf, in the hand and at the printer. I start with the layout, check in 3D how it folds and closes, and deliver dielines ready for production.', 'At Sadhu, each line has its own paper and colors. Four mascots drawn in the same style keep everything in the same family.'],
      projects: ['MORNING / EVENING / NIGHT', 'GURU SPIRIT / PACKAGING'],
    },
    {
      pt: ['Design para Redes Sociais', 'Um post bonito sozinho não sustenta um perfil. Defino cores, composição e modelos que se repetem de propósito, para sua equipe publicar sem inventar uma cara nova a cada assunto.', 'Na EPJ Corrida, as cores sólidas da marca e uma estrutura adaptável guiam os conteúdos de esporte e saúde e as datas comemorativas.'],
      en: ['Social media design', 'One good-looking post does not hold a profile together. I define colors, composition and templates that repeat on purpose, so your team can publish without inventing a new look for every topic.', 'For EPJ Corrida, the brand’s solid colors and an adaptable structure guide sports and health content and special dates.'],
      projects: ['EPJ CORRIDA', 'MALHAFIL', 'GRUPO PIRASA'],
    },
  ];

  // The ten smaller services. Each opens a short description, one real example
  // and the projects that show it. Titles must match the project titles.
  const SERVICE_DETAILS = [
    {
      pt: ['Direção de Arte', 'É decidir, antes do layout, que imagem, que cor e que letra contam essa história. Sem isso, cada peça sai com uma cara. Com isso, outra pessoa consegue continuar o trabalho e ele segue parecendo da sua marca.', 'Na Malhafil, Dia dos Namorados, Dia dos Pais e Black Friday tiveram climas diferentes. A marca era reconhecível em todos.'],
      en: ['Art direction', 'It means deciding, before layout, which image, color and type tell this story. Without it, every piece looks like a different brand. With it, someone else can carry on the work and it still looks like yours.', 'For Malhafil, Valentine’s Day, Father’s Day and Black Friday each had a different mood. The brand was recognizable in all of them.'],
      projects: ['MALHAFIL', 'GURU SPIRIT / FOLDER', 'AGÊNCIA TRÊES / CARNAVAL'],
    },
    {
      pt: ['Tipografia', 'A letra dá o tom antes de alguém ler a frase. Escolho famílias, pesos e tamanhos com a cara da marca, e confiro se continuam legíveis no tamanho em que vão ser usados.', 'A Labirinto Noir é uma casa noturna. Ali a letra cria o clima primeiro e organiza a informação logo depois.'],
      en: ['Typography', 'Type sets the tone before anyone reads the sentence. I choose typefaces, weights and sizes that look like the brand, and check that they stay readable at the size they will be used.', 'Labirinto Noir is a nightclub. There, the type sets the mood first and organizes the information right after.'],
      projects: ['LABIRINTO NOIR', 'RYZON', 'VISTAS DO ITAQUERI'],
    },
    {
      pt: ['Impressos', 'Na tela, tudo parece certo. No papel entram a dobra, o acabamento e a distância de quem lê, e eu conto com eles desde o layout. Faço cartão de visitas, folder, sacola e outras peças.', 'A assinatura da Ryzon tinha ruídos. Redesenhei o logotipo e levei para o cartão, a sacola e outros impressos.'],
      en: ['Print design', 'On screen, everything looks right. On paper you get folds, finishing and reading distance, and I plan for them from the layout on. I design business cards, brochures, bags and other pieces.', 'Ryzon’s logo had visual noise. I redesigned it and took it to the business card, the bag and other printed pieces.'],
      projects: ['RYZON', 'GURU SPIRIT / FOLDER', 'LABIRINTO NOIR'],
    },
    {
      pt: ['Embalagens', 'Uma caixa só ou a linha inteira. Organizo as versões para a pessoa achar a sua sem comparar uma por uma, e entrego a faca pronta para produção.', 'Na Sadhu, as opções pareciam iguais no ponto de venda. Agora a escolha é pelo momento: Morning, Evening ou Night.'],
      en: ['Packaging', 'A single box or the whole line. I organize the versions so people can find theirs without comparing them one by one, and deliver dielines ready for production.', 'At Sadhu, the options looked the same at the point of sale. Now people choose by moment: Morning, Evening or Night.'],
      projects: ['MORNING / EVENING / NIGHT', 'GURU SPIRIT / PACKAGING'],
    },
    {
      pt: ['Mockups 3D', 'Você vê o produto pronto antes de pagar a impressão. Se a proporção estiver errada, ainda dá para corrigir no arquivo. E as imagens ficam para você apresentar e divulgar.', 'Na linha da Sadhu, as embalagens abrem em vídeo e mostram até a parte de dentro.'],
      en: ['3D mockups', 'You see the finished product before paying for print. If the proportions are off, there is still time to fix the file. And you keep the images to present and promote it.', 'For the Sadhu line, the packs open on video and even show the inside.'],
      projects: ['MORNING / EVENING / NIGHT', 'GURU SPIRIT / PACKAGING'],
    },
    {
      pt: ['Mídias Sociais', 'Se o perfil recomeça do zero todo mês, falta uma estrutura. Crio a direção de arte e modelos que se adaptam ao assunto, do post institucional à data comemorativa.', 'O Grupo Pirasa fala de serviços, mobilidade e responsabilidade ambiental. O tema muda e a marca continua a mesma.'],
      en: ['Social media', 'If the profile starts from scratch every month, it is missing a structure. I create the art direction and templates that adapt to the topic, from corporate posts to special dates.', 'Grupo Pirasa talks about services, mobility and environmental responsibility. The topic changes and the brand stays the same.'],
      projects: ['GRUPO PIRASA', 'EPJ CORRIDA', 'DEPÓSITO 23'],
    },
    {
      pt: ['IA Generativa', 'Uso IA como apoio, para criar imagens difíceis de fotografar ou de encontrar prontas. A ideia, a escolha e o acabamento passam por mim.', 'A Fluis é uma clínica de saúde auditiva. Com apoio de IA, criei ilustrações para explicar assuntos técnicos aos pacientes.'],
      en: ['Generative AI', 'I use AI as support, to create images that are hard to photograph or to find ready-made. The idea, the selection and the finishing go through me.', 'Fluis is a hearing-health clinic. With AI support, I created illustrations to explain technical topics to patients.'],
      projects: ['FLUIS', 'MALHAFIL', 'AGÊNCIA TRÊES / CARNAVAL'],
    },
    {
      pt: ['Editorial', 'Quando há muita informação, alguém precisa decidir o que vem primeiro. Cuido da hierarquia e do ritmo das páginas para a pessoa achar o que procura sem ler tudo.', 'O folder da Guru Spirit foi feito para distribuidores em um evento do setor. A carta de produtos precisava ser fácil de percorrer.'],
      en: ['Editorial design', 'When there is a lot of information, someone has to decide what comes first. I take care of hierarchy and page rhythm so people find what they need without reading everything.', 'The Guru Spirit brochure was made for distributors at an industry event. The product range had to be easy to browse.'],
      projects: ['GURU SPIRIT / FOLDER', 'VISTAS DO ITAQUERI'],
    },
    {
      pt: ['Motion Design', 'Animo quando o movimento explica alguma coisa: como a embalagem abre, como o logotipo se comporta, o que ler primeiro. Serve para marca, post e produto.', 'A VIÉS fala de liberdade sem rótulos, e a marca não fica parada. O movimento faz parte da identidade.'],
      en: ['Motion design', 'I animate when movement explains something: how the pack opens, how the logo behaves, what to read first. It works for brands, posts and products.', 'VIÉS is about freedom without labels, and the brand does not stand still. Movement is part of the identity.'],
      projects: ['VIÉS / LIBERDADE SEM RÓTULOS', 'EPJ CORRIDA', 'MORNING / EVENING / NIGHT'],
    },
    {
      pt: ['Tratamento de Imagem', 'Uma foto do fornecedor, outra do celular, outra do estúdio. Juntas, parecem de três marcas. Eu recorto, trato e padronizo até parecerem de uma só.', 'Na Depósito 23, padronizei as imagens de produto e apliquei a tag da marca.'],
      en: ['Image retouching', 'One photo from the supplier, one from a phone, one from the studio. Together, they look like three brands. I cut out, retouch and standardize them until they look like one.', 'For Depósito 23, I standardized the product images and applied the brand tag.'],
      projects: ['DEPÓSITO 23', 'MALHAFIL'],
    },
  ];

  function openServiceDetail(service) {
    const english = document.documentElement.lang.startsWith('en');
    const [name, description, example] = english ? service.en : service.pt;
    const dialog = document.createElement('dialog');
    dialog.className = 'service-dialog';
    dialog.setAttribute('aria-labelledby', 'service-dialog-title');
    const make = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text) element.textContent = text;
      return element;
    };
    const close = make('button', 'service-dialog-close', english ? 'Close' : 'Fechar');
    close.type = 'button';
    close.addEventListener('click', () => dialog.close());
    const title = make('h2', '', name);
    title.id = 'service-dialog-title';
    const copy = make('div', 'service-dialog-copy');
    copy.append(make('p', 'service-dialog-lead', description), make('p', '', example));

    const list = make('ul', 'service-dialog-projects');
    service.projects.forEach((projectTitle) => {
      const project = [...document.querySelectorAll('.project')].find((item) => (
        item.querySelector('.project-title')?.textContent.trim().startsWith(projectTitle)
      ));
      const opener = project?.querySelector('.project-open');
      if (!opener) return;
      const item = make('li');
      const button = make('button');
      button.type = 'button';
      button.setAttribute('aria-label', opener.getAttribute('aria-label') || projectTitle);
      const cover = project.querySelector('img');
      if (cover) {
        const image = make('img');
        image.src = cover.currentSrc || cover.src;
        image.alt = '';
        button.append(image);
      }
      button.append(make('span', '', projectTitle));
      button.addEventListener('click', () => {
        dialog.close();
        opener.click();
      });
      item.append(button);
      list.append(item);
    });

    const contact = make('button', 'service-dialog-contact', english ? 'Talk about my project' : 'Falar sobre meu projeto');
    contact.type = 'button';
    contact.addEventListener('click', () => {
      dialog.close();
      openProjectContactModal();
    });
    dialog.append(close, title, copy);
    if (list.children.length) {
      dialog.append(make('h3', '', english ? 'See it in these projects' : 'Veja nestes projetos'), list);
    }
    dialog.append(contact);
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) dialog.close();
    });
    dialog.addEventListener('close', () => {
      const brandCursor = dialog.querySelector(':scope > .brand-cursor');
      if (brandCursor) document.body.prepend(brandCursor);
      dialog.remove();
    });
    document.body.append(dialog);
    const brandCursor = document.querySelector('body > .brand-cursor');
    if (
      brandCursor
      && window.matchMedia('(hover:hover) and (pointer:fine)').matches
      && !window.matchMedia('(prefers-reduced-motion:reduce)').matches
    ) dialog.append(brandCursor);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function enhanceServices() {
    const work = document.querySelector('.work');
    if (!work) return;
    const english = document.documentElement.lang.startsWith('en');
    let section = document.querySelector('#services');
    if (!section) {
      section = document.createElement('section');
      section.id = 'services';
      section.className = 'services section';
      work.after(section);
    } else if (section.previousElementSibling !== work) {
      work.after(section);
    }
    const copy = english
      ? {
        label: '02 / SERVICES',
        title: 'WHAT I DO',
        intro: 'Bring me in for the whole project or for a single stage.',
        services: [
          ['01', 'BRANDING', 'For brands starting out or changing their position in the market. Concept, visual direction and brand guidelines.'],
          ['02', 'VISUAL IDENTITY', 'For brands that know who they are and need to give it form. Logo, typography, color and rules your team and suppliers can apply.'],
          ['03', 'PACKAGING', 'For launching a product or refreshing a line. From layout to production-ready dielines, with 3D visualization before printing.'],
          ['04', 'SOCIAL MEDIA DESIGN', 'For brands that post often but feel every post belongs to someone else. Art direction and templates that keep it consistent.'],
        ],
      }
      : {
        label: '02 / SERVIÇOS',
        title: 'O QUE EU FAÇO',
        intro: 'Você pode me chamar para o projeto completo ou só para uma etapa.',
        services: [
          ['01', 'BRANDING', 'Para quem está começando ou quer mudar de posição no mercado. Conceito, direção visual e guia de marca.'],
          ['02', 'IDENTIDADE VISUAL', 'Para quem já sabe o que a marca é e precisa dar forma a ela. Logotipo, tipografia, cores e regras que sua equipe e seus fornecedores conseguem aplicar.'],
          ['03', 'EMBALAGENS', 'Para quem vai lançar um produto ou renovar uma linha. Do layout à faca pronta para produção, com visualização em 3D antes de imprimir.'],
          ['04', 'DESIGN PARA REDES SOCIAIS', 'Para quem publica sempre, mas sente que cada post parece de uma marca diferente. Direção de arte e modelos que mantêm a unidade.'],
        ],
      };
    const signature = `${document.documentElement.lang}|${copy.title}`;
    if (section.dataset.copySignature === signature && section.querySelector('.services-title')) return;

    const label = document.createElement('div');
    label.className = 'section-label';
    label.textContent = copy.label;
    const title = document.createElement('h2');
    title.className = 'services-title section-display-title';
    setSectionDisplayTitle(title, copy.title);
    const decorativeMark = work.querySelector(':scope > .mega .inline-mark')?.cloneNode(true);
    if (decorativeMark) title.append(decorativeMark);
    const intro = document.createElement('p');
    intro.className = 'services-intro';
    intro.textContent = copy.intro;
    const grid = document.createElement('div');
    grid.className = 'services-grid';
    copy.services.forEach(([number, name, description], index) => {
      const article = document.createElement('article');
      const meta = document.createElement('span');
      meta.className = 'service-number';
      meta.textContent = `${english ? 'SERVICE' : 'SERVIÇO'} ${String(number)}`;
      const heading = document.createElement('h3');
      heading.textContent = name;
      const detail = document.createElement('p');
      detail.className = 'service-description';
      detail.textContent = description;
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'service-open';
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-label', `${english ? 'Learn more about' : 'Saiba mais sobre'} ${name}`);
      trigger.addEventListener('click', () => openServiceDetail(MAIN_SERVICE_DETAILS[index]));
      article.append(meta, heading, detail, trigger);
      grid.append(article);
    });
    const extras = document.createElement('div');
    extras.className = 'services-extras';
    const extrasList = document.createElement('ul');
    SERVICE_DETAILS.forEach((service) => {
      const listItem = document.createElement('li');
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.setAttribute('aria-haspopup', 'dialog');
      [trigger.textContent] = english ? service.en : service.pt;
      trigger.addEventListener('click', () => openServiceDetail(service));
      listItem.append(trigger);
      extrasList.append(listItem);
    });
    extras.append(extrasList);
    section.replaceChildren(label, title, intro, grid, extras);
    section.dataset.copySignature = signature;
    prepareGlyphMorph(title);
  }

  function removeBehanceConnections() {
    document.querySelectorAll('a[href*="behance.net"]').forEach((link) => {
      if (link.closest('.socials')) {
        link.href = 'https://instagram.com/brendabaltieridsgn';
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.textContent = 'INSTAGRAM ↗';
        link.setAttribute('aria-label', 'Instagram — Brenda Baltieri');
        return;
      }
      link.hidden = true;
      link.tabIndex = -1;
      link.removeAttribute('href');
      link.setAttribute('aria-hidden', 'true');
    });
  }

  function enhanceContactCopy() {
    const contact = document.querySelector('.contact');
    const heading = contact?.querySelector(':scope > .mega');
    if (!contact || !heading) return;
    const english = document.documentElement.lang.startsWith('en');
    setSectionDisplayTitle(
      heading,
      english ? "LET'S CREATE SOMETHING" : 'VAMOS CRIAR ALGO',
    );
    let intro = contact.querySelector(':scope > .contact-intro');
    if (!intro) {
      intro = document.createElement('p');
      intro.className = 'contact-intro';
      const gif = contact.querySelector(':scope > .contact-gif');
      (gif || heading).after(intro);
    }
    const text = english
      ? 'Available for new branding, visual identity, packaging and social media projects.'
      : 'Disponível para novos projetos de branding, identidade visual, embalagens e redes sociais.';
    if (intro.textContent !== text) intro.textContent = text;
  }

  function enhanceContactActions(root = document) {
    const emailActions = root.matches?.('.contact-email')
      ? [root]
      : Array.from(root.querySelectorAll?.('.contact-email') || []);

    emailActions.forEach((action) => {
      if (action.dataset.contactFormTrigger === 'true') return;
      action.dataset.contactFormTrigger = 'true';
      action.setAttribute('href', '#contact-form');
      action.setAttribute('aria-haspopup', 'dialog');
      action.addEventListener('click', (event) => {
        event.preventDefault();
        openProjectContactModal();
      });
    });
  }

  function enhanceContactLayout() {
    const contact = document.querySelector('.contact');
    const options = contact?.querySelector('.contact-options');
    if (!contact || !options) return;
    const english = document.documentElement.lang.startsWith('en');

    // Keep the artwork file available in the project, but remove the figure
    // from this composition (including any copy restored by a React render).
    contact.querySelectorAll('.contact-gif').forEach((gif) => gif.remove());

    let frame = contact.querySelector(':scope > .contact-main-frame');
    if (!frame) {
      frame = document.createElement('div');
      frame.className = 'contact-main-frame';
      options.before(frame);
    }

    let editorial = frame.querySelector(':scope > .contact-panel-editorial');
    if (!editorial) {
      editorial = document.createElement('div');
      editorial.className = 'contact-panel-editorial';
      frame.prepend(editorial);
    }

    let eyebrow = editorial.querySelector(':scope > .contact-panel-eyebrow');
    if (!eyebrow) {
      eyebrow = document.createElement('p');
      eyebrow.className = 'contact-panel-eyebrow';
      editorial.append(eyebrow);
    }

    let title = editorial.querySelector(':scope > .contact-panel-title');
    if (!title) {
      title = document.createElement('h3');
      title.className = 'contact-panel-title';
      editorial.append(title);
    }

    let copy = editorial.querySelector(':scope > .contact-panel-copy');
    if (!copy) {
      copy = document.createElement('p');
      copy.className = 'contact-panel-copy';
      editorial.append(copy);
    }

    const eyebrowText = english
      ? 'CONTACT / NEW PROJECTS / COLLABORATIONS'
      : 'CONTATO / NOVOS PROJETOS / COLABORAÇÕES';
    const titleText = english ? 'TELL ME WHAT YOU ARE CREATING.' : 'ME CONTA O QUE VOCÊ ESTÁ CRIANDO.';
    const copyText = english
      ? "A new brand, a repositioning, packaging to launch. Write to me with what you need and when you need it. A short message is enough to start."
      : 'Uma marca nova, um reposicionamento, uma embalagem para lançar. Me escreva com o que você precisa e para quando. Uma mensagem curta já basta para começar.';

    // This enhancer also runs from the global MutationObserver. Replacing the
    // same text node on every pass would schedule another mutation forever and
    // lock scrolling and pointer interactions across the page.
    if (eyebrow.textContent !== eyebrowText) eyebrow.textContent = eyebrowText;
    if (title.textContent !== titleText) title.textContent = titleText;
    if (copy.textContent !== copyText) copy.textContent = copyText;

    if (options.parentElement !== frame) frame.append(options);

    const copyRow = contact.querySelector('.contact-copy-row');
    const copyButton = copyRow?.querySelector('.contact-copy-button');
    const socials = contact.querySelector('.socials') || document.querySelector('.socials');
    if (copyRow && copyButton && socials) {
      copyRow.classList.add('contact-action-strip');
      const copyLabel = copyRow.querySelector(':scope > span');
      if (copyLabel && !copyLabel.hidden) {
        copyLabel.hidden = true;
        copyLabel.setAttribute('aria-hidden', 'true');
      }
      socials.classList.add('contact-secondary-socials');
      if (socials.parentElement !== copyRow) copyRow.append(socials);
      if (copyRow.parentElement !== contact || frame.nextElementSibling !== copyRow) frame.after(copyRow);

      if (copyButton.dataset.contactCopyEnhanced !== 'true') {
        copyButton.dataset.contactCopyEnhanced = 'true';
        let feedbackTimer = 0;
        copyButton.addEventListener('click', async () => {
          const email = 'brenda.baltieri01@gmail.com';
          let copied = false;
          try {
            await navigator.clipboard.writeText(email);
            copied = true;
          } catch {
            copied = false;
          }
          if (!copied) return;
          window.clearTimeout(feedbackTimer);
          copyButton.textContent = document.documentElement.lang.startsWith('en') ? 'COPIED' : 'COPIADO';
          feedbackTimer = window.setTimeout(() => {
            if (copyButton.isConnected) {
              copyButton.textContent = document.documentElement.lang.startsWith('en') ? 'COPY EMAIL' : 'COPIAR EMAIL';
            }
          }, 1800);
        });
      }
    }
  }

  function enhanceFooterCredit() {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const parent = footer.querySelector(':scope > .footer-details') || footer;
    let credit = parent.querySelector(':scope > .footer-credit');
    if (!credit) {
      credit = document.createElement('p');
      credit.className = 'footer-credit';
      parent.append(credit);
    }
    const text = document.documentElement.lang.startsWith('en')
      ? 'Site design and UX: Brenda Baltieri, 2026.'
      : 'Design e UX deste site: Brenda Baltieri, 2026.';
    if (credit.textContent !== text) credit.textContent = text;
  }

  function enhanceSiteNarrative() {
    enhanceNavigation();
    enhanceHeroCopy();
    enhanceProjectGrid();
    enhanceServices();
    enhanceContactCopy();
    enhanceContactActions();
    enhanceContactLayout();
    enhanceFooterCredit();
    removeBehanceConnections();
    enhanceMorphText();
  }

  function enhanceExperience(root = document) {
    const timelines = root.matches?.('.timeline') ? [root] : Array.from(root.querySelectorAll?.('.timeline') || []);
    const english = document.documentElement.lang.startsWith('en');
    const details = {
      'Sadhu Group': english
        ? 'At Sadhu Group, I develop print and digital materials for the group’s brands, including packaging, visual identities and brand extensions. I also contribute to copywriting, marketing campaigns, product launches and visual communication for industry events.'
        : 'Na Sadhu Group, desenvolvo materiais impressos e digitais para as marcas do grupo, incluindo embalagens, identidades visuais e desdobramentos de branding. Também participo de copywriting, campanhas de marketing, lançamentos de produtos e comunicação visual para eventos do setor.',
      'Agência Trêes': english
        ? 'At Agência Trêes, I created visual identities, key visuals, digital pieces and social campaigns for clients across different industries, translating brand strategy into consistent graphic systems from concept through rollout.'
        : 'Na Agência Trêes, criei identidades visuais, key visuals, peças digitais e campanhas para redes sociais de clientes de diferentes segmentos, traduzindo estratégia de marca em sistemas gráficos consistentes, do conceito aos desdobramentos.',
      'Meyer Publicidade': english
        ? 'At Meyer Publicidade, I created and adapted print and digital assets for advertising campaigns, promotional pieces and environmental design, using artificial intelligence as support for visual research, image generation and composition.'
        : 'Na Meyer Publicidade, criei e adaptei materiais impressos e digitais para campanhas, peças promocionais e projetos de ambientação, usando inteligência artificial como apoio à pesquisa visual, geração de imagens e composição.',
      Freelance: english
        ? 'As an independent designer, I work directly with clients on brands, visual identities and institutional, promotional and social media materials, leading each project from briefing and concept to applications and final delivery.'
        : 'Como designer independente, atendo clientes diretamente na criação de marcas, identidades visuais e materiais institucionais, promocionais e para redes sociais, conduzindo cada projeto do briefing e conceito às aplicações e arquivos finais.',
    };
    timelines.forEach((timeline) => {
      timeline.querySelectorAll(':scope > article').forEach((article) => {
        const role = article.querySelector('h3');
        const company = article.querySelector('b');
        const description = article.querySelector(':scope > p');
        if (!company || !description) return;
        const updated = details[company.textContent.trim()];
        if (updated && description.textContent !== updated) description.textContent = updated;
        if (!english && role?.textContent === 'DESIGNER GRÁFICO') role.textContent = 'DESIGNER GRÁFICA';
      });
    });
  }

  function enhanceContact(root = document) {
    const sections = root.matches?.('.contact') ? [root] : Array.from(root.querySelectorAll?.('.contact') || []);
    sections.forEach((section) => {
      section.querySelectorAll('.contact-gif').forEach((gif) => gif.remove());
      section.classList.add('contact-with-gif');
    });
  }

  function enhanceFooterSignature() {
    const footer = document.querySelector('footer');
    if (!footer) return;

    const signatureText = 'BRENDA BALTIERI';

    let signature = document.querySelector('.footer-signature');
    let title = signature?.querySelector('h2');

    if (!signature) {
      signature = document.createElement('div');
      signature.className = 'footer-signature';
      signature.setAttribute('aria-label', 'Brenda Baltieri');

      title = document.createElement('h2');
      signature.append(title);
    }

    let morphLine = title?.querySelector('.footer-morph-line');
    if (title && !morphLine) {
      title.setAttribute('aria-label', signatureText);

      morphLine = document.createElement('span');
      morphLine.className = 'footer-morph-line';
      morphLine.setAttribute('aria-hidden', 'true');
      Array.from(signatureText).forEach((glyph) => {
        const letter = document.createElement('span');
        letter.className = 'footer-letter morph-letter';
        letter.dataset.glyph = glyph;
        morphLine.append(letter);
      });
      title.replaceChildren(morphLine);
    }
    title?.classList.add('morph-text');
    title?.querySelectorAll('.footer-letter').forEach((letter) => letter.classList.add('morph-letter'));
    if (signature.parentElement !== footer || signature !== footer.firstElementChild) footer.prepend(signature);

    let details = footer.querySelector(':scope > .footer-details');
    if (!details) {
      details = document.createElement('div');
      details.className = 'footer-details';
      signature.after(details);
    }

    const footerItems = Array.from(footer.children).filter((item) => item !== signature && item !== details);
    const backToTop = footerItems.find((item) => item.matches('a[href="#top"]'));
    footerItems.filter((item) => item !== backToTop).forEach((item) => details.append(item));

    const contact = document.querySelector('.contact');
    const socials = document.querySelector('.socials');
    if (contact && socials && !contact.contains(socials)) {
      const copyRow = contact.querySelector('.contact-copy-row');
      if (copyRow) copyRow.after(socials);
      else contact.append(socials);
    }
    if (backToTop) details.append(backToTop);

    if (!footer.dataset.isolationObserver) {
      footer.dataset.isolationObserver = 'true';
      const observer = new IntersectionObserver(([entry]) => {
        document.body.classList.toggle('footer-isolated', entry.intersectionRatio >= .72);
      }, { threshold: [.72] });
      observer.observe(footer);
    }

    if (!title || !morphLine || title.dataset.morphReady) return;
    title.dataset.morphReady = 'true';

    const fitSignature = async () => {
      try {
        const faces = await Promise.all([
          document.fonts.load('800 100px "roc-grotesk"', signatureText),
          document.fonts.load('800 100px "roc-grotesk-compressed"', signatureText),
        ]);
        if (!signature.isConnected || faces.some((face) => !face.length)) return;
        const context = document.createElement('canvas').getContext('2d');
        if (!context) return;
        const letters = Array.from(morphLine.querySelectorAll('.footer-letter'));
        const heroTitle = document.querySelector('.hero .hero-stage > h1');
        const heroStyle = heroTitle ? getComputedStyle(heroTitle) : null;
        const heroSize = heroStyle ? parseFloat(heroStyle.fontSize) : 0;
        const tracking = heroSize > 0 ? (parseFloat(heroStyle.letterSpacing) || 0) / heroSize : -.08;
        const metrics = letters.map((letter) => {
          const glyph = letter.dataset.glyph || ' ';
          context.font = '800 1000px "roc-grotesk"';
          const base = context.measureText(glyph).width / 1000;
          context.font = '800 1000px "roc-grotesk-compressed"';
          const compressed = context.measureText(glyph).width / 1000;
          return { letter, base, compressed };
        });
        const baseTotal = metrics.reduce((sum, glyph) => sum + glyph.base, 0) + tracking * (letters.length - 1);
        const compressedTotal = metrics.reduce((sum, glyph) => sum + glyph.compressed, 0) + tracking * (letters.length - 1);
        const measure = () => {
          const sideInset = Math.min(24, Math.max(14, signature.clientWidth * .012));
          const available = Math.max(1, signature.clientWidth - sideInset * 2);
          if (baseTotal <= 0 || compressedTotal <= 0) return;

          const signatureScale = .985;
          const baseSize = available / baseTotal * signatureScale;
          const compressedSize = available / compressedTotal * signatureScale;
          const heightScale = compressedSize / baseSize;
          title.style.setProperty('--footer-base-size', `${baseSize}px`);
          title.style.setProperty('--footer-compressed-size', `${compressedSize}px`);
          title.style.setProperty('--footer-face-height', `${Math.max(baseSize, compressedSize) * .76}px`);
          title.style.setProperty('--footer-height-growth', `${heightScale - 1}`);
          morphLine.style.width = `${available * signatureScale}px`;

          metrics.forEach(({ letter, base, compressed }, index) => {
            const baseAdvance = base + (index < metrics.length - 1 ? tracking : 0);
            const compressedAdvance = (compressed + (index < metrics.length - 1 ? tracking : 0)) * heightScale;
            letter.style.setProperty('--footer-letter-base', `${baseAdvance}`);
            letter.style.setProperty('--footer-letter-growth', `${compressedAdvance - baseAdvance}`);
            letter.style.setProperty('--footer-letter-stretch', `${compressed * heightScale / base - 1}`);
          });
        };
        measure();
        window.addEventListener('resize', measure, { passive: true });
      } catch {
        // Keep the viewport-based CSS size if the hosted font is unavailable.
      }
    };
    void fitSignature();
    prepareGlyphMorph(title);
  }

  const softwarePanels = new WeakMap();
  let softwarePopover;

  function getSoftwarePopover() {
    if (softwarePopover) return softwarePopover;
    const panel = document.createElement('div');
    panel.className = 'software-popover';
    panel.id = 'software-proficiency';
    panel.setAttribute('role', 'tooltip');
    panel.hidden = true;
    document.body.append(panel);
    const state = { panel, button: null, timer: 0, frame: 0, point: null, pinned: false, sequence: 0 };
    state.hide = () => {
      state.sequence += 1;
      clearTimeout(state.timer);
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.button?.removeAttribute('aria-describedby');
      state.button?.setAttribute('aria-expanded', 'false');
      state.button = null;
      state.panel.hidden = true;
      state.pinned = false;
    };
    state.move = (x, y) => {
      state.point = { x, y };
      if (state.frame) return;
      state.frame = requestAnimationFrame(() => {
        state.frame = 0;
        if (panel.hidden) return;
        if (!state.button?.isConnected) { state.hide(); return; }
        const width = panel.offsetWidth;
        const height = panel.offsetHeight;
        const margin = 12;
        const { x: px, y: py } = state.point;
        const gap = 56;
        const left = px + gap + width > innerWidth - margin ? px - width - gap : px + gap;
        const top = py - height / 2;
        panel.style.left = `${Math.max(margin, Math.min(left, innerWidth - width - margin))}px`;
        panel.style.top = `${Math.max(margin, Math.min(top, innerHeight - height - margin))}px`;
      });
    };
    state.leave = (button) => {
      if (state.pinned) return;
      const sequence = ++state.sequence;
      clearTimeout(state.timer);
      state.timer = setTimeout(() => {
        if (sequence === state.sequence && state.button === button && !state.pinned) state.hide();
      }, 120);
    };
    document.addEventListener('pointermove', (event) => {
      if (!panel.hidden && event.pointerType === 'mouse' && !state.pinned) state.move(event.clientX, event.clientY);
    }, { passive: true });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') state.hide(); });
    document.addEventListener('pointerdown', (event) => {
      if (state.button && !state.button.contains(event.target) && !panel.contains(event.target)) state.hide();
    }, { passive: true });
    window.addEventListener('scroll', state.hide, { passive: true });
    window.addEventListener('resize', state.hide, { passive: true });
    window.addEventListener('blur', state.hide);
    softwarePopover = state;
    return state;
  }

  function enhanceSoftwarePanel(section, language) {
    const columns = section.querySelector('.skill-cols');
    const rows = Array.from(columns?.querySelectorAll('b.software-skill') || []);
    if (!rows.length) return;
    let state = softwarePanels.get(columns);
    if (!state) {
      state = { language, bound: new WeakSet() };
      softwarePanels.set(columns, state);
    }
    if (state.language !== language) softwarePopover?.hide();
    state.language = language;
    columns.classList.add('software-hover-grid');
    const show = (row, index, button, event, pinned = false) => {
      const popup = getSoftwarePopover();
      clearTimeout(popup.timer);
      popup.sequence += 1;
      const en = state.language === 'en';
      const name = row.querySelector('.software-name').textContent.trim();
      const level = Math.max(0, Math.min(100, parseInt(row.querySelector('.software-level')?.textContent || '0', 10)));
      popup.button?.removeAttribute('aria-describedby');
      popup.button?.setAttribute('aria-expanded', 'false');
      popup.button = button;
      popup.pinned = pinned;
      button.setAttribute('aria-describedby', popup.panel.id);
      button.setAttribute('aria-expanded', 'true');
      const label = document.createElement('p');
      label.className = 'software-popover-index';
      label.textContent = `${String(index + 1).padStart(2, '0')} / SOFTWARE`;
      const title = document.createElement('h4');
      title.textContent = name;
      const value = document.createElement('strong');
      value.className = 'software-popover-value';
      value.textContent = `${level}%`;
      const scale = document.createElement('div');
      scale.className = 'software-popover-scale';
      scale.setAttribute('aria-hidden', 'true');
      for (let step = 0; step < 20; step += 1) {
        const bar = document.createElement('i');
        bar.style.setProperty('--bar-height', `${20 + step * 2}px`);
        bar.style.setProperty('--bar-fill', `${Math.max(0, Math.min(100, (level - step * 5) * 20))}%`);
        scale.append(bar);
      }
      const caption = document.createElement('p');
      caption.className = 'software-popover-caption';
      caption.textContent = en ? 'Self-assessed proficiency' : 'Nível de domínio autoavaliado';
      popup.panel.replaceChildren(label, title, value, scale, caption);
      popup.panel.hidden = false;
      const rect = button.getBoundingClientRect();
      popup.move(event?.clientX ?? rect.left + rect.width / 2, event?.clientY ?? rect.bottom);
    };
    rows.forEach((row, index) => {
      if (state.bound.has(row)) {
        row.querySelector('.software-select').setAttribute('aria-label', `${language === 'en' ? 'View proficiency:' : 'Ver nível de domínio:'} ${row.querySelector('.software-name').textContent}`);
        return;
      }
      state.bound.add(row);
      row.removeAttribute('tabindex');
      row.removeAttribute('aria-label');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'software-select';
      button.setAttribute('aria-label', `${language === 'en' ? 'View proficiency:' : 'Ver nível de domínio:'} ${row.querySelector('.software-name').textContent}`);
      button.setAttribute('aria-expanded', 'false');
      let pointerType = '';
      button.addEventListener('pointerdown', (event) => { pointerType = event.pointerType; });
      button.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse') show(row, index, button, event);
      });
      button.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'mouse' && softwarePopover?.button === button && !softwarePopover.pinned) softwarePopover.move(event.clientX, event.clientY);
      });
      button.addEventListener('pointerleave', () => softwarePopover?.leave(button));
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(row, index, button, null, true); });
      button.addEventListener('blur', () => softwarePopover?.hide());
      button.addEventListener('click', (event) => {
        if (pointerType === 'touch' || pointerType === 'pen') {
          if (softwarePopover?.button === button && softwarePopover.pinned) softwarePopover.hide();
          else show(row, index, button, null, true);
        } else if (event.detail === 0) show(row, index, button, null, true);
      });
      row.append(button);
    });
  }

  function enhanceEducationSection(section) {
    const education = section.querySelector('.education');
    const label = section.querySelector('.section-label');
    if (!education || !label) return;
    let heading = section.querySelector('.education-title');
    if (!heading) {
      heading = document.createElement('h2');
      heading.className = 'mega education-title';
      education.before(heading);
    }
    const title = label.textContent.includes('EDUCATION') ? 'EDUCATION' : 'FORMAÇÃO';
    if (heading.textContent !== title) heading.textContent = title;
    const courseworkLanguage = title === 'EDUCATION' ? 'en' : 'pt';
    enhanceSoftwarePanel(section, courseworkLanguage);
    const practicePanel = section.querySelector('.skill-cols > div:nth-child(2)');
    if (practicePanel) {
      let identityPractice = practicePanel.querySelector('[data-practice-added="identity"]');
      if (!identityPractice) {
        identityPractice = document.createElement('b');
        identityPractice.dataset.practiceAdded = 'identity';
        practicePanel.append(identityPractice);
      }
      const identityLabel = courseworkLanguage === 'en' ? 'VISUAL IDENTITY' : 'IDENTIDADE VISUAL';
      if (identityPractice.textContent !== identityLabel) identityPractice.textContent = identityLabel;
    }
    let coursework = education.querySelector('.education-coursework');
    if (!coursework) {
      coursework = document.createElement('div');
      coursework.className = 'education-coursework';
      education.append(coursework);
    }
    if (coursework.dataset.language !== courseworkLanguage) {
      const courseworkTitle = document.createElement('h3');
      courseworkTitle.textContent = courseworkLanguage === 'en' ? 'Selected studies' : 'Estudos em destaque';
      const subjects = courseworkLanguage === 'en'
        ? ['Image and visual identity', 'Visual languages and typography', 'Information and graphic design', 'Design methodology', 'Visual expression', 'Digital marketing']
        : ['Imagem e identidade visual', 'Linguagens visuais e tipografia', 'Informação e projeto gráfico', 'Metodologia de projeto', 'Expressão visual', 'Marketing digital'];
      const list = document.createElement('ul');
      subjects.forEach((subject) => {
        const item = document.createElement('li');
        item.textContent = subject;
        list.append(item);
      });
      coursework.dataset.language = courseworkLanguage;
      coursework.replaceChildren(courseworkTitle, list);
    }
    let profile = education.querySelector('.education-profile');
    if (!profile) {
      profile = document.createElement('p');
      profile.className = 'education-profile';
      education.append(profile);
    }
    const profileText = courseworkLanguage === 'en'
      ? 'This degree strengthened my approach to visual identity, typography and design methodology — knowledge I now apply to brands, packaging, campaigns and communication systems.'
      : 'A graduação fortaleceu meu olhar para identidade visual, tipografia e metodologia de projeto — repertório que hoje aplico na construção de marcas, embalagens, campanhas e sistemas de comunicação.';
    if (profile.textContent !== profileText) profile.textContent = profileText;
    if (!education.querySelector('.education-emblem')) {
      const brandMark = label.querySelector('.note-mark');
      if (brandMark) {
        const emblem = brandMark.cloneNode(true);
        emblem.classList.remove('note-mark');
        emblem.classList.add('education-emblem');
        emblem.setAttribute('aria-hidden', 'true');
        education.append(emblem);
      }
    }
  }

  function enhanceEducation(root = document) {
    if (root.matches?.('.skills')) enhanceEducationSection(root);
    root.querySelectorAll?.('.skills').forEach(enhanceEducationSection);
  }

  function createAsteriskOutline() {
    const points = [];
    const arms = 8;
    const outerRadius = 1;
    const innerRadius = 0.25;
    const halfTip = 0.092;

    for (let index = 0; index < arms; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI / 4;
      const before = angle - Math.PI / 8;
      const direction = { x: Math.cos(angle), y: Math.sin(angle) };
      const perpendicular = { x: -direction.y, y: direction.x };

      points.push({
        x: Math.cos(before) * innerRadius,
        y: Math.sin(before) * innerRadius,
      });
      points.push({
        x: direction.x * outerRadius - perpendicular.x * halfTip,
        y: direction.y * outerRadius - perpendicular.y * halfTip,
      });
      points.push({
        x: direction.x * outerRadius + perpendicular.x * halfTip,
        y: direction.y * outerRadius + perpendicular.y * halfTip,
      });
    }

    return points;
  }

  const heroRenderers = new WeakMap();

  function createAsteriskRenderer(canvas, hero) {
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) return null;

    const outline = createAsteriskOutline();
    const depth = 0.32;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const state = { x: 0, y: 0, active: 0 };
    const target = { x: 0, y: 0, active: 0 };
    let frame = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    let lastFrame = 0;
    let elapsed = 0;
    let spinAngle = 0.45;
    let spinBoostRemaining = 0;
    let destroyed = false;
    let previousClientPointer = null;
    const listeners = new AbortController();
    const observers = [];
    const stage = hero.querySelector('.hero-stage');
    const registration = document.createElement('div');
    registration.className = 'hero-registration';
    registration.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < 4; index += 1) {
      registration.append(document.createElement('i'));
    }
    stage.prepend(registration);

    const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

    const rotate = (point, xAngle, yAngle, zAngle) => {
      const cosX = Math.cos(xAngle);
      const sinX = Math.sin(xAngle);
      const cosY = Math.cos(yAngle);
      const sinY = Math.sin(yAngle);
      const cosZ = Math.cos(zAngle);
      const sinZ = Math.sin(zAngle);
      const y1 = point.y * cosX - point.z * sinX;
      const z1 = point.y * sinX + point.z * cosX;
      const x2 = point.x * cosY + z1 * sinY;
      const z2 = -point.x * sinY + z1 * cosY;

      return {
        x: x2 * cosZ - y1 * sinZ,
        y: x2 * sinZ + y1 * cosZ,
        z: z2,
      };
    };

    const polygonNormal = (vertices) => {
      const first = vertices[0];
      const second = vertices[1];
      const third = vertices[2];
      const a = { x: second.x - first.x, y: second.y - first.y, z: second.z - first.z };
      const b = { x: third.x - first.x, y: third.y - first.y, z: third.z - first.z };
      const normal = {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x,
      };
      const length = Math.hypot(normal.x, normal.y, normal.z) || 1;
      return { x: normal.x / length, y: normal.y / length, z: normal.z / length };
    };

    const resize = () => {
      // Layout dimensions exclude the entrance transform, avoiding blurry or
      // incorrectly sized backing buffers during the first animation.
      const rect = { width: canvas.clientWidth, height: canvas.clientHeight };
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const nextWidth = Math.round(width * ratio);
      const nextHeight = Math.round(height * ratio);
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (time = 0) => {
      if (!canvas.isConnected) {
        destroy();
        return;
      }
      if (destroyed || !visible || document.hidden) {
        frame = 0;
        return;
      }

      const mobile = window.innerWidth <= 760;
      const frameInterval = mobile ? 1000 / 36 : 1000 / 60;
      if (time - lastFrame < frameInterval) {
        frame = window.requestAnimationFrame(draw);
        return;
      }
      const delta = lastFrame ? Math.min(time - lastFrame, 60) : 16.67;
      lastFrame = time;
      if (!reducedMotion.matches) {
        elapsed += delta;
        // Integrate speed into the current angle so clicks never reset the
        // object's orientation. A new click renews, rather than stacks, boost.
        const boostBefore = spinBoostRemaining / 1800;
        spinBoostRemaining = Math.max(0, spinBoostRemaining - delta);
        const boostAfter = spinBoostRemaining / 1800;
        spinAngle += delta * .00026 + .022 * 1800 / 4 * (boostBefore ** 4 - boostAfter ** 4);
        spinAngle %= Math.PI * 2;
      }

      const pointerEase = 1 - Math.exp(-delta / 240);
      state.x += (target.x - state.x) * pointerEase;
      state.y += (target.y - state.y) * pointerEase;
      state.active += (target.active - state.active) * 0.06;
      registration.style.setProperty('--registration-x', `${Math.round(-state.x * 8)}px`);
      registration.style.setProperty('--registration-y', `${Math.round(-state.y * 6)}px`);

      const still = reducedMotion.matches;
      const xAngle = -0.25 + state.y * 0.34;
      const yAngle = (still ? 0.7 : spinAngle) + state.x * 0.58;
      const zAngle = still ? -0.12 : -0.1 + Math.sin(elapsed * 0.00022) * 0.12;
      const centerX = width * 0.5;
      const centerY = height * 0.5;
      const radius = Math.min(width, height) * (mobile ? 0.42 : 0.43);
      const camera = 4.3;

      context.clearRect(0, 0, width, height);

      const transformPoint = (point) => rotate(point, xAngle, yAngle, zAngle);
      const project = (point) => {
        const scale = camera / (camera - point.z);
        return {
          x: centerX + point.x * radius * scale,
          y: centerY + point.y * radius * scale,
          z: point.z,
        };
      };

      const front = outline.map((point) => transformPoint({ ...point, z: depth / 2 }));
      const back = outline.map((point) => transformPoint({ ...point, z: -depth / 2 }));
      const polygons = [];

      for (let index = 0; index < outline.length; index += 1) {
        const next = (index + 1) % outline.length;
        polygons.push({ kind: 'side', vertices: [front[index], back[index], back[next], front[next]] });
      }

      polygons.forEach((polygon) => {
        polygon.normal = polygonNormal(polygon.vertices);
        polygon.depth = polygon.vertices.reduce((sum, point) => sum + point.z, 0) / polygon.vertices.length;
      });
      polygons.sort((a, b) => a.depth - b.depth);

      // Each cap is ONE concave path. Separately antialiased triangles leave
      // hairline cracks even with strokes disabled. Draw visible caps last.
      const frontNormal = transformPoint({ x: 0, y: 0, z: 1 });
      polygons.push({ kind: 'front', vertices: front, normal: frontNormal });
      polygons.push({
        kind: 'back', vertices: [...back].reverse(),
        normal: { x: -frontNormal.x, y: -frontNormal.y, z: -frontNormal.z },
      });

      const light = { x: -0.42, y: -0.58, z: 0.7 };
      const frontGradient = context.createLinearGradient(
        centerX - radius * 0.62,
        centerY - radius * 0.72,
        centerX + radius * 0.66,
        centerY + radius * 0.78,
      );
      frontGradient.addColorStop(0, '#f1ffd9');
      frontGradient.addColorStop(0.28, '#c2ff73');
      frontGradient.addColorStop(0.72, '#adf05d');
      frontGradient.addColorStop(1, '#76a93c');

      polygons.forEach((polygon) => {
        const origin = polygon.vertices[0];
        const facingCamera = -polygon.normal.x * origin.x - polygon.normal.y * origin.y
          + polygon.normal.z * (camera - origin.z);
        if (facingCamera <= 0) return;
        const projected = polygon.vertices.map(project);
        const lightAmount = clamp(
          polygon.normal.x * light.x + polygon.normal.y * light.y + polygon.normal.z * light.z,
          -1,
          1,
        );

        context.beginPath();
        projected.forEach((point, index) => {
          if (index === 0) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
        });
        context.closePath();

        if (polygon.kind === 'front' || polygon.kind === 'back') {
          context.fillStyle = frontGradient;
        } else {
          const illumination = Math.max(0, lightAmount);
          const red = Math.round(54 + illumination * 50);
          const green = Math.round(9 + illumination * 22);
          const blue = Math.round(142 + illumination * 93);
          context.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        }
        context.fill();
      });

      if (still) {
        frame = 0;
        return;
      }
      frame = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!frame && visible && !document.hidden && !destroyed) frame = window.requestAnimationFrame(draw);
    };

    const onPointerMove = (event) => {
      if (window.innerWidth <= 760 || !finePointer.matches || reducedMotion.matches || document.hidden || !visible) return;
      if (event.pointerType && !['mouse', 'pen'].includes(event.pointerType)) return;
      // Only real pointer movement changes the print-registration alignment.
      const clientDistance = previousClientPointer
        ? Math.hypot(event.clientX - previousClientPointer.x, event.clientY - previousClientPointer.y) : 0;
      if (previousClientPointer && clientDistance < 1.5) return;
      previousClientPointer = { x: event.clientX, y: event.clientY };
      const stage = hero.querySelector('.hero-stage');
      const rect = stage?.getBoundingClientRect() ?? hero.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (px < 0 || py < 0 || px > rect.width || py > rect.height) return;
      target.x = clamp(((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2, -1, 1);
      target.y = clamp(((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2, -1, 1);
      target.active = 1;
      hero.classList.add('is-asterisk-active');
      start();
    };

    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
      target.active = 0;
      previousClientPointer = null;
      hero.classList.remove('is-asterisk-active');
      start();
    };

    const eventOptions = { passive: true, signal: listeners.signal };
    const spinButton = canvas.parentElement;
    spinButton.disabled = reducedMotion.matches;
    spinButton.addEventListener('click', () => {
      if (reducedMotion.matches || document.hidden || !visible || destroyed) return;
      spinBoostRemaining = 1800;
      start();
    }, { signal: listeners.signal });
    stage.addEventListener('pointermove', onPointerMove, eventOptions);
    stage.addEventListener('pointerleave', onPointerLeave, eventOptions);
    stage.addEventListener('pointercancel', onPointerLeave, eventOptions);
    window.addEventListener('blur', onPointerLeave, eventOptions);
    window.addEventListener('scroll', onPointerLeave, eventOptions);

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(() => {
        resize();
        start();
      });
      resizeObserver.observe(canvas);
      resizeObserver.observe(stage);
      observers.push(resizeObserver);
    } else {
      window.addEventListener('resize', () => {
        resize();
        start();
      }, eventOptions);
    }

    if ('IntersectionObserver' in window) {
      const intersectionObserver = new IntersectionObserver(([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        lastFrame = 0;
        if (!visible) { spinBoostRemaining = 0; onPointerLeave(); }
        if (visible) start();
        else if (frame) {
          window.cancelAnimationFrame(frame);
          frame = 0;
        }
      }, { threshold: 0.02 });
      intersectionObserver.observe(hero);
      observers.push(intersectionObserver);
    }

    reducedMotion.addEventListener?.('change', () => {
      state.x = state.y = target.x = target.y = 0;
      target.active = state.active = 0;
      previousClientPointer = null;
      spinBoostRemaining = 0;
      spinButton.disabled = reducedMotion.matches;
      start();
    }, eventOptions);
    document.addEventListener('visibilitychange', () => {
      lastFrame = 0;
      if (document.hidden) {
        spinBoostRemaining = 0;
        window.cancelAnimationFrame(frame);
        frame = 0;
        target.x = target.y = target.active = 0;
        previousClientPointer = null;
      } else start();
    }, eventOptions);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      window.cancelAnimationFrame(frame);
      listeners.abort();
      observers.forEach((observer) => observer.disconnect());
      registration.remove();
    }
    resize();
    start();

    return { start, destroy, canvas };
  }

  const heroHoverStates = new WeakMap();
  function enhanceHeroHover(hero, title) {
    const existing = heroHoverStates.get(hero);
    if (existing?.title === title) return;
    existing?.controller.abort();
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    // The Adobe kit contains static faces, so font-family cannot interpolate.
    // Use ExtraWide metrics as width targets, but animate only one visible glyph.
    // This approximates inflation without overlapping different static outlines.
    const prepareInflation = async () => {
      try {
        const fonts = await Promise.all([
          document.fonts.load('800 100px "roc-grotesk"', 'BRENDA BALTIERI'),
          document.fonts.load('900 100px "roc-grotesk-extrawide"', 'BRENDA BALTIERI'),
        ]);
        if (controller.signal.aborted || !title.isConnected || fonts.some((face) => !face.length)) return;
        const context = document.createElement('canvas').getContext('2d');
        if (!context) return;
        const measure = () => {
          const style = getComputedStyle(title);
          const size = parseFloat(style.fontSize);
          const tracking = (parseFloat(style.letterSpacing) || 0) / size;
          title.style.setProperty('--hero-tracking', `${tracking}em`);
          title.querySelectorAll('.hero-name-line').forEach((line) => {
            const letters = Array.from(line.querySelectorAll('.hero-letter'));
            const metrics = letters.map((letter) => {
              const glyph = letter.textContent;
              context.font = '800 1000px "roc-grotesk"';
              const base = context.measureText(glyph).width / 1000;
              context.font = '900 1000px "roc-grotesk-extrawide"';
              const wide = context.measureText(glyph).width / 1000;
              return { letter, glyph, base, wide };
            });
            const baseTotal = metrics.reduce((sum, glyph) => sum + glyph.base, 0);
            const wideTotal = metrics.reduce((sum, glyph) => sum + glyph.wide, 0);
            const frameWidth = hero.querySelector('.hero-registration')?.clientWidth || title.clientWidth;
            const space = Math.max(1, (frameWidth - 96) / size - tracking * (letters.length - 1));
            const baseFit = Math.min(1, space / baseTotal);
            const wideFit = Math.min(1, space / wideTotal, baseTotal * baseFit * 1.12 / wideTotal);
            metrics.forEach(({ letter, glyph, base, wide }) => {
              if (!base || !wide) return;
              letter.dataset.glyph = glyph;
              letter.style.setProperty('--glyph-base', base * baseFit);
              letter.style.setProperty('--glyph-growth', wide * wideFit - base * baseFit);
              letter.style.setProperty('--glyph-base-scale', baseFit);
              letter.style.setProperty('--glyph-stretch', wide * wideFit / base - baseFit);
            });
          });
        };
        measure();
        title.classList.add('hero-inflate-ready');
        window.addEventListener('resize', measure, options);
      } catch {
        // Retain readable ExtraBold text if the font service is unavailable.
      }
    };
    void prepareInflation();
    const expand = (event) => {
      if (event.pointerType === 'touch') return;
      const bounds = hero.querySelector('.hero-registration')?.getBoundingClientRect();
      const inside = bounds && bounds.width > 0 && event.clientX >= bounds.left
        && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      hero.classList.toggle('hero-name-expanded', Boolean(inside));
    };
    hero.addEventListener('pointerenter', expand, options);
    hero.addEventListener('pointermove', expand, options);
    hero.addEventListener('pointerleave', () => hero.classList.remove('hero-name-expanded'), options);
    hero.addEventListener('pointercancel', () => hero.classList.remove('hero-name-expanded'), options);
    heroHoverStates.set(hero, { title, controller });
  }

  function enhanceSpatialHeroElement(hero) {
    const stage = hero.querySelector('.hero-stage');
    const mark = hero.querySelector('.hero-stage > .hero-mark');
    const title = hero.querySelector('.hero-stage > h1:not(.hero-lens-title)');
    if (!stage || !mark || !title) return;
    enhanceHeroHover(hero, title);

    hero.classList.remove('hero-magnetic', 'is-magnetic-active');
    hero.classList.add('hero-spatial');
    stage.querySelectorAll(':scope > .hero-lens-title, :scope > .hero-echo-layer, :scope > .hero-field-meta')
      .forEach((element) => element.remove());

    let spatialAsterisk = stage.querySelector(':scope > .hero-asterisk-3d');
    if (!spatialAsterisk) {
      heroRenderers.get(hero)?.destroy();
      spatialAsterisk = document.createElement('button');
      spatialAsterisk.type = 'button';
      spatialAsterisk.className = 'hero-asterisk-3d';

      const canvas = document.createElement('canvas');
      canvas.className = 'hero-asterisk-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      spatialAsterisk.append(canvas);
      stage.insertBefore(spatialAsterisk, mark);
      const renderer = createAsteriskRenderer(canvas, hero);
      if (!renderer) {
        spatialAsterisk.remove();
        return;
      }
      heroRenderers.set(hero, renderer);
    } else if (spatialAsterisk.nextElementSibling !== mark) {
      stage.insertBefore(spatialAsterisk, mark);
    }

    spatialAsterisk.setAttribute('aria-label', document.documentElement.lang.startsWith('en')
      ? 'Spin the asterisk' : 'Girar o asterisco');

    hero.classList.add('has-spatial-asterisk');
    hero.dataset.spatialHero = 'true';
  }

  function enhanceSpatialHero(root = document) {
    if (root.matches?.('.hero')) enhanceSpatialHeroElement(root);
    root.querySelectorAll?.('.hero').forEach(enhanceSpatialHeroElement);
  }

  function buildHorizontalArchive() {
    const work = document.querySelector('.work');
    const grid = work?.querySelector('.project-grid');
    if (!work || !grid) return;

    const existingControls = work.querySelector('.project-carousel-controls');
    if (grid.closest('.work-horizontal-shell')) {
      const english = document.documentElement.lang.startsWith('en');
      existingControls?.setAttribute('aria-label', english ? 'Project navigation' : 'Navegação dos projetos');
      const buttons = existingControls?.querySelectorAll('button');
      if (buttons?.length === 2) {
        buttons[0].setAttribute('aria-label', english ? 'Previous projects' : 'Projetos anteriores');
        buttons[1].setAttribute('aria-label', english ? 'Next projects' : 'Próximos projetos');
      }
      return;
    }

    const projects = Array.from(grid.querySelectorAll(':scope > .project'));
    if (!projects.length) return;

    const shell = document.createElement('div');
    shell.className = 'work-horizontal-shell';

    const sticky = document.createElement('div');
    sticky.className = 'work-horizontal-sticky';

    const english = document.documentElement.lang.startsWith('en');
    const controls = document.createElement('div');
    controls.className = 'project-carousel-controls';
    controls.setAttribute('aria-label', english ? 'Project navigation' : 'Navegação dos projetos');

    const previous = document.createElement('button');
    previous.type = 'button';
    previous.className = 'project-carousel-button project-carousel-previous';
    previous.setAttribute('aria-label', english ? 'Previous projects' : 'Projetos anteriores');
    previous.textContent = '←';

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'project-carousel-button project-carousel-next';
    next.setAttribute('aria-label', english ? 'Next projects' : 'Próximos projetos');
    next.textContent = '→';

    controls.append(previous, next);

    projects.forEach((project, index) => {
      project.id = `projeto-${String(index + 1).padStart(2, '0')}`;
      project.dataset.archiveIndex = String(index);
      project.classList.add('is-in-view');
    });

    grid.before(shell);
    sticky.append(grid);
    shell.append(sticky, controls);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const updateControls = () => {
      frame = 0;
      if (!shell.isConnected) return;
      const maximum = Math.max(0, grid.scrollWidth - grid.clientWidth);
      previous.disabled = grid.scrollLeft <= 2;
      next.disabled = grid.scrollLeft >= maximum - 2;
    };

    const requestControlsUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateControls);
    };

    const move = (direction) => {
      const firstProject = projects[0];
      const styles = getComputedStyle(grid);
      const gap = parseFloat(styles.columnGap || styles.gap) || 0;
      const distance = (firstProject?.getBoundingClientRect().width || grid.clientWidth) + gap;
      grid.scrollBy({
        left: direction * distance,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    };

    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    grid.addEventListener('scroll', requestControlsUpdate, { passive: true });
    window.addEventListener('resize', requestControlsUpdate, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(requestControlsUpdate).observe(grid);
    window.requestAnimationFrame(updateControls);
    window.setTimeout(updateControls, 600);
  }

  const observer = new MutationObserver((records) => {
    const changedHeroes = new Set();
    const changedAbout = new Set();
    const changedExperience = new Set();
    const changedEducation = new Set();
    for (const record of records) {
      const mutationElement = record.target instanceof Element
        ? record.target
        : record.target.parentElement;
      if (mutationElement) {
        const hero = mutationElement.closest('.hero');
        if (hero) changedHeroes.add(hero);
        const about = mutationElement.closest('.about-grid');
        if (about) changedAbout.add(about);
        const experience = mutationElement.closest('.experience');
        if (experience) changedExperience.add(experience);
        const education = mutationElement.closest('.skills');
        if (education) changedEducation.add(education);
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('img[src^="/projects/"]')) enhanceImage(node);
        enhanceImages(node);
        enhanceProjects(node);
        enhanceAbout(node);
        enhanceExperience(node);
        enhanceContact(node);
        enhanceFooterSignature();
        enhanceEducation(node);
        enhanceSpatialHero(node);
        enhanceLinkArrows(node);
        buildHorizontalArchive();
      }
    }
    simplifyProfile();
    enhanceProjects();
    enhanceSiteNarrative();
    enhanceLinkArrows();
    enhanceRenderTiles();
    syncPageIsolation();
    changedHeroes.forEach((hero) => {
      if (hero.isConnected) enhanceSpatialHeroElement(hero);
      else heroRenderers.get(hero)?.destroy();
    });
    changedAbout.forEach((grid) => {
      if (grid.isConnected) enhanceAboutGrid(grid);
    });
    changedExperience.forEach((section) => {
      if (section.isConnected) enhanceExperience(section);
    });
    changedEducation.forEach((section) => {
      if (section.isConnected) enhanceEducationSection(section);
    });
  });

  // High-resolution renders: loops play only while visible, and each tile opens
  // the original film (4K on desktop, 1080p on phones) in a full-screen dialog.
  const renderMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderVisibility = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting && !renderMotionQuery.matches && !document.querySelector('.render-view')) {
        target.muted = true;
        target.play().catch(() => {});
      } else target.pause();
    });
  }, { threshold: 0.15 });

  function enhanceRenderTiles() {
    document.querySelectorAll('.render-tile video:not([data-render-ready])').forEach((video) => {
      video.dataset.renderReady = 'true';
      renderVisibility.observe(video);
    });
  }

  function openRender(tile) {
    const english = document.documentElement.lang.startsWith('en');
    const dialog = document.createElement('dialog');
    dialog.className = 'render-view';
    dialog.setAttribute('aria-label', tile.getAttribute('aria-label') || 'Render 3D');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'render-view-close';
    close.textContent = english ? 'Close' : 'Fechar';
    const film = document.createElement('video');
    film.src = `${tile.dataset.render}-${window.innerWidth > 760 ? '4k' : '1080'}.mp4`;
    film.poster = `${tile.dataset.render}.webp`;
    film.controls = true;
    film.muted = true;
    film.playsInline = true;
    film.setAttribute('playsinline', '');
    dialog.append(close, film);
    document.body.append(dialog);

    const loops = [...document.querySelectorAll('.render-tile video')];
    loops.forEach((video) => video.pause());
    // The project popup also listens for Escape, Tab and arrows; keep those keys here.
    const onKey = (event) => {
      if (!['Escape', 'Tab', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.stopImmediatePropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        dialog.close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      window.removeEventListener('keydown', onKey, true);
      film.pause();
      film.removeAttribute('src');
      film.load();
      dialog.remove();
      // Observing again reports the current visibility, which resumes the loops.
      loops.filter((video) => video.isConnected).forEach((video) => {
        renderVisibility.unobserve(video);
        renderVisibility.observe(video);
      });
      if (tile.isConnected) tile.focus({ preventScroll: true });
    });
    dialog.showModal();
    if (!renderMotionQuery.matches) film.play().catch(() => {});
  }

  document.addEventListener('click', (event) => {
    const tile = event.target instanceof Element && event.target.closest('.render-tile');
    if (tile) openRender(tile);
  });

  // Let React finish hydrating the static document before adding the
  // progressive visual and interaction layers. Mutating the archive sooner
  // forces React to recover from a mismatched tree and can drop event handlers.
  window.setTimeout(() => {
    simplifyProfile();
    enhanceImages();
    enhanceProjects();
    enhanceAbout();
    enhanceExperience();
    enhanceContact();
    enhanceFooterSignature();
    enhanceEducation();
    enhanceSpatialHero();
    enhanceSiteNarrative();
    enhanceLinkArrows();
    buildHorizontalArchive();
    syncPageIsolation();
    observer.observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    void revealEnhancedSite();
  }, 550);
})();
