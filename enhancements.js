/* =========================================================================
   StayPilot Enhancement Layer — Non-destructive Motion & Paid Tier Value UI
   Safely augments the existing compiled React bundle without rebuilding it.
   ========================================================================= */
(function () {
  'use strict';

  // ---------- Saved Display Mode (Auto / Mobile / Computer) ----------
  const VIEW_MODE_KEY = 'staypilot_view_mode_v1';
  const VALID_MODES = ['auto', 'mobile', 'computer'];

  function readViewMode() {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved && VALID_MODES.includes(saved)) return saved;
    } catch {}
    return 'auto';
  }

  function applyViewModeAttr(mode) {
    const html = document.documentElement;
    if (mode === 'mobile' || mode === 'computer') {
      html.setAttribute('data-sp-layout', mode);
    } else {
      html.removeAttribute('data-sp-layout');
    }
  }

  applyViewModeAttr(readViewMode());

  // ---------- Handle Email Confirmation / Recovery Callback ----------
  let pendingToast = null;
  (function handleAuthCallback() {
    try {
      const rawHash = window.location.hash || '';
      if (rawHash.includes('access_token=') || rawHash.includes('error_description=')) {
        const queryPart = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
        const params = new URLSearchParams(queryPart);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const type = params.get('type') || '';
        const errDesc = params.get('error_description');

        if (accessToken) {
          localStorage.setItem('staypilot_token', accessToken);
          if (refreshToken) {
            localStorage.setItem('staypilot_refresh_token', refreshToken);
          }
          const nextHash = type === 'recovery' ? '#/reset-password' : '#/dashboard';
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + nextHash
          );
          pendingToast =
            type === 'recovery'
              ? 'Verification complete. You can now set a new password.'
              : 'Email confirmed! Welcome to StayPilot.';
        } else if (errDesc) {
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + '#/login'
          );
          pendingToast = errDesc;
        }
      }
    } catch {}
  })();

  function showPendingToast() {
    if (!pendingToast) return;
    const msg = pendingToast;
    pendingToast = null;
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:82px;right:20px;z-index:10001;padding:12px 18px;border-radius:10px;background:#0b192c;color:#ffffff;border:1px solid rgba(45,212,191,0.55);font-size:13px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);transition:opacity 300ms ease,transform 300ms ease;';
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 320);
    }, 5000);
  }

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Global Progress Bars ----------
  let scrollBar = null;
  let routeBar = null;

  function ensureBars() {
    if (!scrollBar) {
      scrollBar = document.createElement('div');
      scrollBar.id = 'sp-scroll-bar';
      document.body.appendChild(scrollBar);
    }
    if (!routeBar) {
      routeBar = document.createElement('div');
      routeBar.id = 'sp-route-progress';
      document.body.appendChild(routeBar);
    }
  }

  function updateScrollBar() {
    if (!scrollBar) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    scrollBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  function pulseRouteBar() {
    if (!routeBar || prefersReducedMotion) return;
    routeBar.classList.remove('is-active');
    void routeBar.offsetWidth;
    routeBar.classList.add('is-active');
  }

  // ---------- Scroll Reveal Observer ----------
  const revealed = new WeakSet();
  let revealObserver = null;

  function getRevealObserver() {
    if (revealObserver) return revealObserver;
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion) {
      return null;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    return revealObserver;
  }

  function markReveal(el, delayMs) {
    if (!el || revealed.has(el)) return;
    revealed.add(el);
    el.classList.add('sp-reveal');
    if (delayMs > 0) {
      el.style.setProperty('--sp-delay', `${Math.min(delayMs, 420)}ms`);
    }
    const obs = getRevealObserver();
    if (!obs) {
      el.classList.add('is-visible');
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      requestAnimationFrame(() => el.classList.add('is-visible'));
    } else {
      obs.observe(el);
    }
    // Safety fallback so nothing can ever remain hidden
    setTimeout(() => el.classList.add('is-visible'), 900);
  }

  // ---------- Card Hover Enhancement (cursor tracking removed) ----------
  const spotlightBound = new WeakSet();
  function bindSpotlight(el) {
    if (!el || spotlightBound.has(el)) return;
    spotlightBound.add(el);
    el.classList.add('sp-spotlight');
  }

  // ---------- Button Shine Sweep ----------
  function enhanceButtons(root) {
    const btns = root.querySelectorAll('a, button');
    for (const btn of btns) {
      if (btn.dataset.spShine) continue;
      const cls = btn.className || '';
      if (
        typeof cls === 'string' &&
        (cls.includes('bg-teal-600') ||
          cls.includes('bg-teal-500') ||
          cls.includes('bg-[#0b192c]'))
      ) {
        btn.classList.add('sp-btn-shine');
        btn.dataset.spShine = '1';
      }
    }
  }

  // ---------- Hero Ambient Overlay ----------
  let lastHeroNode = null;
  function enhanceHero() {
    const hero = document.querySelector('#root section.relative.overflow-hidden');
    if (!hero || hero.dataset.spHero) return;
    hero.dataset.spHero = '1';
    hero.classList.add('sp-hero-enhanced');
    lastHeroNode = hero;

    const grid = document.createElement('div');
    grid.className = 'sp-hero-grid-overlay';
    grid.dataset.spInjected = '1';

    const orb1 = document.createElement('div');
    orb1.className = 'sp-hero-orb sp-hero-orb--one';
    orb1.dataset.spInjected = '1';

    const orb2 = document.createElement('div');
    orb2.className = 'sp-hero-orb sp-hero-orb--two';
    orb2.dataset.spInjected = '1';

    hero.insertBefore(orb2, hero.firstChild);
    hero.insertBefore(orb1, hero.firstChild);
    hero.insertBefore(grid, hero.firstChild);
    if (!prefersReducedMotion && typeof mountHeroNeuralCanvas === 'function') {
      mountHeroNeuralCanvas(hero);
    }
  }

  function updateHeroParallax() {
    if (!lastHeroNode || !document.contains(lastHeroNode) || prefersReducedMotion) {
      return;
    }
    const y = window.scrollY;
    if (y > 900) return;
    const orb1 = lastHeroNode.querySelector('.sp-hero-orb--one');
    const orb2 = lastHeroNode.querySelector('.sp-hero-orb--two');
    if (orb1) orb1.style.transform = `translate3d(0, ${(y * 0.16).toFixed(1)}px, 0)`;
    if (orb2) orb2.style.transform = `translate3d(0, ${(-y * 0.1).toFixed(1)}px, 0)`;
  }

  // ---------- Paid Tier Highlight Copy ----------
  const HIGHLIGHT_RE =
    /(\b500 monthly AI|\b5,000 monthly AI|0%-?commission|2[×x] capacity|unlimited rooms|two-way ota|99\.95%|15-min|4-hr|4-hour|sso|white-label|rate-parity|night audit|smart-lock)/i;

  function addRibbon(card, type, text) {
    if (card.querySelector('.sp-tier-ribbon')) return;
    const ribbon = document.createElement('div');
    ribbon.className = `sp-tier-ribbon sp-tier-ribbon--${type}`;
    ribbon.dataset.spInjected = '1';
    ribbon.textContent = text;
    card.appendChild(ribbon);
  }

  function getElementText(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function getCardTitle(card) {
    if (!card || !card.querySelector) return '';
    const heading = card.querySelector('h2, h3, h4, .text-sm.font-semibold');
    if (heading) return getElementText(heading).toLowerCase();
    const firstEl = card.firstElementChild;
    return firstEl ? getElementText(firstEl).toLowerCase() : '';
  }

  function isCurrentPlanCard(card) {
    if (!card || !card.querySelectorAll) return false;
    const buttons = card.querySelectorAll('button');
    for (const btn of buttons) {
      if (/^active plan$/i.test(getElementText(btn))) return true;
    }
    const nodes = card.querySelectorAll('span, div');
    for (const node of nodes) {
      if (node.children && node.children.length > 0) continue;
      if (/^(current plan|active plan)$/i.test(getElementText(node))) return true;
    }
    return false;
  }

  function isBasePricingGrid(grid) {
    if (!grid || !grid.children) return false;
    const found = new Set();
    for (const child of Array.from(grid.children)) {
      if (child.nodeType !== 1) continue;
      const tier = classifyPricingCard(child);
      if (tier) found.add(tier);
    }
    return found.has('starter') && found.has('professional') && found.has('enterprise');
  }

  function classifyPricingCard(card) {
    if (!card) return null;
    const title = getCardTitle(card);
    if (title === 'enterprise') return 'enterprise';
    if (title === 'professional') return 'professional';
    if (title === 'starter') return 'starter';

    // Fallback when heading structure differs (e.g., concatenated textContent)
    const text = (card.innerText || card.textContent || '').trim();
    if (!text) return null;
    if (/Enterprise/i.test(title || text) && /\$101|₹8,499|₹6,799|\$81/.test(text)) {
      return 'enterprise';
    }
    if (/Professional/i.test(title || text) && /\$19|₹999|₹799|\$15/.test(text)) {
      return 'professional';
    }
    if (/Starter/i.test(title || text) && /Free/i.test(text)) {
      return 'starter';
    }
    return null;
  }

  // ---------- Interactive ROI & Comparison Drawer ----------
  const COMPARE_ROWS = [
    ['Properties & Staff', '1 prop / 4 staff', '10 props / 100 staff (2×)', 'Unlimited', 'Unlimited + group P&L', 'Unlimited + multi-entity'],
    ['Rooms & Beds', 'Up to 10 rooms', 'Unlimited (0 fees)', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Monthly AI Credits', '—', '500 credits / mo', '5,000 credits / mo', '25,000 credits / mo', '100,000 credits / mo'],
    ['AI Copilot Engine', 'Locked', 'Fast (3 core tools)', 'Deep (6 tools + reports)', 'Deep Priority + Cohorts', 'Boardroom Governance'],
    ['Executive Statistics', 'Basic summary', 'Core ADR/RevPAR/Mix', '+ GOPPAR, Ops & Bench', '+ 30/60/90d Forecast', '+ Health Index & Anomalies'],
    ['OTA Channel Sync', 'Manual only', 'Two-way (5 major OTAs)', 'Two-way + rate parity', 'Auto parity auditor', 'Custom global channels'],
    ['Direct Booking Engine', 'Basic page', '0% commission + upsells', 'White-label & domain', 'Multi-brand engine', 'Native white-label app'],
    ['Reports & Exports', 'Basic view', 'Executive CSV/PDF', 'Night audit & CSV', 'Group P&L + cohorts', 'Boardroom .md + .csv packs'],
    ['API & Integrations', '—', 'Webhooks ready', 'Full REST API & PMS', 'ERP sync + cluster', 'Private isolated tenant'],
    ['Security & Compliance', 'Standard', 'Role controls', 'SSO/SAML 2.0 & SOC-2', 'Multi-region RBAC', 'SOC-2 packs + residency'],
    ['Support SLA', 'Community', '4-hr email & live chat', '24/7 (15-min SLA)', 'Dedicated mgr (10-min)', 'War-room (5-min 24/7)'],
  ];

  function buildRoiDrawer(isBilling) {
    const shell = document.createElement('div');
    shell.className = `sp-roi-shell${isBilling ? ' sp-roi-shell--billing' : ''}`;
    shell.dataset.spInjected = '1';
    shell.dataset.spRoi = isBilling ? 'billing' : 'landing';

    const rowsHtml = COMPARE_ROWS.map(
      ([label, free, pro, ent, scale, sov]) =>
        `<tr>
          <td><strong>${label}</strong></td>
          <td>${free}</td>
          <td class="is-pro-col">${pro}</td>
          <td class="is-ent-col">${ent}</td>
          <td class="is-pro-col">${scale}</td>
          <td class="is-ent-col">${sov}</td>
        </tr>`
    ).join('');

    shell.innerHTML = `
      <div class="sp-roi-bar">
        <div class="sp-roi-meta">
          <span class="sp-roi-dot" aria-hidden="true"></span>
          <div>
            <div class="sp-roi-title">5 plans from Free up to Global Sovereign ($1,999/mo) with scaling AI &amp; Executive Statistics</div>
            <div class="sp-roi-sub">Compare Professional, Enterprise, Chain Scale &amp; Global Sovereign capabilities side-by-side.</div>
          </div>
        </div>
        <button type="button" class="sp-roi-toggle" aria-expanded="false">
          <span>ROI Estimator &amp; Full Comparison</span>
          <span class="sp-roi-toggle-arrow" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="sp-roi-panel" aria-hidden="true">
        <div class="sp-roi-panel-inner">
          <div class="sp-roi-content">
            <div class="sp-roi-calc">
              <div>
                <div class="sp-roi-label">
                  <span>Your room / unit count</span>
                  <strong data-sp-rooms-val>16 rooms</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rooms type="range" min="5" max="100" step="1" value="16" />
              </div>
              <div>
                <div class="sp-roi-label">
                  <span>Avg. nightly rate (USD)</span>
                  <strong data-sp-rate-val>$85 / night</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rate type="range" min="35" max="350" step="5" value="85" />
              </div>
              <div class="sp-roi-result">
                <div class="sp-roi-result-kicker">Est. Monthly Uplift</div>
                <div class="sp-roi-result-num" data-sp-uplift>+$2,140/mo</div>
                <div class="sp-roi-result-note" data-sp-roi-note>~112× Professional plan ($19/mo)</div>
              </div>
            </div>
            <div class="sp-compare-wrap">
              <table class="sp-compare-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Starter (Free)</th>
                    <th class="is-pro-col">Professional ($19/mo)</th>
                    <th class="is-ent-col">Enterprise ($101/mo)</th>
                    <th class="is-pro-col">Chain Scale ($599/mo)</th>
                    <th class="is-ent-col">Global Sovereign ($1,999/mo)</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div class="sp-roi-disclaimer">
              Illustrative estimate assuming ~60% occupancy, +5% smart-pricing lift, and 15% of bookings shifted from 15%-commission OTAs to your 0%-commission direct booking engine. Actual results vary by property and market.
            </div>
          </div>
        </div>
      </div>
    `;

    const toggleBtn = shell.querySelector('.sp-roi-toggle');
    const panel = shell.querySelector('.sp-roi-panel');
    const roomsInput = shell.querySelector('[data-sp-rooms]');
    const rateInput = shell.querySelector('[data-sp-rate]');
    const roomsVal = shell.querySelector('[data-sp-rooms-val]');
    const rateVal = shell.querySelector('[data-sp-rate-val]');
    const upliftEl = shell.querySelector('[data-sp-uplift]');
    const noteEl = shell.querySelector('[data-sp-roi-note]');

    function recalc() {
      const rooms = Number(roomsInput.value);
      const rate = Number(rateInput.value);
      roomsVal.textContent = `${rooms} rooms`;
      rateVal.textContent = `$${rate} / night`;

      const monthlyGross = rooms * rate * 30 * 0.6;
      const pricingLift = monthlyGross * 0.05;
      const otaSavings = monthlyGross * 0.15 * 0.15;
      const total = Math.round(pricingLift + otaSavings);
      const fmt = total.toLocaleString('en-US');

      upliftEl.textContent = `+$${fmt}/mo`;
      if (rooms >= 35) {
        const mult = Math.max(1, Math.round(total / 101));
        noteEl.textContent = `~${mult}× Enterprise plan ($101/mo) · ideal for portfolios`;
      } else {
        const mult = Math.max(1, Math.round(total / 19));
        noteEl.textContent = `~${mult}× Professional plan ($19/mo)`;
      }
    }

    recalc();
    roomsInput.addEventListener('input', recalc);
    rateInput.addEventListener('input', recalc);

    toggleBtn.addEventListener('click', () => {
      const open = shell.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    });

    return shell;
  }

  function isBillingRoute() {
    return `${window.location.hash || ''} ${window.location.pathname || ''}`.toLowerCase().includes('/billing');
  }

  function enhancePricingGrids() {
    const isBilling = isBillingRoute();
    const seenGrids = new Set();
    const candidateGrids = Array.from(document.querySelectorAll('#root .grid.md\\:grid-cols-3'));
    if (isBilling) {
      document.querySelectorAll('#root main .grid').forEach((g) => {
        if (g.closest('[data-sp-injected="1"]')) return;
        if (isBasePricingGrid(g)) {
          candidateGrids.push(g);
        }
      });
    }

    candidateGrids.forEach((grid) => {
      if (seenGrids.has(grid)) return;
      seenGrids.add(grid);
      const cards = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (cards.length < 3) return;

      let matched = 0;
      let detectedActiveBasePlan = null;
      cards.forEach((card, idx) => {
        const tier = classifyPricingCard(card);
        if (!tier) return;
        matched++;
        card.classList.add('sp-tier-card');
        card.dataset.spPricingCard = '1';
        bindSpotlight(card);
        if (!isBilling) {
          markReveal(card, idx * 90);
        } else {
          card.classList.remove('sp-reveal');
          card.classList.add('is-visible');
          card.style.opacity = '';
          card.style.transform = '';
        }

        if (tier === 'professional') {
          card.classList.add('sp-tier-pro');
          addRibbon(card, 'pro', '★ Most Popular · Best Value');
        } else if (tier === 'enterprise') {
          card.classList.add('sp-tier-ent');
          addRibbon(card, 'ent', '◆ All-Inclusive · Unlimited');
        } else {
          card.classList.add('sp-tier-free');
          addRibbon(card, 'free', 'Free Forever');
        }

        if (isBilling && isCurrentPlanCard(card)) {
          detectedActiveBasePlan = tier;
        }

        const items = card.querySelectorAll('li span');
        items.forEach((span) => {
          if (HIGHLIGHT_RE.test(span.textContent || '')) {
            span.classList.add('sp-feat-highlight');
          }
        });
      });

      const isBillingPricingGrid = isBilling && isBasePricingGrid(grid);

      if (matched >= 2 || isBillingPricingGrid) {
        const key = isBilling ? 'billing' : 'landing';
        const parent = grid.parentElement;
        if (!parent) return;

        let prem = parent.querySelector(`[data-sp-premium="${key}"]`);
        if (!prem) {
          prem = buildPremiumPlansSection(isBilling);
          grid.insertAdjacentElement('afterend', prem);
          if (!isBilling) {
            markReveal(prem, 140);
          } else {
            prem.classList.remove('sp-reveal');
            prem.classList.add('is-visible');
          }
        } else if (isBilling) {
          prem.hidden = false;
          prem.classList.remove('sp-reveal');
          prem.classList.add('is-visible');
          prem.style.opacity = '';
          prem.style.display = '';
        }

        let drawer = parent.querySelector(`[data-sp-roi="${key}"]`);
        if (!drawer) {
          const anchor = parent.querySelector(`[data-sp-premium="${key}"]`) || grid;
          drawer = buildRoiDrawer(isBilling);
          anchor.insertAdjacentElement('afterend', drawer);
          if (!isBilling) {
            markReveal(drawer, 190);
          } else {
            drawer.classList.remove('sp-reveal');
            drawer.classList.add('is-visible');
          }
        } else if (isBilling) {
          drawer.hidden = false;
          drawer.classList.remove('sp-reveal');
          drawer.classList.add('is-visible');
        }

        if (detectedActiveBasePlan) {
          if (detectedActiveBasePlan === 'professional' || detectedActiveBasePlan === 'enterprise') {
            applyDetectedPlanFallback(detectedActiveBasePlan);
            if (aiState.lastBadgePlan !== detectedActiveBasePlan) {
              updateAiTriggerBadge(detectedActiveBasePlan);
            }
            syncPremiumPlanCards(detectedActiveBasePlan);
          } else if (
            !aiState.lastBadgePlan ||
            aiState.lastBadgePlan === 'starter'
          ) {
            updateAiTriggerBadge('starter');
            syncPremiumPlanCards('starter');
          } else {
            syncPremiumPlanCards(aiState.lastBadgePlan);
          }
        } else if (aiState.lastBadgePlan) {
          syncPremiumPlanCards(aiState.lastBadgePlan);
        }
      }
    });
  }

  // ---------- Reveal Sections & Cards Across the App ----------
  function enhanceGeneralCards() {
    const isBilling = isBillingRoute();
    const sections = document.querySelectorAll('#root section');
    sections.forEach((sec, idx) => {
      if (idx === 0) return;
      const headings = sec.querySelectorAll('h2, h3');
      headings.forEach((h, hi) => markReveal(h, hi * 50));
    });

    const cardGrids = document.querySelectorAll('#root .grid');
    cardGrids.forEach((grid) => {
      if (grid.closest('[data-sp-injected="1"]')) return;
      if (isBilling && grid.classList.contains('md:grid-cols-3')) return;
      const children = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (children.length < 2 || children.length > 12) return;
      children.forEach((card, i) => {
        if (card.dataset && (card.dataset.spPricingCard === '1' || card.dataset.spInjected === '1')) return;
        const cls = typeof card.className === 'string' ? card.className : '';
        if (cls.includes('rounded-') && (cls.includes('border') || cls.includes('shadow'))) {
          bindSpotlight(card);
          if (!isBilling) {
            markReveal(card, i * 65);
          } else {
            card.classList.remove('sp-reveal');
            card.classList.add('is-visible');
            card.style.opacity = '';
          }
        }
      });
    });
  }

  // ---------- Cleanup Injected Nodes on Route Change ----------
  function cleanupInjected() {
    document.querySelectorAll('[data-sp-injected="1"]').forEach((node) => {
      node.remove();
    });
    document.querySelectorAll('[data-sp-hero]').forEach((node) => {
      delete node.dataset.spHero;
    });
  }

  let routeEnterTimer = null;
  function applyRouteEntrance() {
    pulseRouteBar();
    const target =
      document.querySelector('#root main') ||
      document.querySelector('#root > div');
    if (target && !prefersReducedMotion) {
      if (routeEnterTimer) clearTimeout(routeEnterTimer);
      target.classList.remove('sp-route-enter');
      void target.offsetWidth;
      target.classList.add('sp-route-enter');
      const cleanup = () => {
        target.classList.remove('sp-route-enter');
        target.removeEventListener('animationend', cleanup);
        if (routeEnterTimer) {
          clearTimeout(routeEnterTimer);
          routeEnterTimer = null;
        }
      };
      target.addEventListener('animationend', cleanup, { once: true });
      routeEnterTimer = setTimeout(cleanup, 520);
    }
  }

  function closeTopModal() {
    const modals = document.querySelectorAll('#root .fixed.inset-0.z-50.items-center.justify-center');
    if (!modals.length) return false;
    const top = modals[modals.length - 1];
    const closeBtn = top.querySelector(':scope > div > div:first-child button');
    if (closeBtn) {
      closeBtn.click();
      return true;
    }
    return false;
  }

  function bindModalDismiss() {
    document.addEventListener('click', (ev) => {
      const target = ev.target;
      if (
        target &&
        target.nodeType === 1 &&
        target.matches('#root .fixed.inset-0.z-50.items-center.justify-center')
      ) {
        const closeBtn = target.querySelector(':scope > div > div:first-child button');
        if (closeBtn) closeBtn.click();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      const aiDrawer = document.querySelector('.sp-ai-backdrop');
      if (aiDrawer) {
        aiDrawer.remove();
        return;
      }
      const overlay = document.querySelector('.sp-cam-backdrop, .sp-lightbox-backdrop');
      if (overlay) {
        const btn = overlay.querySelector('[data-sp-cam-close], [data-sp-lb-close]');
        if (btn) btn.click();
        return;
      }
      closeTopModal();
    });
  }

  // ---------- Guest ID Document Store (Upload + Live Camera Capture) ----------
  const DOCS_KEY = 'staypilot_guest_docs_v1';
  const MAX_PDF_BYTES = 1.5 * 1024 * 1024;
  let pendingGuestDoc = null;

  function loadAllGuestDocs() {
    try {
      const raw = localStorage.getItem(DOCS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllGuestDocs(map) {
    try {
      localStorage.setItem(DOCS_KEY, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  }

  window.__spGuestDocs = {
    getPending() {
      return pendingGuestDoc;
    },
    clearPending() {
      pendingGuestDoc = null;
    },
    commitPending(guestId) {
      if (!guestId || !pendingGuestDoc) return false;
      const hasContent =
        pendingGuestDoc.dataUrl || pendingGuestDoc.idType || pendingGuestDoc.idNumber;
      if (!hasContent) {
        pendingGuestDoc = null;
        return false;
      }
      const all = loadAllGuestDocs();
      all[guestId] = { ...pendingGuestDoc, updatedAt: new Date().toISOString() };
      const ok = saveAllGuestDocs(all);
      pendingGuestDoc = null;
      return ok;
    },
    get(guestId) {
      if (!guestId) return null;
      const all = loadAllGuestDocs();
      return all[guestId] || null;
    },
    set(guestId, doc) {
      if (!guestId) return false;
      const all = loadAllGuestDocs();
      if (!doc || (!doc.dataUrl && !doc.idType && !doc.idNumber)) {
        delete all[guestId];
      } else {
        all[guestId] = { ...doc, updatedAt: new Date().toISOString() };
      }
      return saveAllGuestDocs(all);
    },
  };

  function compressImageToDataUrl(fileOrCanvas, fileName) {
    return new Promise((resolve, reject) => {
      const finishFromCanvas = (canvas) => {
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve({
            dataUrl,
            mimeType: 'image/jpeg',
            fileName: fileName || 'id-photo.jpg',
          });
        } catch (err) {
          reject(err);
        }
      };

      if (fileOrCanvas instanceof HTMLCanvasElement) {
        finishFromCanvas(fileOrCanvas);
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode image file.'));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          finishFromCanvas(canvas);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrCanvas);
    });
  }

  function processUploadedFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file selected.'));
        return;
      }
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (file.size > MAX_PDF_BYTES) {
          reject(new Error('PDF must be 1.5 MB or smaller.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read PDF file.'));
        reader.onload = () =>
          resolve({
            dataUrl: String(reader.result),
            mimeType: 'application/pdf',
            fileName: file.name || 'id-document.pdf',
          });
        reader.readAsDataURL(file);
        return;
      }
      if (file.type.startsWith('image/')) {
        compressImageToDataUrl(file, file.name || 'id-document.jpg')
          .then(resolve)
          .catch(reject);
        return;
      }
      reject(new Error('Please choose an image (JPG, PNG, WebP) or a PDF file.'));
    });
  }

  function isSafePreviewUrl(url) {
    if (typeof url !== 'string') return false;
    return /^(data:(image\/(png|jpe?g|webp|gif)|application\/pdf);base64,|blob:)/i.test(url.trim());
  }

  function openLightbox(doc) {
    if (!doc || !isSafePreviewUrl(doc.dataUrl)) return;
    const safeName = typeof doc.fileName === 'string' && doc.fileName.trim()
      ? doc.fileName.trim()
      : 'Identification document';
    const downloadName = safeName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'id-document.jpg';

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-lightbox-backdrop';

    const inner = document.createElement('div');
    inner.className = 'sp-lightbox-inner';
    inner.setAttribute('role', 'dialog');
    inner.setAttribute('aria-modal', 'true');
    inner.setAttribute('aria-label', 'Identification document preview');

    const img = document.createElement('img');
    img.src = doc.dataUrl;
    img.alt = safeName;

    const bar = document.createElement('div');
    bar.className = 'sp-lightbox-bar';

    const nameSpan = document.createElement('span');
    nameSpan.textContent = safeName;

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '0.5rem';

    const dl = document.createElement('a');
    dl.className = 'sp-id-btn sp-id-btn--primary';
    dl.href = doc.dataUrl;
    dl.setAttribute('download', downloadName);
    dl.textContent = 'Download';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-id-btn';
    closeBtn.textContent = 'Close';

    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);

    actions.appendChild(dl);
    actions.appendChild(closeBtn);
    bar.appendChild(nameSpan);
    bar.appendChild(actions);
    inner.appendChild(img);
    inner.appendChild(bar);
    backdrop.appendChild(inner);
    document.body.appendChild(backdrop);
    closeBtn.focus();
  }

  function openCameraCapture(onCapture, onFallbackFile) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onFallbackFile();
      return;
    }

    let stream = null;
    let facingMode = 'environment';
    let capturedData = null;

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-cam-backdrop';
    backdrop.innerHTML = `
      <div class="sp-cam-card" role="dialog" aria-modal="true" aria-label="Take ID photo">
        <div class="sp-cam-head">
          <span>Capture Identification Photo</span>
          <button type="button" class="sp-id-btn" data-sp-cam-close>Close</button>
        </div>
        <div class="sp-cam-stage">
          <video autoplay playsinline muted></video>
          <img hidden alt="Captured ID preview" />
          <div class="sp-cam-frame" data-sp-cam-frame></div>
        </div>
        <div class="sp-cam-controls">
          <button type="button" class="sp-id-btn" data-sp-cam-flip>Flip Camera</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-snap>Capture Photo</button>
          <button type="button" class="sp-id-btn" data-sp-cam-retake hidden>Retake</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-use hidden>Use Photo</button>
        </div>
        <div class="sp-cam-hint">Align the ID card or passport inside the dashed frame.</div>
      </div>
    `;

    const video = backdrop.querySelector('video');
    const previewImg = backdrop.querySelector('img');
    const frame = backdrop.querySelector('[data-sp-cam-frame]');
    const flipBtn = backdrop.querySelector('[data-sp-cam-flip]');
    const snapBtn = backdrop.querySelector('[data-sp-cam-snap]');
    const retakeBtn = backdrop.querySelector('[data-sp-cam-retake]');
    const useBtn = backdrop.querySelector('[data-sp-cam-use]');
    const closeBtn = backdrop.querySelector('[data-sp-cam-close]');
    const hint = backdrop.querySelector('.sp-cam-hint');

    function stopStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    }

    function onCamKey(ev) {
      if (ev.key === 'Escape') closeAll();
    }

    function closeAll() {
      document.removeEventListener('keydown', onCamKey);
      stopStream();
      backdrop.remove();
    }
    document.addEventListener('keydown', onCamKey);

    async function startStream() {
      stopStream();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        video.srcObject = stream;
        hint.textContent = 'Align the ID card or passport inside the dashed frame.';
      } catch {
        closeAll();
        onFallbackFile('Camera access unavailable or denied — please choose a photo from your device.');
      }
    }

    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startStream();
    });

    snapBtn.addEventListener('click', () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const maxDim = 1280;
      let w = video.videoWidth;
      let h = video.videoHeight;
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(video, 0, 0, w, h);
      capturedData = {
        dataUrl: canvas.toDataURL('image/jpeg', 0.84),
        mimeType: 'image/jpeg',
        fileName: `id-photo-${new Date().toISOString().slice(0, 10)}.jpg`,
      };
      previewImg.src = capturedData.dataUrl;
      previewImg.hidden = false;
      video.hidden = true;
      frame.hidden = true;
      snapBtn.hidden = true;
      flipBtn.hidden = true;
      retakeBtn.hidden = false;
      useBtn.hidden = false;
      hint.textContent = 'Looks clear and readable? Click Use Photo to attach.';
    });

    retakeBtn.addEventListener('click', () => {
      capturedData = null;
      previewImg.hidden = true;
      video.hidden = false;
      frame.hidden = false;
      snapBtn.hidden = false;
      flipBtn.hidden = false;
      retakeBtn.hidden = true;
      useBtn.hidden = true;
      hint.textContent = 'Align the ID card or passport inside the dashed frame.';
    });

    useBtn.addEventListener('click', () => {
      if (capturedData) onCapture(capturedData);
      closeAll();
    });

    closeBtn.addEventListener('click', closeAll);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeAll();
    });

    document.body.appendChild(backdrop);
    startStream();
  }

  function createIdDocWidget({ initialDoc, onChange, mode }) {
    let current = initialDoc ? { ...initialDoc } : { idType: '', idNumber: '', dataUrl: '', mimeType: '', fileName: '' };

    const box = document.createElement('div');
    box.className = 'sp-id-box';
    box.dataset.spIdWidget = mode;

    box.innerHTML = `
      <div class="sp-id-head">
        <span class="sp-id-title">Identification Document</span>
        <span class="sp-id-opt">Optional</span>
      </div>
      <div class="sp-id-fields">
        <select class="sp-id-input" data-sp-id-type aria-label="ID document type">
          <option value="">ID Type (optional)</option>
          <option value="Passport">Passport</option>
          <option value="Driver's License">Driver's License</option>
          <option value="National ID">National ID</option>
          <option value="Visa">Visa</option>
          <option value="Other">Other</option>
        </select>
        <input type="text" class="sp-id-input" data-sp-id-num placeholder="Document # (optional)" aria-label="Document number" />
      </div>
      <div class="sp-id-actions">
        <input type="file" accept="image/*,.pdf" hidden data-sp-file-upload />
        <input type="file" accept="image/*" capture="environment" hidden data-sp-file-cam />
        <button type="button" class="sp-id-btn" data-sp-btn-upload>Upload Document</button>
        <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-btn-cam>Take Photo</button>
      </div>
      <div data-sp-preview-slot></div>
      <div class="sp-id-err" hidden data-sp-id-err></div>
      <div class="sp-id-note">Stored securely on this browser/device for quick desk check-in. Supports JPG, PNG, WebP, or PDF (max 1.5 MB).</div>
    `;

    const typeEl = box.querySelector('[data-sp-id-type]');
    const numEl = box.querySelector('[data-sp-id-num]');
    const fileInput = box.querySelector('[data-sp-file-upload]');
    const camInput = box.querySelector('[data-sp-file-cam]');
    const uploadBtn = box.querySelector('[data-sp-btn-upload]');
    const camBtn = box.querySelector('[data-sp-btn-cam]');
    const previewSlot = box.querySelector('[data-sp-preview-slot]');
    const errEl = box.querySelector('[data-sp-id-err]');

    typeEl.value = current.idType || '';
    numEl.value = current.idNumber || '';

    function showErr(text) {
      if (!text) {
        errEl.hidden = true;
        errEl.textContent = '';
      } else {
        errEl.hidden = false;
        errEl.textContent = text;
      }
    }

    function emit() {
      current.idType = typeEl.value;
      current.idNumber = numEl.value.trim();
      const ok = onChange(
        current.dataUrl || current.idType || current.idNumber ? { ...current } : null
      );
      if (ok === false) {
        showErr('Browser storage is full. Try removing an old document or using a smaller photo.');
      }
    }

    function renderPreview() {
      previewSlot.innerHTML = '';
      if (!current.dataUrl) return;
      const wrap = document.createElement('div');
      wrap.className = 'sp-id-preview';
      const isPdf =
        current.mimeType === 'application/pdf' || /\.pdf$/i.test(current.fileName || '');

      if (isPdf) {
        const badge = document.createElement('div');
        badge.className = 'sp-id-pdf-badge';
        badge.textContent = 'PDF';
        wrap.appendChild(badge);
      } else if (isSafePreviewUrl(current.dataUrl)) {
        const thumb = document.createElement('img');
        thumb.className = 'sp-id-thumb';
        thumb.src = current.dataUrl;
        thumb.alt = current.fileName || 'ID preview';
        thumb.title = 'Click to enlarge';
        thumb.addEventListener('click', () => openLightbox(current));
        wrap.appendChild(thumb);
      } else {
        const badge = document.createElement('div');
        badge.className = 'sp-id-pdf-badge';
        badge.textContent = 'FILE';
        wrap.appendChild(badge);
      }

      const meta = document.createElement('div');
      meta.className = 'sp-id-preview-meta';
      const nameDiv = document.createElement('div');
      nameDiv.className = 'sp-id-preview-name';
      nameDiv.textContent = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      meta.appendChild(nameDiv);
      const subDiv = document.createElement('div');
      subDiv.textContent = isPdf ? 'PDF document attached' : 'Photo attached (click to zoom)';
      meta.appendChild(subDiv);
      wrap.appendChild(meta);

      const actionWrap = document.createElement('div');
      actionWrap.style.cssText = 'display:flex;gap:0.35rem;flex-shrink:0;';

      const dl = document.createElement('a');
      dl.className = 'sp-id-btn';
      dl.href = current.dataUrl;
      dl.download = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      dl.textContent = isPdf ? 'Save' : 'View';
      if (!isPdf) {
        dl.addEventListener('click', (ev) => {
          ev.preventDefault();
          openLightbox(current);
        });
      }
      actionWrap.appendChild(dl);

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'sp-id-btn sp-id-btn--danger';
      rm.textContent = 'Remove';
      rm.addEventListener('click', () => {
        current.dataUrl = '';
        current.mimeType = '';
        current.fileName = '';
        showErr('');
        renderPreview();
        emit();
      });
      actionWrap.appendChild(rm);

      wrap.appendChild(actionWrap);
      previewSlot.appendChild(wrap);
    }

    async function handleFileSelection(file) {
      if (!file) return;
      showErr('');
      try {
        const processed = await processUploadedFile(file);
        current.dataUrl = processed.dataUrl;
        current.mimeType = processed.mimeType;
        current.fileName = processed.fileName;
        renderPreview();
        emit();
      } catch (err) {
        showErr(err instanceof Error ? err.message : 'Could not attach document.');
      }
    }

    typeEl.addEventListener('change', emit);
    numEl.addEventListener('input', emit);
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      handleFileSelection(f);
    });
    camInput.addEventListener('change', () => {
      const f = camInput.files && camInput.files[0];
      camInput.value = '';
      handleFileSelection(f);
    });
    camBtn.addEventListener('click', () => {
      showErr('');
      openCameraCapture(
        (captured) => {
          current.dataUrl = captured.dataUrl;
          current.mimeType = captured.mimeType;
          current.fileName = captured.fileName;
          renderPreview();
          emit();
        },
        (fallbackMsg) => {
          if (fallbackMsg) showErr(fallbackMsg);
          camInput.click();
        }
      );
    });

    renderPreview();
    return box;
  }

  function enhanceGuestModals() {
    if (!(window.location.hash || '').includes('/guests')) return;

    // 1. Add Guest Profile modal -> insert optional ID Upload / Camera box
    const headings = document.querySelectorAll('h2, h3');
    for (const h of headings) {
      const titleText = (h.textContent || '').trim();
      if (titleText === 'Add Guest Profile') {
        const modal =
          h.closest('.rounded-2xl') ||
          h.closest('[role="dialog"]') ||
          h.parentElement?.parentElement?.parentElement;
        if (!modal) continue;
        const form = modal.querySelector('form');
        if (!form || form.querySelector('[data-sp-id-widget="add"]')) continue;
        pendingGuestDoc = null;
        const widget = createIdDocWidget({
          mode: 'add',
          initialDoc: null,
          onChange(doc) {
            pendingGuestDoc = doc;
            return true;
          },
        });
        const submitRow = form.querySelector('.flex.justify-end');
        if (submitRow) {
          form.insertBefore(widget, submitRow);
        } else {
          form.appendChild(widget);
        }
      }
    }

    // 2. Existing Guest Profile modal -> show & edit attached ID document
    const paras = document.querySelectorAll('p');
    for (const p of paras) {
      if ((p.textContent || '').trim() !== 'Reservation & payment history') continue;
      const modal =
        p.closest('.rounded-2xl') ||
        p.closest('[role="dialog"]') ||
        p.parentElement?.parentElement?.parentElement;
      if (!modal) continue;
      const guestId = window.__spLastViewedGuestId;
      if (!guestId) continue;
      const existing = modal.querySelector('[data-sp-id-widget="view"]');
      if (existing && existing.dataset.spGuestId === guestId) continue;
      if (existing) existing.remove();

      const body = modal.querySelector('.space-y-4');
      if (!body) continue;
      const savedDoc = window.__spGuestDocs.get(guestId);
      const sbMeta =
        window.__spLastViewedGuest && window.__spLastViewedGuest.id === guestId
          ? window.__spLastViewedGuest
          : null;
      const mergedDoc = savedDoc
        ? {
            ...savedDoc,
            idType: savedDoc.idType || (sbMeta ? sbMeta.idType : ''),
            idNumber: savedDoc.idNumber || (sbMeta ? sbMeta.idNumber : ''),
          }
        : sbMeta && (sbMeta.idType || sbMeta.idNumber)
          ? { idType: sbMeta.idType, idNumber: sbMeta.idNumber, dataUrl: '', mimeType: '', fileName: '' }
          : null;
      const widget = createIdDocWidget({
        mode: 'view',
        initialDoc: mergedDoc,
        onChange(doc) {
          return window.__spGuestDocs.set(guestId, doc);
        },
      });
      widget.dataset.spGuestId = guestId;
      const firstBlock = body.firstElementChild;
      if (firstBlock) {
        firstBlock.insertAdjacentElement('afterend', widget);
      } else {
        body.appendChild(widget);
      }

      if (!modal.querySelector('[data-sp-guest-actions="1"]')) {
        const row = document.createElement('div');
        row.className = 'sp-guest-enh-actions';
        row.dataset.spGuestActions = '1';

        const qrBtn = document.createElement('button');
        qrBtn.type = 'button';
        qrBtn.className = 'sp-qr-inline-btn';
        qrBtn.dataset.spGuestQr = '1';
        qrBtn.textContent = '▦ QR Check-In Pass';
        qrBtn.addEventListener('click', () => {
          openGuestQrPass({
            id: guestId,
            firstName: (sbMeta && sbMeta.firstName) || '',
            lastName: (sbMeta && sbMeta.lastName) || '',
            email: (sbMeta && sbMeta.email) || '',
            phone: (sbMeta && sbMeta.phone) || '',
            nationality: (sbMeta && sbMeta.nationality) || '',
            idType: (mergedDoc && mergedDoc.idType) || '',
            idNumber: (mergedDoc && mergedDoc.idNumber) || '',
          });
        });
        row.appendChild(qrBtn);
        widget.insertAdjacentElement('afterend', row);
      }
    }
  }

  // ---------- Display Mode Switcher (Auto / Mobile / Computer) ----------
  let modeToastEl = null;
  let modeToastTimer = null;

  function showModeToast(mode) {
    if (!modeToastEl) {
      modeToastEl = document.createElement('div');
      modeToastEl.id = 'sp-mode-toast';
      modeToastEl.setAttribute('role', 'status');
      modeToastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(modeToastEl);
    }
    const labels = {
      auto: 'Display set to Auto (responsive)',
      mobile: 'Optimized for Mobile view',
      computer: 'Optimized for Computer view',
    };
    modeToastEl.textContent = labels[mode] || labels.auto;
    modeToastEl.classList.add('is-show');
    if (modeToastTimer) clearTimeout(modeToastTimer);
    modeToastTimer = setTimeout(() => {
      modeToastEl.classList.remove('is-show');
    }, 2200);
  }

  function setViewMode(mode, notify) {
    const next = VALID_MODES.includes(mode) ? mode : 'auto';
    try {
      localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {}
    applyViewModeAttr(next);
    document.querySelectorAll('.sp-view-switcher .sp-view-btn').forEach((btn) => {
      const active = btn.dataset.spMode === next;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updateScrollBar();
    if (notify) showModeToast(next);
  }

  function buildViewSwitcher(isFloating) {
    const wrap = document.createElement('div');
    wrap.className = `sp-view-switcher${isFloating ? ' sp-view-switcher--floating' : ''}`;
    wrap.dataset.spViewSwitcher = isFloating ? 'floating' : 'header';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Display optimization');

    const options = [
      {
        mode: 'auto',
        label: 'Auto',
        title: 'Auto (adapt to screen size)',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3v9l6-3"/></svg>',
      },
      {
        mode: 'mobile',
        label: 'Mobile',
        title: 'Optimize for Mobile',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
      },
      {
        mode: 'computer',
        label: 'Computer',
        title: 'Optimize for Computer',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
      },
    ];

    const current = readViewMode();
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sp-view-btn${opt.mode === current ? ' is-active' : ''}`;
      btn.dataset.spMode = opt.mode;
      btn.title = opt.title;
      btn.setAttribute('aria-label', opt.title);
      btn.setAttribute('aria-pressed', opt.mode === current ? 'true' : 'false');
      btn.innerHTML = `${opt.icon}<span class="sp-view-label">${opt.label}</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setViewMode(opt.mode, true);
      });
      wrap.appendChild(btn);
    }

    return wrap;
  }

  function ensureViewSwitcher() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    const dashActions = dashTourBtn ? dashTourBtn.parentElement : null;
    const landingActions = !dashActions
      ? document.querySelector('#root header.sticky.top-0.z-40 .max-w-7xl > div:last-child')
      : null;
    const target = dashActions || landingActions;

    const existingFloating = document.querySelector('.sp-view-switcher--floating');
    if (target) {
      if (existingFloating) existingFloating.remove();
      if (!target.querySelector('[data-sp-view-switcher="header"]')) {
        const switcher = buildViewSwitcher(false);
        target.insertBefore(switcher, target.firstChild);
      } else {
        const current = readViewMode();
        target.querySelectorAll('.sp-view-btn').forEach((btn) => {
          const active = btn.dataset.spMode === current;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }
    } else if (!existingFloating) {
      document.body.appendChild(buildViewSwitcher(true));
    }
  }

  // ---------- StayPilot AI Copilot (Paid Plans, Deeper on Higher Tiers) ----------
  const DEFAULT_AI_TOOLS = [
    { id: 'guest_message', name: 'Guest Message Writer', category: 'guest', minPlan: 'professional', creditCost: 1, description: 'Draft check-in instructions, upsells, and guest recovery messages.', placeholder: 'e.g. Draft warm check-in instructions with early check-in upsell ($25) and Wi-Fi details placeholder.' },
    { id: 'review_response', name: 'Review & Recovery Responder', category: 'guest', minPlan: 'professional', creditCost: 1, description: 'Craft empathetic, reputation-safe replies to 1★–5★ reviews with win-back hooks.', placeholder: 'e.g. Reply to a 3-star review noting friendly staff but street noise on floor 2.' },
    { id: 'marketing_copy', name: 'Listing & Promo Copywriter', category: 'revenue', minPlan: 'professional', creditCost: 1, description: 'Write OTA descriptions, seasonal campaigns, direct-booking emails & social posts.', placeholder: 'e.g. Write a high-converting Instagram caption + email subject for 15% off direct stays.' },
    { id: 'pricing_tip', name: 'Smart Rate Quick-Tip', category: 'revenue', minPlan: 'professional', creditCost: 1, description: 'Get fast nightly rate recommendations based on occupancy, season, and demand.', placeholder: 'e.g. Weekend coming up at 72% occupancy with a local concert nearby, current ADR $95.' },
    { id: 'ops_digest', name: 'Daily Ops Digest', category: 'ops', minPlan: 'professional', creditCost: 1, description: 'Generate a prioritized shift checklist for front desk, housekeeping, and maintenance.', placeholder: 'e.g. 6 check-ins after 3pm, 2 early checkouts, Room 204 AC inspection pending.' },
    { id: 'revenue_forecast', name: 'Portfolio Revenue Forecast', category: 'revenue', minPlan: 'enterprise', creditCost: 2, description: 'Multi-property ADR, RevPAR, occupancy & scenario forecasting with strategic levers.', placeholder: 'e.g. Project next 90 days across our properties assuming +8% direct booking shift.' },
    { id: 'night_audit', name: 'Executive Night-Audit Brief', category: 'strategy', minPlan: 'enterprise', creditCost: 2, description: 'Deep operational & financial briefing with risk flags and investor-ready summary.', placeholder: 'e.g. Summarize portfolio readiness, cancellation risks, and draft an owner briefing.' },
    { id: 'sop_builder', name: 'Policy & SOP Builder', category: 'ops', minPlan: 'enterprise', creditCost: 2, description: 'Build complete staff SOPs, SLA escalation matrices, and crisis-response playbooks.', placeholder: 'e.g. Create an SOP for overbooking recovery, VIP arrivals, and after-hours lockouts.' },
    { id: 'staff_training', name: 'Staff Training & Quiz Builder', category: 'ops', minPlan: 'enterprise', creditCost: 2, description: 'Create onboarding drills, front-desk upsell scripts, and scenario-based quizzes.', placeholder: 'e.g. Build a 15-min front-desk upsell guide + 5 quiz questions with answers.' },
    { id: 'boardroom_memo', name: 'Boardroom & Anomaly Memo', category: 'strategy', minPlan: 'scale', creditCost: 3, description: 'Institutional owner memo synthesizing KPIs, anomalies, commission savings & next-quarter plan.', placeholder: 'e.g. Draft a Q1 investor update covering margins, OTA shift levers & top 3 risks.' },
  ];

  const AI_QUICK_ACTIONS = [
    { title: 'Morning Shift Briefing', desc: 'Prioritize today’s check-ins, turnovers & open maintenance.', mode: 'chat', prompt: 'Give me a concise morning shift briefing based on our live rooms, bookings, open tasks, and maintenance issues.' },
    { title: 'Weekend Rate Audit', desc: 'Spot ADR & occupancy levers for higher RevPAR.', mode: 'chat', prompt: 'Analyze our live occupancy, ADR, and RevPAR and suggest concrete weekend pricing and minimum-stay rules.' },
    { title: 'Cut OTA Commissions', desc: 'Build a direct-booking shift plan from live channel mix.', mode: 'chat', prompt: 'Look at our live booking channel mix and create a 30-day plan to shift bookings from OTAs to direct with zero commission.' },
    { title: 'Win-Back Cancelled Stays', desc: 'Draft a warm recovery offer for cancellations.', mode: 'tool', tool: 'review_response', prompt: 'Write a warm, empathetic follow-up email inviting a guest who recently cancelled to rebook directly with a flexible perk.' },
    { title: 'Overbooking Recovery SOP', desc: 'Enterprise playbook for relocating & delighting guests.', mode: 'tool', tool: 'sop_builder', prompt: 'Create a step-by-step SOP for overbooking recovery, room upgrades, partner hotel relocation, and manager escalation SLAs.' },
    { title: 'Boardroom Owner Update', desc: 'Executive memo summarizing revenue, profit & risks.', mode: 'tool', tool: 'boardroom_memo', prompt: 'Draft an executive owner & investor briefing summarizing our current revenue, expenses, net margin, receivables, and top 3 priorities.' },
  ];

  const AI_PAGE_META = {
    dashboard: { label: 'AI Operations Strategist', sub: 'Live KPIs, receivables, tasks & revenue priorities', prompts: ['What should I focus on today?', 'How can I boost net profit this month?', 'Summarize our open risks'] },
    bookings: { label: 'AI Booking & Conversion Advisor', sub: 'Channel mix, cancellations & length-of-stay ideas', prompts: ['How can I reduce cancellations?', 'Suggest direct-booking upsells', 'Analyze our channel mix'] },
    rooms: { label: 'AI Inventory & Rate Optimizer', sub: 'Room readiness, turnover speed & dynamic pricing', prompts: ['Which room pricing tweaks should I test?', 'Speed up housekeeping turnovers', 'Design a weekend upgrade bundle'] },
    guests: { label: 'AI Guest Experience Copilot', sub: 'Loyalty ideas, check-in scripts & review growth', prompts: ['Write a 5-star review request email', 'Create a repeat-guest loyalty perk', 'Draft a VIP welcome message'] },
    tasks: { label: 'AI Shift & Maintenance Planner', sub: 'SLA triage, staffing balance & preventive checks', prompts: ['Prioritize our open tasks and repairs', 'Write a shift handover checklist', 'Spot preventive maintenance risks'] },
    finances: { label: 'AI Financial Controller', sub: 'Margin analysis, AR collection & expense controls', prompts: ['Where can we cut operating expenses?', 'Draft a polite unpaid-balance reminder', 'Analyze our revenue vs expenses'] },
    analytics: { label: 'AI Revenue Analyst', sub: 'ADR/RevPAR levers & forward-looking targets', prompts: ['Explain our ADR and RevPAR opportunities', 'Build a 30/60/90-day growth plan', 'Compare direct vs OTA profitability'] },
    marketing: { label: 'AI Campaign Studio', sub: 'Direct promos, OTA copy & social content ideas', prompts: ['Write 3 Instagram posts for direct stays', 'Draft a seasonal promo email campaign', 'Create a mid-week corporate offer'] },
    properties: { label: 'AI Portfolio Advisor', sub: 'Cross-property benchmarking & scaling playbook', prompts: ['Compare performance across our properties', 'Identify our best expansion bottleneck', 'Standardize SOPs across locations'] },
  };

  let aiState = {
    status: null,
    activeTab: 'chat',
    toolCategory: 'all',
    selectedTool: 'guest_message',
    tone: 'professional',
    prompt: '',
    customInstructions: '',
    lastOutput: null,
    chatMessages: [],
    chatDraft: '',
    chatLoading: false,
    error: '',
    loading: false,
    loadingStatus: false,
    lastBadgePlan: null,
  };

  function getCurrentAppPageKey() {
    const h = (window.location.hash || '').toLowerCase();
    for (const k of Object.keys(AI_PAGE_META)) {
      if (h.includes(`/${k}`)) return k;
    }
    return 'dashboard';
  }

  function getAuthToken() {
    try {
      return localStorage.getItem('staypilot_token') || '';
    } catch {
      return '';
    }
  }

  function getActivePropertyLabel() {
    const switcher = document.querySelector('#root header.h-16 button');
    if (!switcher) return '';
    const line = switcher.querySelector('.font-semibold, div');
    const txt = (line ? line.textContent : switcher.textContent || '').trim();
    return txt.length <= 80 ? txt : '';
  }

  function renderSafeFormattedText(container, rawText) {
    container.textContent = '';
    const lines = String(rawText || '').split(/\r?\n/);
    let currentList = null;

    const appendInline = (parent, lineText) => {
      const parts = lineText.split(/(\*\*[^*]+\*\*)/g);
      for (const part of parts) {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          const strong = document.createElement('strong');
          strong.textContent = part.slice(2, -2);
          parent.appendChild(strong);
        } else if (part) {
          parent.appendChild(document.createTextNode(part));
        }
      }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        currentList = null;
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        currentList = null;
        const h = document.createElement('h4');
        h.textContent = line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '');
        container.appendChild(h);
        continue;
      }
      if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
        if (!currentList) {
          currentList = document.createElement('ul');
          container.appendChild(currentList);
        }
        const li = document.createElement('li');
        appendInline(li, line.replace(/^([-*•]|\d+[.)])\s+/, ''));
        currentList.appendChild(li);
        continue;
      }
      currentList = null;
      const p = document.createElement('p');
      p.style.margin = '0';
      appendInline(p, line);
      container.appendChild(p);
    }
  }

  function updateAiTriggerBadge(planKey) {
    aiState.lastBadgePlan = planKey || null;
    const badge = document.querySelector('.sp-ai-trigger-badge');
    if (!badge) return;
    badge.className = 'sp-ai-trigger-badge';
    if (planKey === 'sovereign') {
      badge.classList.add('sp-ai-trigger-badge--sovereign');
      badge.textContent = 'SOV';
    } else if (planKey === 'scale') {
      badge.classList.add('sp-ai-trigger-badge--scale');
      badge.textContent = 'SCALE';
    } else if (planKey === 'enterprise') {
      badge.classList.add('sp-ai-trigger-badge--ent');
      badge.textContent = 'ENT';
    } else if (planKey === 'professional') {
      badge.textContent = 'PRO';
    } else {
      badge.classList.add('sp-ai-trigger-badge--lock');
      badge.textContent = 'PAID';
    }
  }

  const PLAN_META_CLIENT = {
    starter: { name: 'Starter', price: '$0', creditsLimit: 0, meta: 'Basic Guide (20 free help msgs/day)' },
    professional: { name: 'Professional', price: '$19', creditsLimit: 500, meta: '500 AI credits/mo · Fast AI & Core Stats' },
    enterprise: { name: 'Enterprise', price: '$101', creditsLimit: 5000, meta: '5,000 AI credits/mo · Enhanced Multi-Property AI' },
    scale: { name: 'Chain Scale', price: '$599', creditsLimit: 25000, meta: '25,000 AI credits/mo · Forecasting & Cohort Stats' },
    sovereign: { name: 'Global Sovereign', price: '$1,999', creditsLimit: 100000, meta: '100,000 AI credits/mo · Anomaly & Health Index' },
  };

  let aiStatusReqSeq = 0;

  function applyDetectedPlanFallback(planKey) {
    const meta = PLAN_META_CLIENT[planKey];
    if (!meta || planKey === 'starter') return;
    if (!aiState.status || aiState.status.planKey !== planKey || !aiState.status.creditsLimit) {
      const prevUsed = aiState.status && aiState.status.planKey === planKey ? Number(aiState.status.creditsUsed || 0) : 0;
      aiState.status = {
        ...(aiState.status || {}),
        authenticated: true,
        planKey,
        planName: meta.name,
        creditsLimit: meta.creditsLimit,
        creditsUsed: prevUsed,
        creditsRemaining: Math.max(0, meta.creditsLimit - prevUsed),
        tools: aiState.status?.tools || DEFAULT_AI_TOOLS,
      };
    }
  }

  async function fetchAiStatus() {
    const token = getAuthToken();
    const reqId = ++aiStatusReqSeq;
    if (!token) {
      aiState.status = { authenticated: false, planKey: 'starter', planName: 'Starter', creditsLimit: 0, creditsUsed: 0, creditsRemaining: 0, tools: DEFAULT_AI_TOOLS };
      updateAiTriggerBadge(null);
      return aiState.status;
    }
    aiState.loadingStatus = true;
    try {
      const res = await fetch('/api/ai/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (reqId !== aiStatusReqSeq) return aiState.status;
      if (res.ok && data.authenticated) {
        aiState.status = data;
        updateAiTriggerBadge(data.planKey);
        if (['enterprise', 'scale', 'sovereign'].includes(data.planKey) && aiState.tone === 'professional') {
          aiState.tone = 'executive';
        }
        syncPremiumPlanCards(data.planKey);
      } else if (res.status === 401 && (data.code === 'UNAUTHORIZED' || data.code === 'SESSION_EXPIRED')) {
        const preservedPlan = aiState.lastBadgePlan && aiState.lastBadgePlan !== 'starter' ? aiState.lastBadgePlan : null;
        if (!preservedPlan) {
          aiState.status = {
            authenticated: false,
            planKey: 'starter',
            planName: 'Starter',
            creditsLimit: 0,
            creditsUsed: 0,
            creditsRemaining: 0,
            error: data.error || 'Please sign in to access AI Copilot.',
            tools: data.tools || DEFAULT_AI_TOOLS,
          };
          updateAiTriggerBadge('starter');
        } else {
          applyDetectedPlanFallback(preservedPlan);
          aiState.status.error = data.error || 'Please sign in again to refresh live credits.';
        }
      } else {
        // Keep last known paid plan & credits intact on transient errors (503 / 500 / 429)
        const keepPlan = aiState.status?.planKey || aiState.lastBadgePlan;
        if (keepPlan && keepPlan !== 'starter') {
          applyDetectedPlanFallback(keepPlan);
          syncPremiumPlanCards(keepPlan);
        } else if (!aiState.status) {
          aiState.status = {
            authenticated: false,
            planKey: 'starter',
            planName: 'Starter',
            creditsLimit: 0,
            creditsUsed: 0,
            creditsRemaining: 0,
            error: data.error || 'Could not reach the AI service right now.',
            tools: data.tools || DEFAULT_AI_TOOLS,
          };
        }
      }
    } catch {
      if (reqId !== aiStatusReqSeq) return aiState.status;
      const keepPlan = aiState.status?.planKey || aiState.lastBadgePlan;
      if (keepPlan && keepPlan !== 'starter') {
        applyDetectedPlanFallback(keepPlan);
        syncPremiumPlanCards(keepPlan);
      } else if (!aiState.status) {
        aiState.status = {
          authenticated: false,
          planKey: 'starter',
          planName: 'Starter',
          creditsLimit: 0,
          creditsUsed: 0,
          creditsRemaining: 0,
          error: 'Could not reach the AI service right now.',
          tools: DEFAULT_AI_TOOLS,
        };
      }
    } finally {
      if (reqId === aiStatusReqSeq) {
        aiState.loadingStatus = false;
      }
    }
    return aiState.status;
  }

  function downloadAiReport(toolName, text) {
    const slug = String(toolName || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([`# StayPilot Report — ${toolName}\nGenerated: ${stamp}\n\n${text}\n`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-${slug}-${stamp}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Ultra-Premium Plans ($599 Chain Scale & $1,999 Global Sovereign) ----------
  const PREMIUM_PLANS_CLIENT = [
    {
      key: 'scale',
      name: 'Chain Scale',
      ribbon: '▲ Regional Chains · 5× AI',
      price: '$599',
      period: '/ month · $479/mo annual',
      meta: '25,000 AI credits/mo · Forecasting & Cohort Stats',
      desc: 'High-volume revenue & operations command center for hotel chains, resort groups & 25–100+ property operators.',
      features: [
        'Everything in Enterprise (unlimited properties, rooms & staff)',
        '25,000 monthly AI credits with Deep Reasoning priority',
        '30/60/90-day revenue scenarios (Conservative / Base / Upside)',
        'Booking lead-time cohorts & OTA commission savings calculator',
        'Multi-property performance ranking & efficiency scoring',
        'Automated OTA rate-parity monitoring & consolidated group P&L',
        'Bi-directional ERP / accounting sync & 10-minute priority SLA',
      ],
    },
    {
      key: 'sovereign',
      name: 'Global Sovereign',
      ribbon: '♛ Flagship · Boardroom Suite',
      price: '$1,999',
      period: '/ month · $1,599/mo annual',
      meta: '100,000 AI credits/mo · Anomaly & Health Index',
      desc: 'Institutional global hospitality suite with automated anomaly detection, boardroom reporting & dedicated war-room SLA.',
      features: [
        'Everything in Chain Scale (25× Enterprise AI headroom)',
        '100,000 monthly AI credits + custom prompt & policy governance',
        'Automated Risk & Anomaly Detection Engine (AR, costs, cancellations)',
        'Executive Portfolio Health Index (0–100 score) & concentration risk',
        'One-click Owner & Investor Boardroom report exports (.md & .csv)',
        'White-label native guest app & multi-entity treasury payouts',
        'SOC-2 audit log packs, data residency & 5-min 24/7 war-room SLA',
      ],
    },
  ];

  function showToastMessage(msg) {
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:82px;right:20px;z-index:10035;padding:11px 16px;border-radius:10px;background:#0b192c;color:#f8fafc;border:1px solid rgba(45,212,191,0.55);font-size:12.5px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function syncPremiumPlanCards(activePlanKey) {
    const meta = activePlanKey && PLAN_META_CLIENT[activePlanKey];
    const banner = document.querySelector('.sp-active-tier-banner');
    if (banner) {
      if (meta && activePlanKey !== 'starter') {
        banner.hidden = false;
        const text = banner.querySelector('[data-sp-banner-text]');
        if (text) {
          const creditsLimit = aiState.status?.planKey === activePlanKey && aiState.status?.creditsLimit
            ? Number(aiState.status.creditsLimit)
            : meta.creditsLimit;
          const creditsUsed = aiState.status?.planKey === activePlanKey ? Number(aiState.status?.creditsUsed || 0) : 0;
          const creditsRemaining = aiState.status?.planKey === activePlanKey && typeof aiState.status?.creditsRemaining === 'number' && aiState.status.creditsLimit > 0
            ? Number(aiState.status.creditsRemaining)
            : Math.max(0, creditsLimit - creditsUsed);
          text.textContent = `Active Plan: ${meta.name} (${meta.price}/mo) — ${creditsRemaining.toLocaleString()} / ${creditsLimit.toLocaleString()} AI credits remaining.`;
        }
      } else {
        banner.hidden = true;
      }
    }
    document.querySelectorAll('.sp-premium-card').forEach((card) => {
      const key = card.dataset.spPlanKey;
      const btn = card.querySelector('.sp-premium-cta');
      if (!btn) return;
      const isActive = key === activePlanKey;
      btn.disabled = isActive;
      btn.textContent = isActive
        ? 'Active Plan ✓'
        : card.dataset.spIsBilling === '1'
          ? `Switch to ${card.dataset.spPlanName}`
          : `Choose ${card.dataset.spPlanName} →`;
    });
  }

  async function switchPlan(planKey, btn) {
    const token = getAuthToken();
    if (!token) {
      window.location.hash = '#/signup';
      return;
    }
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Switching plan…';
    try {
      const res = await fetch('/api/plans/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToastMessage(data.error || 'Could not switch plan.');
        btn.disabled = false;
        btn.textContent = prevText;
        return;
      }
      const prevUsed = aiState.status ? Number(aiState.status.creditsUsed || 0) : 0;
      aiState.status = {
        ...(aiState.status || { authenticated: true, tools: DEFAULT_AI_TOOLS }),
        authenticated: true,
        planKey: data.planKey,
        planName: data.planName,
        creditsLimit: data.creditsLimit,
        creditsUsed: prevUsed,
        creditsRemaining: Math.max(0, data.creditsLimit - prevUsed),
      };
      updateAiTriggerBadge(data.planKey);
      syncPremiumPlanCards(data.planKey);
      showToastMessage(data.message || `Switched to ${data.planName}!`);
      fetchAiStatus();
    } catch {
      showToastMessage('Network error while switching plan.');
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }

  function buildPremiumPlansSection(isBilling) {
    const section = document.createElement('div');
    section.className = `sp-premium-section${isBilling ? ' sp-premium-section--billing' : ''}`;
    section.dataset.spInjected = '1';
    section.dataset.spPremium = isBilling ? 'billing' : 'landing';

    if (isBilling) {
      const banner = document.createElement('div');
      banner.className = 'sp-active-tier-banner';
      banner.hidden = !(aiState.lastBadgePlan && aiState.lastBadgePlan !== 'starter');
      const bt = document.createElement('strong');
      bt.dataset.spBannerText = '1';
      bt.textContent = '';
      banner.appendChild(bt);
      const bActions = document.createElement('div');
      bActions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-id-btn sp-id-btn--primary';
      sBtn.textContent = 'Open Exec Stats';
      sBtn.addEventListener('click', openExecStats);
      bActions.appendChild(sBtn);
      banner.appendChild(bActions);
      section.appendChild(banner);
    }

    const head = document.createElement('div');
    head.className = 'sp-premium-header';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-premium-title';
    ht.textContent = 'Scale & Institutional Plans (Up to $1,999/mo)';
    const hs = document.createElement('div');
    hs.className = 'sp-premium-sub';
    hs.textContent = 'Built for multi-city chains, luxury groups & portfolio owners needing forecasting, anomaly detection & massive AI headroom.';
    hl.appendChild(ht);
    hl.appendChild(hs);
    head.appendChild(hl);
    section.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'sp-premium-grid';

    for (const plan of PREMIUM_PLANS_CLIENT) {
      const card = document.createElement('div');
      card.className = `sp-premium-card sp-premium-card--${plan.key}`;
      card.dataset.spPlanKey = plan.key;
      card.dataset.spPlanName = plan.name;
      card.dataset.spIsBilling = isBilling ? '1' : '0';

      const ribbon = document.createElement('div');
      ribbon.className = `sp-premium-ribbon sp-premium-ribbon--${plan.key}`;
      ribbon.textContent = plan.ribbon;
      card.appendChild(ribbon);

      const top = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'sp-premium-name';
      name.textContent = plan.name;
      top.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'sp-premium-desc';
      desc.textContent = plan.desc;
      top.appendChild(desc);

      const prow = document.createElement('div');
      prow.className = 'sp-premium-price-row';
      const price = document.createElement('span');
      price.className = 'sp-premium-price';
      price.textContent = plan.price;
      const per = document.createElement('span');
      per.className = 'sp-premium-period';
      per.textContent = plan.period;
      prow.appendChild(price);
      prow.appendChild(per);
      top.appendChild(prow);

      const meta = document.createElement('div');
      meta.className = 'sp-premium-meta';
      meta.textContent = plan.meta;
      top.appendChild(meta);

      const ul = document.createElement('ul');
      ul.className = 'sp-premium-list';
      for (const feat of plan.features) {
        const li = document.createElement('li');
        const ck = document.createElement('span');
        ck.className = 'sp-premium-check';
        ck.textContent = '✓';
        const tx = document.createElement('span');
        tx.textContent = feat;
        li.appendChild(ck);
        li.appendChild(tx);
        ul.appendChild(li);
      }
      top.appendChild(ul);
      card.appendChild(top);

      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = `sp-premium-cta sp-premium-cta--${plan.key}`;
      const isActive = aiState.lastBadgePlan === plan.key;
      cta.disabled = isActive;
      cta.textContent = isActive
        ? 'Active Plan ✓'
        : isBilling
          ? `Switch to ${plan.name}`
          : `Choose ${plan.name} →`;
      cta.addEventListener('click', () => {
        if (isBilling) {
          switchPlan(plan.key, cta);
        } else {
          window.location.hash = getAuthToken() ? '#/billing' : '#/signup';
        }
      });
      card.appendChild(cta);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    if (aiState.lastBadgePlan) {
      setTimeout(() => syncPremiumPlanCards(aiState.lastBadgePlan), 0);
    }
    return section;
  }

  // ---------- Advanced Statistics & Executive Analytics Suite ----------
  function fmtMoney(currency, val) {
    const num = Number(val) || 0;
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
        maximumFractionDigits: num >= 1000 ? 0 : 2,
      }).format(num);
    } catch {
      return `${currency || 'USD'} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    }
  }

  function addKpi(grid, label, value, sub, gold) {
    const c = document.createElement('div');
    c.className = `sp-kpi-card${gold ? ' sp-kpi-card--gold' : ''}`;
    const l = document.createElement('div');
    l.className = 'sp-kpi-label';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'sp-kpi-value';
    v.textContent = value;
    c.appendChild(l);
    c.appendChild(v);
    if (sub) {
      const s = document.createElement('div');
      s.className = 'sp-kpi-sub';
      s.textContent = sub;
      c.appendChild(s);
    }
    grid.appendChild(c);
  }

  function addBarList(container, items, fillClass, labelFn, valueFn) {
    if (!items || !items.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:11.5px;color:#64748b;';
      empty.textContent = 'No records yet — add bookings or expenses to populate live stats.';
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'sp-bar-row';
      const meta = document.createElement('div');
      meta.className = 'sp-bar-meta';
      const left = document.createElement('span');
      left.style.fontWeight = '600';
      left.textContent = labelFn(item);
      const right = document.createElement('span');
      right.textContent = valueFn(item);
      meta.appendChild(left);
      meta.appendChild(right);
      const track = document.createElement('div');
      track.className = 'sp-bar-track';
      const fill = document.createElement('div');
      fill.className = `sp-bar-fill${fillClass ? ` ${fillClass}` : ''}`;
      fill.style.width = `${Math.max(2, Math.min(100, Number(item.sharePct || 0)))}%`;
      track.appendChild(fill);
      row.appendChild(meta);
      row.appendChild(track);
      container.appendChild(row);
    }
  }

  function makeLockedTeaser(text, targetPlanLabel, closeDrawer) {
    const box = document.createElement('div');
    box.className = 'sp-locked-preview';
    const msg = document.createElement('span');
    msg.textContent = text;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-id-btn sp-id-btn--primary';
    btn.textContent = `Unlock on ${targetPlanLabel} →`;
    btn.addEventListener('click', () => {
      closeDrawer();
      window.location.hash = '#/billing';
    });
    box.appendChild(msg);
    box.appendChild(btn);
    return box;
  }

  function exportStatsCsv(data) {
    const rows = [
      ['Metric', 'Value'],
      ['Organization', data.orgName || ''],
      ['Plan Tier', data.planName || ''],
      ['Scope', data.scopeLabel || ''],
      ['Currency', data.currency || 'USD'],
      ['Gross Revenue', data.core?.grossRevenue ?? 0],
      ['Collected Revenue', data.core?.collectedRevenue ?? 0],
      ['Balance Due', data.core?.balanceDue ?? 0],
      ['Expenses', data.core?.totalExpenses ?? 0],
      ['Net Profit', data.core?.netProfit ?? 0],
      ['Net Margin %', data.core?.netMargin ?? 0],
      ['ADR', data.core?.adr ?? 0],
      ['RevPAR', data.core?.revpar ?? 0],
      ['Occupancy %', data.core?.occupancyRate ?? 0],
    ];
    if (data.enterprise) {
      rows.push(
        ['GOPPAR', data.enterprise.goppar],
        ['Cancellation Rate %', data.enterprise.cancellationRate],
        ['Avg Length of Stay', data.enterprise.alos],
        ['Repeat Guest Rate %', data.enterprise.repeatGuestRate],
        ['Task Completion %', data.enterprise.taskCompletionRate]
      );
    }
    if (data.sovereign) {
      rows.push(
        ['Executive Health Index', `${data.sovereign.healthIndex}/100`],
        ['Channel Concentration Risk', data.sovereign.concentrationRisk]
      );
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-executive-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportBoardroomMd(data) {
    const lines = [
      `# StayPilot Executive Boardroom Report — ${data.orgName || ''}`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Plan Tier: ${data.planName}`,
      `Scope: ${data.scopeLabel}`,
      '',
      '## Executive Summary',
      data.sovereign?.boardroomNarrative || '',
      '',
      '## Core Financial KPIs',
      `- Gross Revenue: ${fmtMoney(data.currency, data.core?.grossRevenue)}`,
      `- Net Profit: ${fmtMoney(data.currency, data.core?.netProfit)} (${data.core?.netMargin}% margin)`,
      `- Occupancy Rate: ${data.core?.occupancyRate}% | ADR: ${fmtMoney(data.currency, data.core?.adr)} | RevPAR: ${fmtMoney(data.currency, data.core?.revpar)}`,
      `- GOPPAR: ${fmtMoney(data.currency, data.enterprise?.goppar)} | Cancellation Rate: ${data.enterprise?.cancellationRate}%`,
      '',
      '## Risk & Anomaly Flags',
      ...(data.sovereign?.anomalies || []).map((a) => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.detail}`),
    ];
    downloadAiReport('boardroom-report', lines.join('\n'));
  }

  function renderExecStatsBody(bodyEl, payload, errorMsg, closeDrawer) {
    bodyEl.textContent = '';

    if (errorMsg) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const t = document.createElement('div');
      t.className = 'sp-ai-upgrade-title';
      t.textContent = 'Unlock Advanced Statistics & Executive Analytics';
      const p = document.createElement('div');
      p.className = 'sp-ai-upgrade-text';
      p.textContent = `${errorMsg} Upgrade progressively across Professional (ADR/RevPAR/Mix), Enterprise (Portfolio Benchmarking & GOPPAR), Chain Scale (30/60/90d Forecasting & Cohorts), and Global Sovereign (Health Index & Anomaly Detection).`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-ai-submit sp-ai-submit--upgrade';
      b.textContent = 'View Plans in Billing →';
      b.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(t);
      box.appendChild(p);
      box.appendChild(b);
      bodyEl.appendChild(box);
      return;
    }

    if (!payload) {
      const ld = document.createElement('div');
      ld.style.cssText = 'font-size:13px;color:#64748b;padding:24px 0;text-align:center;';
      ld.textContent = 'Calculating live statistics from your properties…';
      bodyEl.appendChild(ld);
      return;
    }

    const tier = payload.statsTier || 0;
    const cur = payload.currency || 'USD';

    // Header status bar
    const topBar = document.createElement('div');
    topBar.className = 'sp-ai-status-bar';
    const r = document.createElement('div');
    r.className = 'sp-ai-status-row';
    const pill = document.createElement('span');
    pill.className = `sp-ai-tier-pill sp-ai-tier-pill--${payload.planKey}`;
    pill.textContent = `${payload.planName} · Tier ${tier}/4 Analytics`;
    const scope = document.createElement('span');
    scope.style.cssText = 'font-size:11.5px;font-weight:600;color:#64748b;';
    scope.textContent = payload.scopeLabel || '';
    r.appendChild(pill);
    r.appendChild(scope);

    if (tier >= 2) {
      const acts = document.createElement('div');
      acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className = 'sp-id-btn';
      csvBtn.textContent = 'Export CSV';
      csvBtn.addEventListener('click', () => exportStatsCsv(payload));
      acts.appendChild(csvBtn);
      if (tier >= 4) {
        const mdBtn = document.createElement('button');
        mdBtn.type = 'button';
        mdBtn.className = 'sp-id-btn sp-id-btn--primary';
        mdBtn.textContent = 'Boardroom .md';
        mdBtn.addEventListener('click', () => exportBoardroomMd(payload));
        acts.appendChild(mdBtn);
      }
      r.appendChild(acts);
    }
    topBar.appendChild(r);
    bodyEl.appendChild(topBar);

    // Tier 4 Banner: Executive Health Index (Global Sovereign)
    if (payload.sovereign) {
      const g = document.createElement('div');
      g.className = 'sp-health-gauge';
      const ring = document.createElement('div');
      ring.className = 'sp-health-ring';
      ring.textContent = String(payload.sovereign.healthIndex);
      const info = document.createElement('div');
      const gt = document.createElement('div');
      gt.style.cssText = 'font-size:14px;font-weight:800;color:#fde047;';
      gt.textContent = `Executive Portfolio Health Index · ${payload.sovereign.healthBand}`;
      const gs = document.createElement('div');
      gs.style.cssText = 'font-size:12px;color:#cbd5e1;margin-top:3px;line-height:1.4;';
      gs.textContent = payload.sovereign.boardroomNarrative;
      info.appendChild(gt);
      info.appendChild(gs);
      g.appendChild(ring);
      g.appendChild(info);
      bodyEl.appendChild(g);
    }

    // TIER 1: Core Financial & Yield KPIs (Professional+)
    const core = payload.core;
    const sec1 = document.createElement('div');
    sec1.className = 'sp-stat-section';
    const sh1 = document.createElement('div');
    sh1.className = 'sp-stat-section-title';
    sh1.textContent = 'Tier 1 · Core Revenue, Yield & Cash Flow (Professional+)';
    sec1.appendChild(sh1);

    const kpi1 = document.createElement('div');
    kpi1.className = 'sp-kpi-grid';
    addKpi(kpi1, 'Gross Revenue', fmtMoney(cur, core.grossRevenue), `${core.activeBookings} active bookings`);
    addKpi(kpi1, 'Net Profit', fmtMoney(cur, core.netProfit), `${core.netMargin}% net margin`);
    addKpi(kpi1, 'Collection Rate', `${core.collectionRate}%`, `${fmtMoney(cur, core.balanceDue)} balance due`);
    addKpi(kpi1, 'ADR', fmtMoney(cur, core.adr), 'Avg daily rate');
    addKpi(kpi1, 'RevPAR', fmtMoney(cur, core.revpar), 'Revenue per avail room');
    addKpi(kpi1, 'Occupancy (30d)', `${core.occupancyRate}%`, `${core.totalRoomNights} nights / ${core.totalRooms} rooms`);
    sec1.appendChild(kpi1);

    const chTitle = document.createElement('div');
    chTitle.className = 'sp-ai-section-label';
    chTitle.textContent = 'Booking Channel Mix';
    sec1.appendChild(chTitle);
    addBarList(sec1, core.channelMix, '', (c) => `${c.channel.toUpperCase()} (${c.bookings})`, (c) => `${fmtMoney(cur, c.revenue)} · ${c.sharePct}%`);

    const exTitle = document.createElement('div');
    exTitle.className = 'sp-ai-section-label';
    exTitle.textContent = 'Operating Expense Breakdown';
    sec1.appendChild(exTitle);
    addBarList(sec1, core.expenseBreakdown, 'sp-bar-fill--indigo', (e) => e.category, (e) => `${fmtMoney(cur, e.amount)} · ${e.sharePct}%`);
    bodyEl.appendChild(sec1);

    // TIER 2: Enterprise Portfolio, Loyalty & Operations
    if (payload.enterprise) {
      const ent = payload.enterprise;
      const sec2 = document.createElement('div');
      sec2.className = 'sp-stat-section';
      const sh2 = document.createElement('div');
      sh2.className = 'sp-stat-section-title';
      sh2.textContent = 'Tier 2 · Portfolio Benchmarking, Loyalty & Ops SLAs (Enterprise+)';
      sec2.appendChild(sh2);

      const kpi2 = document.createElement('div');
      kpi2.className = 'sp-kpi-grid';
      addKpi(kpi2, 'GOPPAR', fmtMoney(cur, ent.goppar), 'Profit per avail room');
      addKpi(kpi2, 'Cancellation Rate', `${ent.cancellationRate}%`, 'Incl. no-shows');
      addKpi(kpi2, 'Avg Length of Stay', `${ent.alos} nts`, 'Per active booking');
      addKpi(kpi2, 'Repeat Guest Rate', `${ent.repeatGuestRate}%`, `${ent.repeatGuests} repeat / ${ent.totalGuests} total`);
      addKpi(kpi2, 'Task Completion', `${ent.taskCompletionRate}%`, `${ent.tasksCompleted}/${ent.tasksTotal} done`);
      addKpi(kpi2, 'Open Maintenance', String(ent.openMaintenance), `${ent.urgentMaintenance} high/critical`);
      sec2.appendChild(kpi2);

      if (ent.propertyBenchmark?.length) {
        const wrap = document.createElement('div');
        wrap.className = 'sp-stat-table-wrap';
        const tbl = document.createElement('table');
        tbl.className = 'sp-stat-table';
        const thead = document.createElement('thead');
        const trH = document.createElement('tr');
        for (const h of ['Property', 'Rooms', 'Occ %', 'ADR', 'RevPAR', 'Revenue', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          trH.appendChild(th);
        }
        thead.appendChild(trH);
        tbl.appendChild(thead);
        const tbody = document.createElement('tbody');
        for (const p of ent.propertyBenchmark) {
          const tr = document.createElement('tr');
          for (const val of [p.name, String(p.rooms), `${p.occupancyRate}%`, fmtMoney(cur, p.adr), fmtMoney(cur, p.revpar), fmtMoney(cur, p.revenue), `${p.cancellationRate}%`]) {
            const td = document.createElement('td');
            td.textContent = val;
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);
        sec2.appendChild(wrap);
      }
      bodyEl.appendChild(sec2);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 GOPPAR, Cancellation & Repeat Guest Rates, Ops SLAs, CSV Export & Multi-Property Benchmarking.', 'Enterprise ($101/mo)', closeDrawer));
    }

    // TIER 3: Chain Scale Forecasting, Lead-Time Cohorts & Commission Savings
    if (payload.scale) {
      const sc = payload.scale;
      const sec3 = document.createElement('div');
      sec3.className = 'sp-stat-section';
      const sh3 = document.createElement('div');
      sh3.className = 'sp-stat-section-title';
      sh3.textContent = 'Tier 3 · 30/60/90-Day Forecast, Cohorts & Commission Savings (Chain Scale+)';
      sec3.appendChild(sh3);

      const kpi3 = document.createElement('div');
      kpi3.className = 'sp-kpi-grid';
      addKpi(kpi3, 'Direct Revenue', fmtMoney(cur, sc.directRevenue), '0% commission');
      addKpi(kpi3, 'Est. OTA Commission', fmtMoney(cur, sc.estimatedOtaCommissionPaid), 'At 15% benchmark');
      addKpi(kpi3, '20% Shift Upside', fmtMoney(cur, sc.potentialSavingsAt20PctShift), 'Annualized savings lever', true);
      sec3.appendChild(kpi3);

      const fWrap = document.createElement('div');
      fWrap.className = 'sp-stat-table-wrap';
      const fTbl = document.createElement('table');
      fTbl.className = 'sp-stat-table';
      const fHead = document.createElement('thead');
      const fHr = document.createElement('tr');
      for (const h of ['Horizon', 'Conservative (-10%)', 'Base Run-Rate', 'Upside (+18%)', 'Est. Net (Base)']) {
        const th = document.createElement('th');
        th.textContent = h;
        fHr.appendChild(th);
      }
      fHead.appendChild(fHr);
      fTbl.appendChild(fHead);
      const fBody = document.createElement('tbody');
      for (const f of sc.forecasts) {
        const tr = document.createElement('tr');
        for (const v of [`${f.horizonDays} Days`, fmtMoney(cur, f.conservative), fmtMoney(cur, f.base), fmtMoney(cur, f.upside), fmtMoney(cur, f.expectedNetBase)]) {
          const td = document.createElement('td');
          td.textContent = v;
          tr.appendChild(td);
        }
        fBody.appendChild(tr);
      }
      fTbl.appendChild(fBody);
      fWrap.appendChild(fTbl);
      sec3.appendChild(fWrap);

      const lb = sc.leadTimeBuckets || {};
      const lbTotal = Math.max(1, (lb.sameDay || 0) + (lb.days1to7 || 0) + (lb.days8to30 || 0) + (lb.days31Plus || 0));
      const lbItems = [
        { label: 'Same-day', count: lb.sameDay || 0, sharePct: Math.round(((lb.sameDay || 0) / lbTotal) * 100) },
        { label: '1–7 days', count: lb.days1to7 || 0, sharePct: Math.round(((lb.days1to7 || 0) / lbTotal) * 100) },
        { label: '8–30 days', count: lb.days8to30 || 0, sharePct: Math.round(((lb.days8to30 || 0) / lbTotal) * 100) },
        { label: '31+ days', count: lb.days31Plus || 0, sharePct: Math.round(((lb.days31Plus || 0) / lbTotal) * 100) },
      ];
      const lbTitle = document.createElement('div');
      lbTitle.className = 'sp-ai-section-label';
      lbTitle.textContent = 'Booking Lead-Time Cohort';
      sec3.appendChild(lbTitle);
      addBarList(sec3, lbItems, 'sp-bar-fill--gold', (x) => x.label, (x) => `${x.count} bookings (${x.sharePct}%)`);

      if (Array.isArray(sc.propertyRanking) && sc.propertyRanking.length > 0) {
        const rTitle = document.createElement('div');
        rTitle.className = 'sp-ai-section-label';
        rTitle.textContent = 'Multi-Property Efficiency Ranking';
        sec3.appendChild(rTitle);

        const rWrap = document.createElement('div');
        rWrap.className = 'sp-stat-table-wrap';
        const rTbl = document.createElement('table');
        rTbl.className = 'sp-stat-table';
        const rHead = document.createElement('thead');
        const rHr = document.createElement('tr');
        for (const h of ['Rank', 'Property', 'Score', 'Occupancy', 'Net Profit', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          rHr.appendChild(th);
        }
        rHead.appendChild(rHr);
        rTbl.appendChild(rHead);
        const rBody = document.createElement('tbody');
        sc.propertyRanking.forEach((p, idx) => {
          const tr = document.createElement('tr');
          for (const v of [
            `#${idx + 1}`,
            p.name,
            `${p.efficiencyScore}/100`,
            `${p.occupancyRate}%`,
            fmtMoney(cur, p.netProfit),
            `${p.cancellationRate}%`,
          ]) {
            const td = document.createElement('td');
            td.textContent = v;
            tr.appendChild(td);
          }
          rBody.appendChild(tr);
        });
        rTbl.appendChild(rBody);
        rWrap.appendChild(rTbl);
        sec3.appendChild(rWrap);
      }

      bodyEl.appendChild(sec3);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 30/60/90-Day Revenue Forecasts, Lead-Time Cohorts, OTA Commission Savings & Efficiency Ranking.', 'Chain Scale ($599/mo)', closeDrawer));
    }

    // TIER 4: Global Sovereign Anomaly Detection & Concentration Risk
    if (payload.sovereign) {
      const sv = payload.sovereign;
      const sec4 = document.createElement('div');
      sec4.className = 'sp-stat-section';
      const sh4 = document.createElement('div');
      sh4.className = 'sp-stat-section-title';
      sh4.textContent = `Tier 4 · Risk & Anomaly Detection Engine (Concentration: ${sv.concentrationRisk} · ${sv.channelConcentrationIndex})`;
      sec4.appendChild(sh4);
      for (const a of sv.anomalies || []) {
        const card = document.createElement('div');
        card.className = `sp-anomaly-card sp-anomaly-card--${a.severity}`;
        const st = document.createElement('strong');
        st.textContent = `[${a.severity.toUpperCase()}] ${a.title}: `;
        card.appendChild(st);
        card.appendChild(document.createTextNode(a.detail));
        sec4.appendChild(card);
      }
      bodyEl.appendChild(sec4);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 Executive Health Index (0–100), Channel Concentration Risk, Automated Anomaly Detection & Boardroom .md Exports.', 'Global Sovereign ($1,999/mo)', closeDrawer));
    }
  }

  function openExecStats() {
    const existing = document.querySelector('.sp-ai-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-ai-backdrop sp-stats-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sp-ai-panel sp-stats-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'StayPilot Executive Statistics');

    const head = document.createElement('div');
    head.className = 'sp-ai-head';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-ai-head-title';
    ht.textContent = '📊 Executive Statistics Suite';
    const hs = document.createElement('div');
    hs.className = 'sp-ai-head-sub';
    hs.textContent = 'Live portfolio analytics scaling from Professional to Global Sovereign';
    hl.appendChild(ht);
    hl.appendChild(hs);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-ai-close';
    closeBtn.setAttribute('aria-label', 'Close Executive Statistics');
    closeBtn.textContent = '×';
    head.appendChild(hl);
    head.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'sp-ai-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const closeDrawer = () => backdrop.remove();
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeDrawer();
    });

    const token = getAuthToken();
    if (!token) {
      renderExecStatsBody(bodyEl, null, 'Please sign in to access Executive Statistics.', closeDrawer);
      return;
    }

    renderExecStatsBody(bodyEl, null, '', closeDrawer);
    fetch('/api/analytics/executive', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!document.body.contains(backdrop)) return;
        if (!res.ok) {
          renderExecStatsBody(bodyEl, null, data.error || 'Upgrade required to unlock Executive Statistics.', closeDrawer);
        } else {
          renderExecStatsBody(bodyEl, data, '', closeDrawer);
          if (data.planKey) {
            updateAiTriggerBadge(data.planKey);
            syncPremiumPlanCards(data.planKey);
          }
        }
      })
      .catch(() => {
        if (document.body.contains(backdrop)) {
          renderExecStatsBody(bodyEl, null, 'Could not load Executive Statistics right now.', closeDrawer);
        }
      });
  }

  window.__spOpenExecStats = openExecStats;

  function ensureAiTrigger() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    if (!dashTourBtn || !dashTourBtn.parentElement) return;
    const actions = dashTourBtn.parentElement;

    if (!actions.querySelector('.sp-qr-trigger')) {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'sp-qr-trigger';
      qBtn.title = 'Scan Guest QR Pass for Fast Check-In';
      qBtn.setAttribute('aria-label', 'Open QR Code Scanner');
      const qSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      qSvg.setAttribute('viewBox', '0 0 24 24');
      qSvg.setAttribute('fill', 'none');
      qSvg.setAttribute('stroke', 'currentColor');
      qSvg.setAttribute('stroke-width', '2.1');
      qSvg.setAttribute('stroke-linecap', 'round');
      qSvg.setAttribute('stroke-linejoin', 'round');
      qSvg.setAttribute('aria-hidden', 'true');
      ['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M7 12h10'].forEach((d) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        qSvg.appendChild(p);
      });
      const qLbl = document.createElement('span');
      qLbl.className = 'sp-qr-trigger-label';
      qLbl.textContent = 'Scan QR';
      qBtn.appendChild(qSvg);
      qBtn.appendChild(qLbl);
      qBtn.addEventListener('click', openQrScanner);
      actions.insertBefore(qBtn, dashTourBtn);
    }

    if (!actions.querySelector('.sp-stats-trigger')) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-stats-trigger';
      sBtn.title = 'Open Executive Statistics Suite (Paid Plans)';
      sBtn.setAttribute('aria-label', 'Open Executive Statistics Suite');
      sBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>' +
        '<span class="sp-stats-trigger-label">Exec Stats</span>';
      sBtn.addEventListener('click', openExecStats);
      actions.insertBefore(sBtn, dashTourBtn);
    }

    const staleAiBtn = actions.querySelector('.sp-ai-trigger');
    if (staleAiBtn) staleAiBtn.remove();

    if (!aiState.lastBadgePlan && !aiState.loadingStatus && getAuthToken()) {
      fetchAiStatus();
    }
  }

  function ensureAiPageBar() {
    document.querySelectorAll('[data-sp-ai-bar]').forEach((el) => el.remove());
  }

  // ---------- Interactive AI-UI Motion Layer ----------
  function mountHeroNeuralCanvas(hero) {
    if (!hero || hero.querySelector('.sp-hero-neural')) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'sp-hero-neural';
    canvas.dataset.spInjected = '1';
    canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const nodes = [];
    const nodeCount = 34;

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: 1.4 + Math.random() * 1.9,
        hue: i % 3 === 0 ? '45,212,191' : i % 3 === 1 ? '56,189,248' : '129,140,248',
      });
    }

    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    const step = () => {
      if (!document.body.contains(canvas)) {
        window.removeEventListener('resize', resize);
        cancelAnimationFrame(rafId);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        a.x = Math.max(0, Math.min(w, a.x));
        a.y = Math.max(0, Math.min(h, a.y));

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            const alpha = (1 - d / 130) * 0.28;
            ctx.strokeStyle = `rgba(${a.hue},${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = `rgba(${a.hue},0.78)`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  // Cursor-based animations intentionally removed per user request.

  // ---------- Extended Motion Pack Helpers ----------
  function ensureAppAurora() {
    if (prefersReducedMotion || document.getElementById('sp-app-aurora')) return;
    const wrap = document.createElement('div');
    wrap.id = 'sp-app-aurora';
    wrap.className = 'sp-app-aurora';
    wrap.setAttribute('aria-hidden', 'true');
    ['1', '2', '3'].forEach((n) => {
      const b = document.createElement('div');
      b.className = `sp-aurora-blob sp-aurora-blob--${n}`;
      wrap.appendChild(b);
    });
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  const titledEls = new WeakSet();
  function enhancePageTitles() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('#root main h1').forEach((h1) => {
      if (titledEls.has(h1)) return;
      titledEls.add(h1);
      h1.classList.add('sp-title-reveal');
    });
  }

  const animatedRows = new WeakSet();
  function enhanceTableRows() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('#root tbody tr').forEach((tr, idx) => {
      if (animatedRows.has(tr)) return;
      animatedRows.add(tr);
      tr.style.setProperty('--sp-r', String(Math.min(idx, 14)));
      tr.classList.add('sp-row-in');
    });
  }

  const countedEls = new WeakSet();
  function animateKpiText(el) {
    if (countedEls.has(el)) return;
    if (el.closest && el.closest('table, input, textarea, select')) return;
    const raw = (el.textContent || '').trim();
    if (!raw || raw.length > 18) return;
    const m = raw.match(/^([^0-9\-]*)(\-?\d[\d,]*(?:\.\d+)?)([^0-9]*)$/);
    if (!m) return;
    const prefix = m[1];
    const numStr = m[2];
    const suffix = m[3];
    // Avoid animating years, IDs, or multi-separator codes
    if (suffix && !['%', '+', 'x', '×', 'K', 'M', 'k', 'm'].includes(suffix.trim())) return;
    const target = parseFloat(numStr.replace(/,/g, ''));
    if (!isFinite(target) || target === 0 || Math.abs(target) > 1e9) return;
    const decimals = numStr.includes('.') ? (numStr.split('.')[1] || '').length : 0;
    const hasComma = numStr.includes(',');
    countedEls.add(el);

    const start = performance.now();
    const duration = 680;
    const formatVal = (v) => {
      const fixed = v.toFixed(decimals);
      if (!hasComma) return fixed;
      const parts = fixed.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return parts.join('.');
    };

    const tick = (now) => {
      if (!document.body.contains(el)) return;
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${prefix}${formatVal(target * eased)}${suffix}`;
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = raw;
        el.classList.add('sp-counter-done');
        setTimeout(() => el.classList.remove('sp-counter-done'), 420);
      }
    };
    requestAnimationFrame(tick);
  }

  function enhanceAnimatedCounters() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('.sp-kpi-value, #root main .tabular-nums.font-bold, #root main .text-2xl.font-bold, #root main .text-3xl.font-bold').forEach((el) => {
      if (el.children && el.children.length > 0) return;
      animateKpiText(el);
    });
  }

  function enhanceCardSparkles() {
    if (prefersReducedMotion) return;
    const targets = document.querySelectorAll('.sp-premium-card--scale, .sp-premium-card--sovereign, .sp-ai-bar');
    targets.forEach((card) => {
      if (card.dataset.spSparkled === '1') return;
      card.dataset.spSparkled = '1';
      const layer = document.createElement('div');
      layer.className = 'sp-twinkle-layer';
      layer.dataset.spInjected = '1';
      layer.setAttribute('aria-hidden', 'true');
      const isGold = card.classList.contains('sp-premium-card--sovereign');
      const positions = [
        [10, 18, 2.8, 0.2],
        [86, 14, 3.4, 1.1],
        [74, 78, 3.1, 0.6],
        [22, 82, 3.8, 1.7],
        [52, 26, 2.6, 2.2],
      ];
      positions.forEach(([x, y, dur, dl], idx) => {
        const dot = document.createElement('span');
        dot.className = 'sp-twinkle';
        dot.style.left = `${x}%`;
        dot.style.top = `${y}%`;
        dot.style.color = isGold ? (idx % 2 === 0 ? '#fde047' : '#f59e0b') : idx % 2 === 0 ? '#5eead4' : '#818cf8';
        dot.style.setProperty('--sp-dur', `${dur}s`);
        dot.style.setProperty('--sp-dl', `${dl}s`);
        layer.appendChild(dot);
      });
      card.insertBefore(layer, card.firstChild);
    });
  }

  // ---------- Orchestrator ----------
  let scanTimer = null;
  function safeRun(fn) {
    try {
      fn();
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[StayPilot]', err);
      }
    }
  }

  function runScan() {
    const root = document.getElementById('root');
    if (!root) return;
    safeRun(ensureBars);
    safeRun(ensureAppAurora);
    safeRun(ensureViewSwitcher);
    safeRun(ensureAiTrigger);
    safeRun(ensureAiPageBar);
    safeRun(updateScrollBar);
    safeRun(enhanceHero);
    safeRun(enhancePageTitles);
    safeRun(enhanceTableRows);
    safeRun(enhanceAnimatedCounters);
    safeRun(enhancePricingGrids);
    safeRun(enhanceCardSparkles);
    safeRun(enhanceGeneralCards);
    safeRun(enhanceGuestModals);
    safeRun(() => enhanceButtons(root));
  }

  // Throttle (do not reset an already-pending timer) so frequent DOM updates
  // like loading spinners can never starve runScan / enhancePricingGrids.
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      runScan();
    }, 50);
  }

  function bindBillingPlanSwitchSync() {
    document.addEventListener(
      'click',
      (ev) => {
        if (!isBillingRoute()) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn || btn.closest('[data-sp-premium]')) return;
        if (!btn.closest('.grid')) return;
        const label = (btn.textContent || '').trim();
        if (!/^(Switch to |Downgrade)/i.test(label)) return;
        [350, 900, 1800, 3000, 4500].forEach((ms) => {
          setTimeout(() => {
            safeRun(enhancePricingGrids);
            if (getAuthToken()) {
              fetchAiStatus();
            }
          }, ms);
        });
      },
      true
    );
  }

  function isOnlySpInjectedMutation(mutation) {
    const nodes = mutation.addedNodes;
    if (!nodes || nodes.length === 0) return true;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.nodeType !== 1) return false;
      if (!n.dataset || n.dataset.spInjected !== '1') {
        if (!n.closest || !n.closest('[data-sp-injected="1"]')) {
          return false;
        }
      }
    }
    return true;
  }

  // ---------- Guest QR Check-In Pass & Camera Scanner ----------
  function showQrToast(message, isError) {
    const el = document.createElement('div');
    el.className = `sp-qr-toast${isError ? ' is-error' : ''}`;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.textContent = message;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-show'));
    setTimeout(() => {
      el.classList.remove('is-show');
      setTimeout(() => el.remove(), 320);
    }, 3200);
  }

  function playScanChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      setTimeout(() => ctx.close().catch(() => {}), 350);
    } catch {}
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load QR image.'));
      img.src = src;
    });
  }

  async function buildBrandedPassPng(passData) {
    const canvas = document.createElement('canvas');
    const W = 760;
    const H = 1040;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Outer white card with subtle border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Header gradient
    const grad = ctx.createLinearGradient(0, 0, W, 240);
    grad.addColorStop(0, '#0b192c');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 240);

    // Decorative teal glow ring
    ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
    ctx.beginPath();
    ctx.arc(W - 80, 60, 140, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 19px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STAYPILOT  ·  GUEST CHECK-IN PASS', W / 2, 74);

    const gName = [passData.guest?.firstName, passData.guest?.lastName].filter(Boolean).join(' ').trim() || 'Valued Guest';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px Inter, system-ui, sans-serif';
    const clippedName = gName.length > 26 ? `${gName.slice(0, 25)}…` : gName;
    ctx.fillText(clippedName, W / 2, 142);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(passData.orgName || 'StayPilot Hospitality', W / 2, 190);

    // White QR frame card
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    const boxSize = 516;
    const bx = (W - boxSize) / 2;
    const by = 290;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(bx, by, boxSize, boxSize, 28);
    } else {
      ctx.rect(bx, by, boxSize, boxSize);
    }
    ctx.fill();
    ctx.stroke();

    const qrImg = await loadImageElement(passData.qrDataUrl);
    ctx.drawImage(qrImg, bx + 28, by + 28, boxSize - 56, boxSize - 56);

    // Short pass code pill text
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(passData.shortCode || 'SP-PASS', W / 2, 876);

    ctx.fillStyle = '#475569';
    ctx.font = '500 21px Inter, system-ui, sans-serif';
    ctx.fillText('Present this QR pass at front desk check-in', W / 2, 922);

    // Bottom accent bar
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(0, H - 18, W, 18);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    const issued = new Date(passData.issuedAt || Date.now()).toLocaleDateString();
    ctx.fillText(`Issued ${issued}  ·  Powered by StayPilot`, W / 2, 982);

    return canvas.toDataURL('image/png');
  }

  function triggerDataUrlDownload(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function openGuestQrPass(guestInfo, isAutoNew) {
    if (!guestInfo || !guestInfo.id) return;
    const existing = document.getElementById('sp-qr-pass-modal');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'sp-qr-pass-modal';
    backdrop.className = 'sp-qr-backdrop';
    backdrop.dataset.spInjected = '1';

    const card = document.createElement('div');
    card.className = 'sp-qr-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Guest QR Check-In Pass');

    const head = document.createElement('div');
    head.className = 'sp-qr-card-head';

    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'sp-qr-kicker';
    kicker.textContent = isAutoNew ? 'Guest Created · Pass Ready' : 'Guest Check-In Pass';
    const title = document.createElement('h3');
    title.className = 'sp-qr-title';
    const fullName = [guestInfo.firstName, guestInfo.lastName].filter(Boolean).join(' ').trim() || 'Guest Profile';
    title.textContent = fullName;
    titleWrap.appendChild(kicker);
    titleWrap.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-qr-close';
    closeBtn.setAttribute('aria-label', 'Close QR pass');
    closeBtn.textContent = '×';

    head.appendChild(titleWrap);
    head.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'sp-qr-card-body';

    const statusEl = document.createElement('div');
    statusEl.className = 'sp-qr-loading';
    statusEl.textContent = 'Generating secure check-in QR pass…';
    body.appendChild(statusEl);

    card.appendChild(head);
    card.appendChild(body);
    backdrop.appendChild(card);

    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);

    const token = getAuthToken();
    fetch(`/api/qr/guest/${encodeURIComponent(guestInfo.id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not generate QR pass.');
        return data;
      })
      .then((data) => {
        body.textContent = '';
        if (!isSafePreviewUrl(data.qrDataUrl)) {
          throw new Error('Invalid QR image returned by server.');
        }

        const displayName =
          [data.guest?.firstName, data.guest?.lastName].filter(Boolean).join(' ').trim() || fullName;
        title.textContent = displayName;

        const passFrame = document.createElement('div');
        passFrame.className = 'sp-qr-pass-frame';

        const qrImg = document.createElement('img');
        qrImg.className = 'sp-qr-image';
        qrImg.src = data.qrDataUrl;
        qrImg.alt = `QR Check-In Pass for ${displayName}`;
        passFrame.appendChild(qrImg);

        const codeLine = document.createElement('div');
        codeLine.className = 'sp-qr-short-code';
        codeLine.textContent = data.shortCode || 'SP-PASS';
        passFrame.appendChild(codeLine);

        const metaLine = document.createElement('div');
        metaLine.className = 'sp-qr-pass-meta';
        metaLine.textContent = `${data.orgName || 'StayPilot'} · Scan at front desk for instant check-in`;
        passFrame.appendChild(metaLine);

        body.appendChild(passFrame);

        const safeSlug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guest';

        const btnGrid = document.createElement('div');
        btnGrid.className = 'sp-qr-actions';

        const dlCardBtn = document.createElement('button');
        dlCardBtn.type = 'button';
        dlCardBtn.className = 'sp-qr-btn sp-qr-btn--primary';
        dlCardBtn.textContent = 'Download Pass (PNG)';
        dlCardBtn.addEventListener('click', async () => {
          dlCardBtn.disabled = true;
          const prev = dlCardBtn.textContent;
          dlCardBtn.textContent = 'Preparing…';
          try {
            const cardPng = await buildBrandedPassPng(data);
            triggerDataUrlDownload(cardPng, `staypilot-pass-${safeSlug}.png`);
            showQrToast('Guest QR pass downloaded!');
          } catch {
            triggerDataUrlDownload(data.qrDataUrl, `staypilot-qr-${safeSlug}.png`);
            showQrToast('QR code downloaded!');
          } finally {
            dlCardBtn.disabled = false;
            dlCardBtn.textContent = prev;
          }
        });

        const dlRawBtn = document.createElement('button');
        dlRawBtn.type = 'button';
        dlRawBtn.className = 'sp-qr-btn';
        dlRawBtn.textContent = 'QR Only (PNG)';
        dlRawBtn.addEventListener('click', () => {
          triggerDataUrlDownload(data.qrDataUrl, `staypilot-qr-${safeSlug}.png`);
          showQrToast('QR image downloaded!');
        });

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'sp-qr-btn';
        copyBtn.textContent = 'Copy Pass Code';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(data.passCode);
            showQrToast('Pass code copied to clipboard!');
          } catch {
            showQrToast('Could not copy automatically — please download the pass.', true);
          }
        });

        const scanNowBtn = document.createElement('button');
        scanNowBtn.type = 'button';
        scanNowBtn.className = 'sp-qr-btn';
        scanNowBtn.textContent = 'Open Scanner';
        scanNowBtn.addEventListener('click', () => {
          close();
          openQrScanner();
        });

        btnGrid.appendChild(dlCardBtn);
        btnGrid.appendChild(dlRawBtn);
        btnGrid.appendChild(copyBtn);
        btnGrid.appendChild(scanNowBtn);
        body.appendChild(btnGrid);

        // ---------- Automatic Email QR Pass (No Gmail Sign-In Needed) ----------
        const emailBox = document.createElement('div');
        emailBox.className = 'sp-qr-email-box';

        const emailHead = document.createElement('div');
        emailHead.className = 'sp-qr-email-head';
        const emailTitle = document.createElement('div');
        emailTitle.className = 'sp-qr-email-title';
        emailTitle.textContent = 'Email QR Pass to Guest';
        const emailSub = document.createElement('div');
        emailSub.className = 'sp-qr-email-sub';
        emailSub.textContent = 'Sends automatically as a styled boarding-pass email with the QR code embedded — no account sign-in needed.';
        emailHead.appendChild(emailTitle);
        emailHead.appendChild(emailSub);
        emailBox.appendChild(emailHead);

        const recipientRow = document.createElement('div');
        recipientRow.className = 'sp-qr-email-row';
        const emailInput = document.createElement('input');
        emailInput.type = 'email';
        emailInput.className = 'sp-qr-email-input';
        emailInput.placeholder = 'guest@example.com';
        emailInput.setAttribute('aria-label', 'Guest recipient email');
        emailInput.value = (data.guest?.email || guestInfo.email || '').trim();

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'sp-qr-btn sp-qr-email-preview-btn';
        previewBtn.textContent = 'Preview Email';
        recipientRow.appendChild(emailInput);
        recipientRow.appendChild(previewBtn);
        emailBox.appendChild(recipientRow);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'sp-qr-email-preview-wrap';
        previewWrap.hidden = true;
        emailBox.appendChild(previewWrap);

        const emailActionSlot = document.createElement('div');
        emailActionSlot.className = 'sp-qr-email-actions';
        emailBox.appendChild(emailActionSlot);

        const emailStatus = document.createElement('div');
        emailStatus.className = 'sp-qr-email-status';
        emailStatus.hidden = true;
        emailBox.appendChild(emailStatus);

        const guestKey = String(data.guest?.id || guestInfo.id);
        let previewLoaded = false;

        function setEmailStatus(msg, kind) {
          if (!msg) {
            emailStatus.hidden = true;
            emailStatus.textContent = '';
            emailStatus.className = 'sp-qr-email-status';
            return;
          }
          emailStatus.hidden = false;
          emailStatus.className = `sp-qr-email-status${kind ? ` sp-qr-email-status--${kind}` : ''}`;
          emailStatus.textContent = msg;
        }

        async function loadEmailPreview() {
          previewWrap.textContent = '';
          const loadingNote = document.createElement('div');
          loadingNote.className = 'sp-qr-loading';
          loadingNote.textContent = 'Building email preview…';
          previewWrap.appendChild(loadingNote);
          previewWrap.hidden = false;
          previewBtn.textContent = 'Hide Preview';
          try {
            const authTok = getAuthToken();
            const res = await fetch('/api/qr/email/preview', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(authTok ? { Authorization: `Bearer ${authTok}` } : {}),
              },
              body: JSON.stringify({
                guestId: guestKey,
                to: emailInput.value.trim(),
              }),
            });
            const pData = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(pData.error || 'Could not load preview.');
            previewLoaded = true;
            previewWrap.textContent = '';
            const subjBar = document.createElement('div');
            subjBar.className = 'sp-qr-email-subject';
            subjBar.textContent = `Subject: ${pData.subject || 'Your Express Check-In QR Pass'}`;
            const frame = document.createElement('iframe');
            frame.className = 'sp-qr-email-iframe';
            frame.setAttribute('sandbox', '');
            frame.setAttribute('title', 'Guest QR Pass Email Preview');
            frame.srcdoc = String(pData.previewHtml || '');
            previewWrap.appendChild(subjBar);
            previewWrap.appendChild(frame);
          } catch (err) {
            previewWrap.textContent = '';
            const eDiv = document.createElement('div');
            eDiv.className = 'sp-qr-error';
            eDiv.textContent = err instanceof Error ? err.message : 'Could not load preview.';
            previewWrap.appendChild(eDiv);
          }
        }

        previewBtn.addEventListener('click', () => {
          if (!previewWrap.hidden) {
            previewWrap.hidden = true;
            previewBtn.textContent = 'Preview Email';
            return;
          }
          if (previewLoaded && previewWrap.querySelector('iframe')) {
            previewWrap.hidden = false;
            previewBtn.textContent = 'Hide Preview';
            return;
          }
          loadEmailPreview();
        });

        function buildGuestEmailHref(kind) {
          const recipient = emailInput.value.trim();
          const guestName = String(data.guest?.name || guestInfo.name || 'Guest').trim();
          const shortCodeText = `SP-${guestKey.slice(0, 8).toUpperCase()}`;
          const subject = `Your Express Check-In QR Pass (${shortCodeText})`;
          const bodyText = [
            `Hi ${guestName},`,
            '',
            `Your StayPilot express check-in pass code is: ${shortCodeText}`,
            'Please download or present your QR pass at the front desk when arriving.',
            '',
            'We look forward to welcoming you!',
          ].join('\n');
          if (kind === 'gmail') {
            return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipient)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
          }
          return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
        }

        function renderEmailControls() {
          emailActionSlot.textContent = '';
          const gmailLink = document.createElement('a');
          gmailLink.className = 'sp-qr-btn sp-qr-btn--primary sp-qr-send-email-btn';
          gmailLink.href = buildGuestEmailHref('gmail');
          gmailLink.target = '_blank';
          gmailLink.rel = 'noopener noreferrer';
          gmailLink.textContent = 'Open in Gmail ↗';
          gmailLink.addEventListener('click', (ev) => {
            const recipient = emailInput.value.trim();
            if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
              ev.preventDefault();
              setEmailStatus('Please enter a valid guest email address first.', 'error');
              emailInput.focus();
              return;
            }
            gmailLink.href = buildGuestEmailHref('gmail');
            setEmailStatus('', '');
          });

          const mailtoLink = document.createElement('a');
          mailtoLink.className = 'sp-qr-btn';
          mailtoLink.href = buildGuestEmailHref('mailto');
          mailtoLink.textContent = 'Mail App';
          mailtoLink.addEventListener('click', (ev) => {
            const recipient = emailInput.value.trim();
            if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
              ev.preventDefault();
              setEmailStatus('Please enter a valid guest email address first.', 'error');
              emailInput.focus();
              return;
            }
            mailtoLink.href = buildGuestEmailHref('mailto');
            setEmailStatus('', '');
          });

          emailActionSlot.appendChild(gmailLink);
          emailActionSlot.appendChild(mailtoLink);
        }

        emailInput.addEventListener('input', () => {
          const links = emailActionSlot.querySelectorAll('a');
          if (links[0]) links[0].href = buildGuestEmailHref('gmail');
          if (links[1]) links[1].href = buildGuestEmailHref('mailto');
        });

        renderEmailControls();
        if (isAutoNew && emailInput.value.trim()) {
          loadEmailPreview();
        }
        body.appendChild(emailBox);
      })
      .catch((err) => {
        body.textContent = '';
        const errBox = document.createElement('div');
        errBox.className = 'sp-qr-error';
        errBox.textContent = err instanceof Error ? err.message : 'Could not load QR pass.';
        body.appendChild(errBox);
      });
  }

  let jsQrPromise = null;
  function ensureJsQrLoaded() {
    if (typeof window.jsQR === 'function') return Promise.resolve(window.jsQR);
    if (jsQrPromise) return jsQrPromise;
    jsQrPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = './vendor/jsqr.js';
      s.async = true;
      s.onload = () => resolve(typeof window.jsQR === 'function' ? window.jsQR : null);
      s.onerror = () => {
        jsQrPromise = null;
        resolve(null);
      };
      document.head.appendChild(s);
    });
    return jsQrPromise;
  }

  async function decodeQrFromCanvas(canvas, detector) {
    if (detector) {
      try {
        const codes = await detector.detect(canvas);
        if (codes && codes.length && codes[0].rawValue) {
          return String(codes[0].rawValue);
        }
      } catch {}
    }
    const jsQR = await ensureJsQrLoaded();
    if (jsQR) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (result && result.data) return String(result.data);
    }
    return null;
  }

  function openQrScanner() {
    const existing = document.getElementById('sp-qr-scanner-modal');
    if (existing) existing.remove();

    let stream = null;
    let scanTimer = null;
    let facingMode = 'environment';
    let torchOn = false;
    let busyVerifying = false;
    let closed = false;
    let detector = null;
    if (typeof window.BarcodeDetector === 'function') {
      try {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    ensureJsQrLoaded();

    const backdrop = document.createElement('div');
    backdrop.id = 'sp-qr-scanner-modal';
    backdrop.className = 'sp-qr-backdrop';
    backdrop.dataset.spInjected = '1';

    const card = document.createElement('div');
    card.className = 'sp-qr-card sp-qr-card--scanner';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'QR Code Scanner for Guest Check-In');

    // Header
    const head = document.createElement('div');
    head.className = 'sp-qr-card-head';
    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'sp-qr-kicker';
    kicker.textContent = 'Fast Check-In & Identity Verification';
    const title = document.createElement('h3');
    title.className = 'sp-qr-title';
    title.textContent = 'Scan Guest QR Pass';
    titleWrap.appendChild(kicker);
    titleWrap.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-qr-close';
    closeBtn.setAttribute('aria-label', 'Close QR scanner');
    closeBtn.textContent = '×';
    head.appendChild(titleWrap);
    head.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'sp-qr-card-body';

    // Camera view container
    const camView = document.createElement('div');
    camView.className = 'sp-qr-cam-view';

    const stage = document.createElement('div');
    stage.className = 'sp-qr-stage';

    const video = document.createElement('video');
    video.setAttribute('autoplay', '');
    video.setAttribute('playsinline', '');
    video.muted = true;

    const overlay = document.createElement('div');
    overlay.className = 'sp-qr-reticle';
    const laser = document.createElement('div');
    laser.className = 'sp-qr-laser';
    overlay.appendChild(laser);

    const camMsg = document.createElement('div');
    camMsg.className = 'sp-qr-cam-status';
    camMsg.textContent = 'Starting camera…';

    stage.appendChild(video);
    stage.appendChild(overlay);
    stage.appendChild(camMsg);

    const controls = document.createElement('div');
    controls.className = 'sp-qr-controls';

    const flipBtn = document.createElement('button');
    flipBtn.type = 'button';
    flipBtn.className = 'sp-qr-btn';
    flipBtn.textContent = 'Flip Camera';

    const torchBtn = document.createElement('button');
    torchBtn.type = 'button';
    torchBtn.className = 'sp-qr-btn';
    torchBtn.textContent = 'Flashlight';
    torchBtn.hidden = true;

    const uploadLabel = document.createElement('button');
    uploadLabel.type = 'button';
    uploadLabel.className = 'sp-qr-btn';
    uploadLabel.textContent = 'Upload QR Image';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;

    controls.appendChild(flipBtn);
    controls.appendChild(torchBtn);
    controls.appendChild(uploadLabel);
    controls.appendChild(fileInput);

    // Manual code fallback form
    const manualForm = document.createElement('form');
    manualForm.className = 'sp-qr-manual';
    const manualInput = document.createElement('input');
    manualInput.type = 'text';
    manualInput.className = 'sp-qr-input';
    manualInput.placeholder = 'Or enter pass code / booking ref (e.g., SP-AB12C)';
    manualInput.setAttribute('aria-label', 'Pass code or booking reference');
    const manualBtn = document.createElement('button');
    manualBtn.type = 'submit';
    manualBtn.className = 'sp-qr-btn sp-qr-btn--primary';
    manualBtn.textContent = 'Verify';
    manualForm.appendChild(manualInput);
    manualForm.appendChild(manualBtn);

    const scanError = document.createElement('div');
    scanError.className = 'sp-qr-error';
    scanError.hidden = true;

    camView.appendChild(stage);
    camView.appendChild(controls);
    camView.appendChild(manualForm);
    camView.appendChild(scanError);

    // Verification result container
    const resultView = document.createElement('div');
    resultView.className = 'sp-qr-result';
    resultView.hidden = true;

    body.appendChild(camView);
    body.appendChild(resultView);

    card.appendChild(head);
    card.appendChild(body);
    backdrop.appendChild(card);

    const offscreen = document.createElement('canvas');

    function stopCamera() {
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      torchOn = false;
      torchBtn.classList.remove('is-active');
    }

    function onKey(ev) {
      if (ev.key === 'Escape') closeAll();
    }

    function closeAll() {
      closed = true;
      document.removeEventListener('keydown', onKey);
      stopCamera();
      backdrop.remove();
    }

    function showScanErr(msg) {
      if (!msg) {
        scanError.hidden = true;
        scanError.textContent = '';
      } else {
        scanError.hidden = false;
        scanError.textContent = msg;
      }
    }

    function renderVerificationResult(data) {
      stopCamera();
      camView.hidden = true;
      resultView.hidden = false;
      resultView.textContent = '';

      const banner = document.createElement('div');
      banner.className = 'sp-qr-verified-banner';
      const badge = document.createElement('span');
      badge.className = 'sp-qr-badge-ok';
      badge.textContent = data.sigVerified ? '✓ Authentic Pass Verified' : '✓ Guest Pass Found';
      const codeSpan = document.createElement('span');
      codeSpan.className = 'sp-qr-short-pill';
      codeSpan.textContent = data.shortCode || '';
      banner.appendChild(badge);
      if (data.shortCode) banner.appendChild(codeSpan);
      resultView.appendChild(banner);

      const g = data.guest;
      if (g) {
        const gCard = document.createElement('div');
        gCard.className = 'sp-qr-guest-box';
        const gName = [g.firstName, g.lastName].filter(Boolean).join(' ').trim() || 'Guest';
        const gTitle = document.createElement('div');
        gTitle.className = 'sp-qr-guest-name';
        gTitle.textContent = gName;
        gCard.appendChild(gTitle);

        const contactParts = [g.email, g.phone, g.nationality].filter(Boolean);
        if (contactParts.length) {
          const gSub = document.createElement('div');
          gSub.className = 'sp-qr-guest-sub';
          gSub.textContent = contactParts.join(' · ');
          gCard.appendChild(gSub);
        }

        // Identity verification section (shows saved local ID photo + ID type/number)
        const localDoc = window.__spGuestDocs ? window.__spGuestDocs.get(g.id) : null;
        const idTypeVal = g.idType || (localDoc && localDoc.idType) || '';
        const idNumVal = g.idNumber || (localDoc && localDoc.idNumber) || '';

        const idRow = document.createElement('div');
        idRow.className = 'sp-qr-id-row';

        if (localDoc && localDoc.dataUrl && isSafePreviewUrl(localDoc.dataUrl)) {
          if (localDoc.mimeType === 'application/pdf') {
            const pdfBadge = document.createElement('span');
            pdfBadge.className = 'sp-id-pdf-badge';
            pdfBadge.textContent = 'PDF ID';
            idRow.appendChild(pdfBadge);
          } else {
            const thumb = document.createElement('img');
            thumb.className = 'sp-qr-id-thumb';
            thumb.src = localDoc.dataUrl;
            thumb.alt = 'Saved guest ID photo';
            thumb.title = 'Click to enlarge ID';
            thumb.addEventListener('click', () => openLightbox(localDoc));
            idRow.appendChild(thumb);
          }
        }

        const idMeta = document.createElement('div');
        idMeta.className = 'sp-qr-id-meta';
        const idLabel = document.createElement('div');
        idLabel.className = 'sp-qr-id-label';
        idLabel.textContent = idTypeVal || idNumVal ? 'ID on File' : 'No ID recorded yet';
        const idVal = document.createElement('div');
        idVal.className = 'sp-qr-id-val';
        idVal.textContent = [idTypeVal, idNumVal].filter(Boolean).join(' · ') || 'Verify physical ID below before check-in';
        idMeta.appendChild(idLabel);
        idMeta.appendChild(idVal);
        idRow.appendChild(idMeta);
        gCard.appendChild(idRow);

        // Quick optional ID capture/input right during check-in
        const idEditRow = document.createElement('div');
        idEditRow.className = 'sp-qr-id-inputs';
        const typeSelect = document.createElement('select');
        typeSelect.className = 'sp-qr-input';
        typeSelect.setAttribute('aria-label', 'Verify ID type');
        ['', 'Passport', "Driver's License", 'National ID', 'Visa', 'Other'].forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = opt || 'ID Type (optional)';
          typeSelect.appendChild(o);
        });
        typeSelect.value = idTypeVal;
        const numInput = document.createElement('input');
        numInput.type = 'text';
        numInput.className = 'sp-qr-input';
        numInput.placeholder = 'Document # (optional)';
        numInput.value = idNumVal;
        numInput.setAttribute('aria-label', 'Verify ID number');
        idEditRow.appendChild(typeSelect);
        idEditRow.appendChild(numInput);
        gCard.appendChild(idEditRow);

        gCard._getIdFields = () => ({
          idType: typeSelect.value.trim(),
          idNumber: numInput.value.trim(),
        });
        resultView.appendChild(gCard);
      }

      const bList = Array.isArray(data.bookings) ? data.bookings : [];
      const bSectionTitle = document.createElement('div');
      bSectionTitle.className = 'sp-qr-section-title';
      bSectionTitle.textContent = `Bookings (${bList.length})`;
      resultView.appendChild(bSectionTitle);

      if (!bList.length) {
        const empty = document.createElement('div');
        empty.className = 'sp-qr-empty';
        empty.textContent = 'No bookings are linked to this guest yet. Create a booking on the Bookings page first.';
        resultView.appendChild(empty);
      } else {
        const gCardRef = resultView.querySelector('.sp-qr-guest-box');
        bList.forEach((b) => {
          const row = document.createElement('div');
          row.className = 'sp-qr-booking-card';

          const top = document.createElement('div');
          top.className = 'sp-qr-booking-top';
          const refEl = document.createElement('strong');
          refEl.textContent = `${b.reference || 'Booking'} · ${b.propertyName || 'Property'}`;
          const stEl = document.createElement('span');
          stEl.className = `sp-qr-status sp-qr-status--${b.status}`;
          stEl.textContent = b.status.replace(/_/g, ' ');
          top.appendChild(refEl);
          top.appendChild(stEl);
          row.appendChild(top);

          const detail = document.createElement('div');
          detail.className = 'sp-qr-booking-meta';
          const unit = [b.roomLabel, b.bedLabel].filter(Boolean).join(' · ') || 'Unassigned unit';
          const balText = b.balanceDue > 0 ? `Balance due: ${b.currency} ${b.balanceDue.toFixed(2)}` : 'Paid in full';
          detail.textContent = `${unit} · ${b.checkInDate} → ${b.checkOutDate} (${b.nights}n) · ${balText}`;
          row.appendChild(detail);

          if (b.canCheckIn) {
            const ciBtn = document.createElement('button');
            ciBtn.type = 'button';
            ciBtn.className = 'sp-qr-btn sp-qr-btn--primary sp-qr-checkin-btn';
            ciBtn.textContent = '✓ Verify Identity & Check In Now';
            ciBtn.addEventListener('click', async () => {
              ciBtn.disabled = true;
              ciBtn.textContent = 'Checking in…';
              try {
                const idFields = gCardRef && typeof gCardRef._getIdFields === 'function' ? gCardRef._getIdFields() : {};
                const token = getAuthToken();
                const res = await fetch('/api/qr/checkin', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    bookingId: b.id,
                    guestId: g ? g.id : '',
                    idType: idFields.idType || '',
                    idNumber: idFields.idNumber || '',
                  }),
                });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(out.error || 'Check-in failed.');
                stEl.className = 'sp-qr-status sp-qr-status--checked_in';
                stEl.textContent = 'checked in';
                ciBtn.className = 'sp-qr-btn sp-qr-btn--success sp-qr-checkin-btn';
                ciBtn.textContent = '✓ Checked In';
                playScanChime();
                showQrToast(out.message || 'Guest checked in!');
              } catch (err) {
                ciBtn.disabled = false;
                ciBtn.textContent = '✓ Verify Identity & Check In Now';
                showQrToast(err instanceof Error ? err.message : 'Check-in failed.', true);
              }
            });
            row.appendChild(ciBtn);
          }

          resultView.appendChild(row);
        });
      }

      const foot = document.createElement('div');
      foot.className = 'sp-qr-result-foot';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sp-qr-btn';
      nextBtn.textContent = 'Scan Next Guest';
      nextBtn.addEventListener('click', () => {
        resultView.hidden = true;
        camView.hidden = false;
        showScanErr('');
        manualInput.value = '';
        startCamera();
      });
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'sp-qr-btn sp-qr-btn--primary';
      doneBtn.textContent = 'Done';
      doneBtn.addEventListener('click', closeAll);
      foot.appendChild(nextBtn);
      foot.appendChild(doneBtn);
      resultView.appendChild(foot);
    }

    async function verifyCode(rawCode) {
      const code = String(rawCode || '').trim();
      if (!code || busyVerifying) return;
      busyVerifying = true;
      showScanErr('');
      camMsg.textContent = 'Verifying pass…';
      try {
        const token = getAuthToken();
        if (!token) {
          throw new Error('Please sign in first to scan and check in guests.');
        }
        const res = await fetch('/api/qr/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not verify QR pass.');
        playScanChime();
        renderVerificationResult(data);
      } catch (err) {
        showScanErr(err instanceof Error ? err.message : 'Verification failed.');
        camMsg.textContent = 'Point camera at guest QR code';
      } finally {
        busyVerifying = false;
      }
    }

    function scheduleFrame() {
      if (closed || !stream) return;
      scanTimer = setTimeout(async () => {
        if (closed || !stream) return;
        if (!busyVerifying && video.readyState >= 2 && video.videoWidth > 0) {
          const maxW = 640;
          const scale = Math.min(1, maxW / video.videoWidth);
          offscreen.width = Math.max(1, Math.round(video.videoWidth * scale));
          offscreen.height = Math.max(1, Math.round(video.videoHeight * scale));
          const ctx = offscreen.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
          const decoded = await decodeQrFromCanvas(offscreen, detector);
          if (decoded) {
            await verifyCode(decoded);
            if (!resultView.hidden) return;
          }
        }
        scheduleFrame();
      }, 150);
    }

    async function startCamera() {
      stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        camMsg.textContent = 'Camera unavailable — upload a QR image or enter the code below.';
        return;
      }
      camMsg.textContent = 'Starting camera…';
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (closed) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play().catch(() => {});
        camMsg.textContent = 'Align the guest QR pass inside the frame';

        const track = stream.getVideoTracks()[0];
        const caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : {};
        torchBtn.hidden = !caps || !caps.torch;
        scheduleFrame();
      } catch {
        camMsg.textContent = 'Camera permission denied or unavailable — upload a QR image or enter the code below.';
      }
    }

    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startCamera();
    });

    torchBtn.addEventListener('click', async () => {
      const track = stream && stream.getVideoTracks()[0];
      if (!track || typeof track.applyConstraints !== 'function') return;
      try {
        torchOn = !torchOn;
        await track.applyConstraints({ advanced: [{ torch: torchOn }] });
        torchBtn.classList.toggle('is-active', torchOn);
      } catch {
        torchOn = false;
      }
    });

    uploadLabel.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      showScanErr('');
      try {
        const objUrl = URL.createObjectURL(f);
        try {
          const img = await loadImageElement(objUrl);
          const maxW = 1024;
          const scale = Math.min(1, maxW / Math.max(img.width, img.height, 1));
          offscreen.width = Math.max(1, Math.round(img.width * scale));
          offscreen.height = Math.max(1, Math.round(img.height * scale));
          offscreen.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, offscreen.width, offscreen.height);
          const decoded = await decodeQrFromCanvas(offscreen, detector);
          if (!decoded) {
            throw new Error('No readable QR code was found in that image.');
          }
          await verifyCode(decoded);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      } catch (err) {
        showScanErr(err instanceof Error ? err.message : 'Could not read QR image.');
      }
    });

    manualForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      verifyCode(manualInput.value);
    });

    closeBtn.addEventListener('click', closeAll);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeAll();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    startCamera();
  }

  window.__spQrPass = {
    openScanner: openQrScanner,
    openGuestPass: (guest) => openGuestQrPass(guest, false),
    onGuestCreated: (guest) => {
      if (!guest || !guest.id) return;
      setTimeout(() => openGuestQrPass(guest, true), 260);
    },
  };

  function init() {
    ensureBars();
    ensureAppAurora();
    bindModalDismiss();
    bindBillingPlanSwitchSync();
    runScan();
    showPendingToast();
    window.addEventListener(
      'scroll',
      () => {
        updateScrollBar();
        updateHeroParallax();
      },
      { passive: true }
    );
    window.addEventListener('hashchange', () => {
      cleanupInjected();
      setTimeout(() => {
        applyRouteEntrance();
        runScan();
      }, 90);
    });

    const root = document.getElementById('root');
    if (root && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.addedNodes && m.addedNodes.length > 0 && !isOnlySpInjectedMutation(m)) {
            scheduleScan();
            return;
          }
        }
      });
      mo.observe(root, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
