/* Keep the original practice list; enhance it with one reversible stack view. */
(() => {
  'use strict';
  const stack = [
    ["Frontend engineering", 'React · TypeScript · Tailwind CSS'],
    ["Interaction & graphics", 'DOM / SVG · WebGL2 · Oklab'],
    ["Backend engineering", 'Python · Django · DRF · Node.js'],
    ["Agent engineering", 'Pi SDK · OpenClaw · MCP'],
    ["Async scheduling", "PostgreSQL Skip-Locked · Celery · Redis · Lease state machines"],
    ["Data & storage", 'PostgreSQL · SQLite (WAL/FTS5) · NumPy · S3 / OSS'],
    ["Models & experiments", "LoRA · SFT · Structured evaluation"],
    ["Deployment & delivery", 'Docker Compose · Nginx · Git'],
  ];
  function syncRecords() {
    let page;
    try { page = JSON.parse(document.getElementById('cms-page-seed')?.textContent || '{}'); } catch { return; }
    if (!page.homePracticeRecords) return;
    document.querySelectorAll('#awards [data-framer-name="Item"]').forEach(row => {
      const record = page.homePracticeRecords.find(item => row.matches(item.selector));
      if (!record) {
        if (!row.hidden) row.hidden = true;
        return;
      }
      const cells = row.querySelectorAll('p,h5');
      if (cells.length !== record.keys.length) return;
      record.keys.forEach((key, index) => {
        const cell = cells[index];
        if (cell.dataset.cmsTextKey === key) return;
        cell.dataset.cmsTextKey = key;
        const value = page.texts[key]?.value;
        const target = cell.querySelector('strong') || cell;
        if (value && target.textContent !== value) target.textContent = value;
      });
    });
  }
  let view = 'practice';
  let mounted;
  let pending = false;

  function select(next, announce = false) {
    if (!mounted) return;
    view = next;
    const isStack = next === 'stack';
    const { root, list, panel, title, lines, control, label, status, intro, mobileIntro } = mounted;
    root.dataset.homePracticeView = next;
    list.inert = isStack;
    list.setAttribute('aria-hidden', String(isStack));
    panel.inert = !isStack;
    panel.setAttribute('aria-hidden', String(!isStack));
    title.setAttribute('aria-hidden', String(!isStack));
    lines.forEach(line => line.setAttribute('aria-hidden', String(isStack)));
    control.setAttribute('aria-expanded', String(isStack));
    control.setAttribute('aria-label', isStack ? "Switch back to project notes" : "Switch to the technology stack");
    label.textContent = isStack ? "My practice" : "My stack";
    mobileIntro.textContent = isStack ? "An end-to-end toolkit spanning browser graphics, reliable full-stack systems, agents and lightweight model fine-tuning." : "Core systems, model experiments and their current status.";
    intro?.setAttribute('aria-hidden', String(isStack));
    if (announce) status.textContent = isStack ? "Technology stack selected. Eight areas of practice." : "Project notes selected.";
  }

  function mount() {
    pending = false;
    syncRecords();
    const root = document.getElementById('awards');
    const headline = root?.querySelector(':scope > [data-framer-name="Headline"]');
    const layout = headline?.querySelector('[data-framer-name="Headline Container"]');
    const stage = layout?.querySelector('[data-framer-name="Title Container"]');
    const list = root?.querySelector(':scope > [data-framer-name="List"]');
    const introLayout = layout?.querySelector('[data-framer-name="Text & Button Container"]');
    if (!root || !layout || !stage || !list) return;
    if (mounted?.root === root && mounted.list === list && mounted.stage === stage
      && mounted.introLayout === introLayout
      && (!introLayout || (mounted.intro?.isConnected && mounted.description?.isConnected))
      && [mounted.panel, mounted.control, mounted.title, mounted.mobileIntro, ...mounted.lines].every(node => node.isConnected)) return;

    root.querySelectorAll('[data-home-practice-owned]').forEach(node => node.remove());
    const lines = Array.from(stage.children);
    const example = stage.querySelector('h2');
    if (!example || !lines.length) return;
    stage.dataset.homePracticeHeadingStage = '';
    layout.dataset.homePracticeHeadingLayout = '';
    lines.forEach(line => { line.dataset.homePracticeNativeTitle = ''; });
    list.dataset.homePracticePanel = '';
    list.setAttribute('role', 'region');
    list.setAttribute('aria-label', "My practice");

    const owned = (tag, className) => {
      const node = document.createElement(tag);
      node.className = className;
      node.dataset.homePracticeOwned = '';
      return node;
    };
    const title = owned('div', 'home-stack-title');
    title.id = 'home-tech-stack-heading';
    ["My", "Technology stack"].forEach(text => {
      const heading = document.createElement('h2');
      heading.className = example.className;
      heading.textContent = text;
      title.append(heading);
    });
    stage.append(title);

    const control = owned('button', 'home-practice-switch');
    control.type = 'button';
    control.setAttribute('aria-controls', 'home-tech-stack-panel');
    const label = document.createElement('span');
    control.append(label);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 20V4m-7 7 7-7 7 7');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.4');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    control.append(svg);
    stage.insertAdjacentElement('afterend', control);
    control.addEventListener('click', () => select(view === 'stack' ? 'practice' : 'stack', true));
    const mobileIntro = owned('p', 'home-practice-mobile-intro');
    control.insertAdjacentElement('afterend', mobileIntro);

    const intro = introLayout?.firstElementChild;
    let description;
    if (introLayout && intro) {
      introLayout.dataset.homePracticeIntroLayout = '';
      intro.dataset.homePracticeNativeIntro = '';
      description = owned('p', 'home-stack-intro');
      description.textContent = "An end-to-end toolkit spanning browser graphics, reliable full-stack systems, agents and lightweight model fine-tuning.";
      introLayout.prepend(description);
    }

    const panel = owned('section', 'home-stack-panel');
    panel.id = 'home-tech-stack-panel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', title.id);
    for (const [category, tools] of stack) {
      const row = document.createElement('article');
      row.className = 'home-stack-row';
      const heading = document.createElement('h3');
      heading.textContent = category;
      const content = document.createElement('p');
      content.textContent = tools;
      row.append(heading, content);
      panel.append(row);
    }
    root.append(panel);
    const status = owned('span', 'home-practice-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    root.append(status);
    mounted = { root, list, stage, panel, title, lines, control, label, status, intro, introLayout, description, mobileIntro };
    select(view);
    root.dataset.homePracticeReady = '';
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(mount);
  }
  mount();
  // Framer can replace responsive nodes during hydration or a breakpoint change.
  new MutationObserver(() => {
    syncRecords();
    if (!mounted || !mounted.panel.isConnected || !mounted.control.isConnected
      || !mounted.stage.isConnected || !mounted.mobileIntro.isConnected || !mounted.lines.every(node => node.isConnected)
      || (mounted.introLayout && (!mounted.introLayout.isConnected
        || !mounted.intro?.isConnected || !mounted.description?.isConnected))) schedule();
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule, { passive: true });
})();
