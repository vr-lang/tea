// Conditional popover polyfill for older browsers
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

export function initSiteChrome({ activePage = 'home', heroRevealMode = false } = {}) {
  const header = document.getElementById('bar');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  const menuBtn = header?.querySelector('.menu-button');

  // Set aria-current="page" on matching nav link
  if (menu) {
    const links = menu.querySelectorAll('a[data-page]');
    links.forEach((a) => {
      if (a.dataset.page === activePage) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  // Responsive inline <-> popover measurement
  if (header && inner && menu) {
    let lastHeaderWidth = 0;

    function syncNavLayout() {
      const w = header.clientWidth;
      const isWideNow = header.classList.contains('is-wide');
      if (!isWideNow && w <= lastHeaderWidth && lastHeaderWidth > 0) {
        return;
      }
      lastHeaderWidth = w;

      const wasOpen = !isWideNow && menu.matches(':popover-open');
      header.classList.add('is-measuring');
      header.classList.add('is-wide');
      menu.removeAttribute('popover');

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      if (!fits) {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen && typeof menu.showPopover === 'function') {
          try { menu.showPopover(); } catch {}
        }
      }

      requestAnimationFrame(() => header.classList.remove('is-measuring'));
    }

    const ro = new ResizeObserver(syncNavLayout);
    ro.observe(header);
    ro.observe(menu);
    document.fonts?.ready?.then(syncNavLayout);
    syncNavLayout();

    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', 'false');
      menu.addEventListener('toggle', (e) => {
        menuBtn.setAttribute('aria-expanded', String(e.newState === 'open'));
      });
    }
  }

  // Ambient bubble sound toggle
  let audioCtx = null;
  let soundMaster = null;
  let soundOn = false;
  let soundTimer = null;
  const soundBtn = document.getElementById('sound-btn');

  function playBubblePop(freq = 440, dur = 0.08, gainAmt = 0.06) {
    if (!audioCtx || !soundOn) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.9, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(soundMaster);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  if (soundBtn) {
    soundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      soundOn = !soundOn;
      soundBtn.setAttribute('aria-pressed', String(soundOn));
      if (soundOn) {
        if (!audioCtx) {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          soundMaster = audioCtx.createGain();
          soundMaster.gain.value = 0.38;
          soundMaster.connect(audioCtx.destination);
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        playBubblePop(380, 0.09, 0.09);
        clearInterval(soundTimer);
        soundTimer = setInterval(() => {
          if (soundOn && Math.random() < 0.65) {
            playBubblePop(280 + Math.random() * 420, 0.06 + Math.random() * 0.05, 0.035);
          }
        }, 420);
      } else {
        clearInterval(soundTimer);
      }
    });
  }

  // Footer newsletter form feedback
  const footerForm = document.getElementById('footer-newsletter');
  const footerMsg = document.getElementById('footer-msg');
  if (footerForm && footerMsg) {
    footerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = footerForm.querySelector('input[type="email"]');
      if (input && input.value.trim()) {
        footerMsg.textContent = `Sweet! ${input.value.trim()} is on the fresh-batch drop list.`;
        input.value = '';
      }
    });
  }

  updateOrderPillCount();

  return {
    playBubblePop,
    isSoundOn: () => soundOn,
  };
}

// Shared Cart Helpers
const CART_KEY = 'pearl_tea_cart_v1';

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateOrderPillCount();
}

export function addToCart(item) {
  const items = getCart();
  items.push({ ...item, id: Date.now() + Math.random() });
  saveCart(items);
  return items;
}

export function updateOrderPillCount() {
  const count = getCart().length;
  document.querySelectorAll('[data-order-pill]').forEach((el) => {
    el.textContent = count > 0 ? `ORDER (${count})` : 'ORDER NOW';
  });
}
