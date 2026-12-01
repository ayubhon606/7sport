/* 7SPORT — interaktivlik: ilgich, ranglar, obraz yig'ish, savat
   Mahsulot ma'lumotlari (nom, narx, tur) index.html dagi .tag elementlaridan o'qiladi:
   narxni o'zgartirish uchun data-price ni tahrirlang. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const motionOK = root.classList.contains('motion');

  const COLOR_NAME = { black: 'Qora', gray: 'Kulrang', white: 'Oq', navy: 'To‘q ko‘k', blue: 'Ko‘k' };

  const money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';
  const pad = (n, len) => String(n).padStart(len, '0');

  function instantScrollTo(y) {
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  /* ---------- Mahsulotlar ---------- */
  const PRODUCTS = new Map();
  $$('.tag').forEach((node) => {
    const sizes = (node.dataset.sizes || 'S M L XL XXL').split(/\s+/).filter(Boolean);
    const p = {
      id: node.dataset.id,
      cat: node.dataset.cat,
      name: node.dataset.name,
      price: Number(node.dataset.price) || 0,
      sizes,
      size: sizes.includes(node.dataset.size) ? node.dataset.size : sizes[Math.floor(sizes.length / 2)],
      el: node,
    };
    PRODUCTS.set(p.id, p);
    const priceEl = $('.tag__price', node);
    if (priceEl) priceEl.textContent = money(p.price);
  });

  function garmentClone(id) {
    const svg = $('.garment', PRODUCTS.get(id).el).cloneNode(true);
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    return svg;
  }

  /* — rasmlar: yuklangach ko'rinadi, yuklanmasa chizma qoladi — */
  function watchPhoto(img) {
    const ok = () => img.classList.add('is-loaded');
    const fail = () => img.remove();
    if (img.complete) {
      if (img.naturalWidth > 0) ok(); else fail();
    } else {
      img.addEventListener('load', ok, { once: true });
      img.addEventListener('error', fail, { once: true });
    }
  }
  $$('.tag .photo').forEach(watchPhoto);

  // mahsulot rasmi (bo'lmasa chizmasi) — obraz taxtasi va savat uchun nusxa
  function artFor(id) {
    const photo = $('.photo', PRODUCTS.get(id).el);
    if (!photo) return $('.garment', PRODUCTS.get(id).el) ? garmentClone(id) : el('span', 'art__empty');
    const img = photo.cloneNode(true);
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.classList.remove('is-loaded');
    watchPhoto(img);
    return img;
  }

  /* ---------- Xabarcha ---------- */
  const toastEl = $('.toast');
  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }

  /* ---------- Savat ---------- */
  const STORE_KEY = '7sport-savat-v1';
  const cart = {
    items: [],
    load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        const data = raw ? JSON.parse(raw) : [];
        this.items = Array.isArray(data)
          ? data
              .filter((i) => i && PRODUCTS.has(i.id) && PRODUCTS.get(i.id).sizes.includes(i.size))
              .map((i) => ({ id: i.id, color: PRODUCTS.get(i.id).el.dataset.color, size: i.size, qty: clamp(parseInt(i.qty, 10) || 1, 1, 99) }))
          : [];
      } catch (e) {
        this.items = [];
      }
    },
    save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(this.items)); } catch (e) { /* xotira yopiq — savat baribir ishlaydi */ }
    },
    merge() {
      const out = [];
      for (const item of this.items) {
        const same = out.find((o) => o.id === item.id && o.color === item.color && o.size === item.size);
        if (same) same.qty = Math.min(same.qty + item.qty, 99);
        else out.push(item);
      }
      this.items = out;
    },
    add(id, color, size = PRODUCTS.get(id).size) {
      this.items.push({ id, color, size, qty: 1 });
      this.commit(true);
    },
    commit(bump, focus) {
      this.merge();
      this.save();
      renderCart(focus);
      if (bump) bumpCount();
    },
    count() { return this.items.reduce((n, i) => n + i.qty, 0); },
    total() { return this.items.reduce((s, i) => s + PRODUCTS.get(i.id).price * i.qty, 0); },
  };

  const drawer = $('#cart');
  const cartBtn = $('.cart-btn');
  const countEls = $$('[data-cart-count]');
  const listEl = $('[data-cart-list]');
  const emptyEl = $('[data-cart-empty]');
  const footEl = $('[data-cart-foot]');
  const totalEl = $('[data-cart-total]');
  const contactCart = $('[data-contact-cart]');
  const contactCount = $('[data-contact-count]');
  const contactTotal = $('[data-contact-total]');

  function bumpCount() {
    countEls.forEach((c) => {
      c.classList.remove('bump');
      void c.offsetWidth;
      c.classList.add('bump');
    });
  }

  function renderCart(focus) {
    const count = cart.count();
    const total = money(cart.total());
    countEls.forEach((c) => (c.textContent = count));
    if (totalEl) totalEl.textContent = total;
    if (contactCart) {
      contactCart.hidden = count === 0;
      contactCount.textContent = count;
      contactTotal.textContent = total;
    }
    if (!listEl) return;
    emptyEl.hidden = count > 0;
    footEl.hidden = count === 0;
    listEl.replaceChildren();

    cart.items.forEach((item, idx) => {
      const p = PRODUCTS.get(item.id);
      const li = el('li', 'cart-item');

      const thumb = el('div', 'cart-item__thumb');
      thumb.dataset.color = item.color;
      thumb.appendChild(artFor(item.id));

      const info = el('div', 'cart-item__info');
      info.append(
        el('p', 'cart-item__name', p.name),
        el('p', 'cart-item__meta', `${COLOR_NAME[item.color]} · ${money(p.price)}`)
      );

      const row = el('div', 'cart-item__row');
      const size = el('select', 'size-select');
      size.dataset.ctrl = 'size';
      size.setAttribute('aria-label', `${p.name}: o‘lcham`);
      p.sizes.forEach((s) => {
        const o = el('option', null, s);
        o.value = s;
        o.selected = s === item.size;
        size.appendChild(o);
      });
      size.addEventListener('change', () => {
        item.size = size.value;
        cart.commit(false, { index: idx, ctrl: 'size' });
      });

      const qty = el('div', 'qty');
      const minus = el('button');
      minus.type = 'button';
      minus.dataset.ctrl = 'minus';
      minus.setAttribute('aria-label', 'Bittaga kamaytirish');
      minus.appendChild(icon('i-minus'));
      const out = el('output', null, item.qty);
      out.setAttribute('aria-label', 'Soni');
      const plus = el('button');
      plus.type = 'button';
      plus.dataset.ctrl = 'plus';
      plus.setAttribute('aria-label', 'Bittaga ko‘paytirish');
      plus.appendChild(icon('i-plus'));
      minus.addEventListener('click', () => {
        if (item.qty > 1) {
          item.qty -= 1;
          cart.commit(false, { index: idx, ctrl: 'minus' });
        } else {
          removeItem(idx);
        }
      });
      plus.addEventListener('click', () => {
        item.qty = Math.min(item.qty + 1, 99);
        cart.commit(false, { index: idx, ctrl: 'plus' });
      });
      qty.append(minus, out, plus);
      row.append(size, qty);
      info.appendChild(row);

      const side = el('div', 'cart-item__side');
      const remove = el('button', 'cart-item__remove');
      remove.type = 'button';
      remove.dataset.ctrl = 'remove';
      remove.setAttribute('aria-label', `${p.name} — savatdan olib tashlash`);
      remove.appendChild(icon('i-trash'));
      remove.addEventListener('click', () => removeItem(idx));
      side.append(el('span', 'cart-item__price', money(p.price * item.qty)), remove);

      li.append(thumb, info, side);
      listEl.appendChild(li);
    });

    if (focus && drawer && !drawer.hidden) {
      const items = listEl.children;
      const li = items[Math.min(focus.index, items.length - 1)];
      const target = (li && li.querySelector(`[data-ctrl="${focus.ctrl}"]`)) || $('.cart__close', drawer);
      if (target) target.focus();
    }
  }

  function removeItem(idx) {
    const item = cart.items[idx];
    if (!item) return;
    cart.items.splice(idx, 1);
    cart.commit(false, { index: idx, ctrl: 'remove' });
    toast(`${PRODUCTS.get(item.id).name} savatdan olib tashlandi`);
  }

  function orderText() {
    const lines = cart.items.map((i, n) => {
      const p = PRODUCTS.get(i.id);
      return `${n + 1}. ${p.name} — ${COLOR_NAME[i.color]}, ${i.size}, ${i.qty} dona — ${money(p.price * i.qty)}`;
    });
    return ['Assalomu alaykum! 7SPORT buyurtmasi:', ...lines, `Jami: ${money(cart.total())}`]
      .join('\n')
      .replace(/ /g, ' ');
  }

  async function copyOrder() {
    if (!cart.count()) {
      toast('Savat bo‘sh — avval biror modelni tanlang');
      return;
    }
    const text = orderText();
    const active = document.activeElement;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      const ta = el('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      if (active && active.focus) active.focus({ preventScroll: true });
    }
    toast(ok ? 'Ro‘yxat nusxalandi — endi uni Telegram yoki SMS orqali yuboring' : 'Nusxalab bo‘lmadi. Ro‘yxatni qo‘lda yozib yuboring.');
  }
  $$('[data-copy-order]').forEach((b) => b.addEventListener('click', copyOrder));

  /* — savat oynasi — */
  let lastFocus = null;
  const inertTargets = () => [$('main'), $('.nav'), $('.footer'), $('#menu'), $('.skip')].filter(Boolean);

  function openCart() {
    if (!drawer) return;
    toggleMenu(false);
    lastFocus = document.activeElement;
    renderCart();
    drawer.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => drawer.classList.add('is-open')));
    cartBtn.setAttribute('aria-expanded', 'true');
    inertTargets().forEach((n) => (n.inert = true));
    root.style.overflow = 'hidden';
    setTimeout(() => { const c = $('.cart__close', drawer); if (c) c.focus(); }, 40);
  }

  function closeCart(restoreFocus = true) {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    cartBtn.setAttribute('aria-expanded', 'false');
    inertTargets().forEach((n) => (n.inert = false));
    root.style.overflow = '';
    setTimeout(() => { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, 520);
    if (restoreFocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (cartBtn) cartBtn.addEventListener('click', openCart);
  if (drawer) {
    $$('[data-cart-close]', drawer).forEach((b) => b.addEventListener('click', () => closeCart()));
    const checkout = $('[data-checkout]', drawer);
    if (checkout) checkout.addEventListener('click', () => closeCart(false));
  }

  /* ---------- Mobil menyu ---------- */
  const menuBtn = $('.menu-btn');
  const menu = $('#menu');
  let menuOpen = false;
  function toggleMenu(open) {
    if (!menu || !menuBtn) return;
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Menyuni yopish' : 'Menyuni ochish');
    const use = $('use', menuBtn);
    if (use) use.setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  if (menuBtn) menuBtn.addEventListener('click', () => toggleMenu(!menuOpen));
  if (menu) $$('a', menu).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (drawer && !drawer.hidden) closeCart();
    else if (menuOpen) { toggleMenu(false); menuBtn.focus(); }
  });

  /* ---------- Hali to'ldirilmagan havolalar ---------- */
  $$('[data-placeholder-link]').forEach((a) => a.addEventListener('click', (e) => {
    if (a.getAttribute('href') === '#') {
      e.preventDefault();
      toast('Havola tez orada qo‘shiladi');
    }
  }));

  /* =========================================================
     ILGICH: scroll yorliqlarni yon tomonga suradi,
     yorliqlar esa inersiya bilan tebranadi
     ========================================================= */
  let swing = () => {};

  (function rack() {
    const section = $('.rack');
    if (!section || !motionOK) return;
    const sticky = $('.rack__sticky', section);
    const track = $('.rack__track', section);
    const runway = $('.rack__runway', section);
    const marker = $('.rack__marker', section);
    const hudCount = $('[data-hud-count]', section);
    const hudBar = $('[data-hud-bar]', section);
    const hudHint = $('[data-hud-hint]', section);

    const hangs = $$('.hang', section).map((li, i) => {
      const cs = getComputedStyle(li);
      const len = parseFloat(cs.getPropertyValue('--string')) || 50;
      return {
        li,
        i,
        body: $('.hang__body', li),
        tag: $('.tag', li),
        base: parseFloat(cs.getPropertyValue('--base')) || 0,
        k: clamp(0.85 / len, 0.011, 0.024), // uzunroq ip — sekinroq tebranish
        c: 0.05,
        theta: 0,
        omega: 0,
      };
    });
    const byTag = new Map(hangs.map((h) => [h.tag, h]));
    const byLi = new Map(hangs.map((h) => [h.li, h]));
    const total = hangs.length;
    const hudTotal = $('[data-hud-total]', section);
    if (hudTotal) hudTotal.textContent = pad(total, 2);

    let travel = 0;
    let pinStart = 0;
    let x = 0;
    let xPrev = 0;
    let running = false;
    let visible = true;
    let last = 0;
    let lastIdx = -1;
    let hintGone = null;
    let vw = 0;
    let vh = 0;

    function measure() {
      vw = root.clientWidth;
      vh = window.innerHeight;
      const lastItem = track.lastElementChild;
      const endPad = parseFloat(getComputedStyle(track).paddingRight) || 0;
      const contentW = lastItem.offsetLeft + lastItem.offsetWidth + endPad;
      travel = Math.max(0, Math.round(contentW - vw));
      runway.style.height = travel + 'px';
      pinStart = section.getBoundingClientRect().top + window.scrollY + marker.offsetTop;
    }

    const progress = () => (travel ? clamp((window.scrollY - pinStart) / travel, 0, 1) : 0);

    function frame(now) {
      const dt = last ? clamp((now - last) / 16.667, 0.25, 3) : 1;
      last = now;

      const p = progress();
      const target = -p * travel;
      x += (target - x) * (1 - Math.pow(1 - 0.14, dt));
      if (Math.abs(target - x) < 0.08) x = target;
      const vx = (x - xPrev) / dt;
      xPrev = x;
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;

      // ilgich harakatlanayotganda yorliqlar orqaga og'adi, to'xtaganda tebranib joyiga keladi
      const lean = clamp(vx * 0.32, -11, 11);
      let energy = Math.abs(target - x);
      for (const h of hangs) {
        const acc = -h.k * (h.theta - lean) - h.c * h.omega;
        h.omega += acc * dt;
        h.theta += h.omega * dt;
        if (h.theta > 18) { h.theta = 18; h.omega *= -0.4; }
        if (h.theta < -18) { h.theta = -18; h.omega *= -0.4; }
        h.body.style.transform = `rotate(${(h.base + h.theta).toFixed(3)}deg)`;
        energy += Math.abs(h.theta - lean) + Math.abs(h.omega) * 6;
      }

      const idx = Math.round(p * (total - 1)) + 1;
      if (idx !== lastIdx) {
        lastIdx = idx;
        if (hudCount) hudCount.textContent = pad(idx, 2);
      }
      if (hudBar) hudBar.style.transform = `scaleX(${p.toFixed(4)})`;
      const gone = p > 0.02;
      if (gone !== hintGone && hudHint) {
        hintGone = gone;
        hudHint.classList.toggle('is-gone', gone);
        hudHint.style.opacity = gone ? '0' : '';
      }

      if (visible && energy > 0.015) {
        requestAnimationFrame(frame);
      } else {
        running = false;
        last = 0;
      }
    }

    function kick() {
      if (running) return;
      running = true;
      last = 0;
      requestAnimationFrame(frame);
    }

    swing = (tag, amount) => {
      const h = byTag.get(tag);
      if (!h) return;
      h.omega += (h.i % 2 ? 1 : -1) * amount;
      kick();
    };

    // qo'lni olib o'tganda yorliq ozgina chayqaladi
    track.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const li = e.target.closest('.hang');
      if (!li || (e.relatedTarget && li.contains(e.relatedTarget))) return;
      const h = byLi.get(li);
      if (!h) return;
      h.omega += (e.movementX >= 0 ? -1 : 1) * 0.12;
      kick();
    });

    // yorliqlar ilgichga tushganda tebranadi
    section.addEventListener('animationend', (e) => {
      const h = byLi.get(e.target);
      if (!h) return;
      h.omega += (h.i % 2 ? 1 : -1) * 0.55;
      kick();
    });

    // klaviatura: fokuslangan yorliqni ekranga olib kelish
    track.addEventListener('focusin', (e) => {
      const item = e.target.closest('.hang, .rack__end');
      if (!item || !travel) return;
      const center = item.offsetLeft + item.offsetWidth / 2;
      const want = clamp(center - vw / 2, 0, travel);
      const y = Math.round(pinStart + want);
      if (Math.abs(window.scrollY - y) > 2) instantScrollTo(y);
      kick();
    });
    sticky.addEventListener('scroll', () => { sticky.scrollLeft = 0; sticky.scrollTop = 0; });

    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) kick();
    }, { rootMargin: '120px 0px' }).observe(section);

    window.addEventListener('scroll', kick, { passive: true });

    let resizeT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(() => {
        if (root.clientWidth !== vw || Math.abs(window.innerHeight - vh) > 140) {
          measure();
          kick();
        }
      }, 150);
    });

    // zaxira: sahifa fonda ochilib animatsiya boshlanmasa, yorliqlar ko'rinmay qolmasin
    setTimeout(() => {
      hangs.forEach((h) => {
        if (!h.li.getAnimations) return;
        h.li.getAnimations().forEach((a) => { if ((a.currentTime || 0) < 80) a.finish(); });
      });
    }, 2600);

    measure();
    x = xPrev = -progress() * travel;
    track.style.transform = `translate3d(${x}px,0,0)`;
    kick();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
    window.addEventListener('load', () => { measure(); kick(); });
  })();

  /* ---------- Yorliqlar: rang va savat ---------- */
  function addedFeedback(btn) {
    const use = $('use', btn);
    const text = $('span', btn);
    btn.classList.add('is-added');
    if (use) use.setAttribute('href', '#i-check');
    if (text) text.textContent = 'Qo‘shildi';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.classList.remove('is-added');
      if (use) use.setAttribute('href', '#i-plus');
      if (text) text.textContent = 'Savatga';
    }, 1500);
  }

  $$('.tag').forEach((tag) => {
    const addBtn = $('[data-add]', tag);
    if (addBtn) addBtn.addEventListener('click', () => {
      const p = PRODUCTS.get(tag.dataset.id);
      const color = tag.dataset.color;
      cart.add(p.id, color);
      toast(`${p.name} · ${COLOR_NAME[color]} — savatga qo‘shildi`);
      addedFeedback(addBtn);
      swing(tag, 0.3);
    });
  });

  /* ---------- Lenta: scroll bilan siljiydi ---------- */
  (function tape() {
    const tapeEl = $('.tape');
    if (!tapeEl) return;
    const trackEl = $('.tape__track', tapeEl);
    const first = $('.tape__set', trackEl);
    let setW = 1;

    function fill() {
      while (trackEl.children.length > 1) trackEl.lastElementChild.remove();
      setW = first.getBoundingClientRect().width || 1;
      const copies = Math.ceil(root.clientWidth / setW) + 1;
      for (let i = 0; i < copies; i++) trackEl.appendChild(first.cloneNode(true));
    }
    fill();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fill);
    let resizeT = 0;
    window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(fill, 200); });

    if (!motionOK) return;
    let on = false;
    let raf = 0;
    const t0 = performance.now();
    function frame(now) {
      const off = ((now - t0) * 0.025 + window.scrollY * 0.5) % setW;
      trackEl.style.transform = `translate3d(${(-off).toFixed(2)}px,0,0)`;
      if (on) raf = requestAnimationFrame(frame);
    }
    new IntersectionObserver((entries) => {
      on = entries[0].isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(frame);
    }).observe(tapeEl);
  })();

  /* ---------- Obraz yig'ish: ustki kiyim + shim + krossovka ---------- */
  (function builder() {
    const boardEl = $('.board');
    if (!boardEl) return;

    const all = Array.from(PRODUCTS.values());
    const SLOTS = {};
    ['top', 'bottom', 'shoes'].forEach((cat) => {
      const list = all.filter((p) => p.cat === cat);
      if (list.length) SLOTS[cat] = list;
    });
    const order = Object.keys(SLOTS);
    if (!order.length) return;

    const views = {};
    const ctrls = {};
    order.forEach((slot) => {
      views[slot] = $(`[data-slot-view="${slot}"]`, boardEl);
      ctrls[slot] = $(`.ctrl[data-slot="${slot}"]`);
    });

    // boshlang'ich obraz HTML dagi nomlardan olinadi
    const state = {};
    order.forEach((slot) => {
      const shown = ctrls[slot] ? $('[data-name]', ctrls[slot]).textContent.trim() : '';
      const idx = SLOTS[slot].findIndex((p) => p.name === shown);
      state[slot] = idx >= 0 ? idx : 0;
    });

    const combos = order.reduce((n, slot) => n * SLOTS[slot].length, 1);
    $$('[data-combos]').forEach((n) => (n.textContent = combos));

    const noEl = $('[data-outfit-no]', boardEl);
    const priceEl = $('[data-outfit-price]');
    const current = (slot) => SLOTS[slot][state[slot]];

    function render(slot, animate) {
      const p = current(slot);
      const color = p.el.dataset.color;
      const view = views[slot];
      if (view) {
        const cap = $('[data-cap]', view);
        view.dataset.color = color;
        if (cap) cap.textContent = `${p.name} · ${COLOR_NAME[color] || ''}`;
        const shown = view.querySelector('.art:not(.is-leaving)');
        if (!shown || shown.dataset.id !== p.id) {
          if (shown) {
            shown.classList.add('is-leaving');
            const kill = () => shown.remove();
            shown.addEventListener('animationend', kill, { once: true });
            setTimeout(kill, 420);
          }
          const art = el('div', 'art');
          art.dataset.id = p.id;
          art.appendChild(artFor(p.id));
          if (animate) art.classList.add('is-entering');
          view.insertBefore(art, cap);
        }
      }
      const ctrl = ctrls[slot];
      if (!ctrl) return;
      $('[data-name]', ctrl).textContent = p.name;
      ctrl.dataset.color = color;
      const label = $('[data-color-label]', ctrl);
      if (label) label.textContent = COLOR_NAME[color] || '';
    }

    function summary() {
      let no = 0;
      order.forEach((slot) => { no = no * SLOTS[slot].length + state[slot]; });
      if (noEl) noEl.textContent = pad(no + 1, String(combos).length);
      const sum = order.reduce((s, slot) => s + current(slot).price, 0);
      if (priceEl) priceEl.textContent = money(sum);
    }

    function update(slot, animate = true) {
      render(slot, animate);
      summary();
    }

    order.forEach((slot) => {
      const ctrl = ctrls[slot];
      if (!ctrl) return;
      $$('[data-step]', ctrl).forEach((b) => b.addEventListener('click', () => {
        const len = SLOTS[slot].length;
        state[slot] = (state[slot] + Number(b.dataset.step) + len) % len;
        update(slot);
      }));
    });

    const shuffleBtn = $('[data-shuffle]');
    if (shuffleBtn) shuffleBtn.addEventListener('click', () => {
      order.forEach((slot, k) => {
        const len = SLOTS[slot].length;
        let next = Math.floor(Math.random() * len);
        if (len > 1 && next === state[slot]) next = (next + 1) % len; // har safar boshqacha
        state[slot] = next;
        setTimeout(() => update(slot), k * 90);
      });
    });

    const addOutfit = $('[data-add-outfit]');
    if (addOutfit) addOutfit.addEventListener('click', () => {
      order.forEach((slot) => {
        const p = current(slot);
        cart.items.push({ id: p.id, color: p.el.dataset.color, size: p.size, qty: 1 });
      });
      cart.commit(true);
      toast(`Obraz savatga qo‘shildi: ${order.length} ta buyum`);
    });

    order.forEach((slot) => render(slot, false));
    summary();
  })();

  /* ---------- Bir martalik ko'rinish animatsiyalari ---------- */
  const revealTargets = $$('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { threshold: 0.2 });
    revealTargets.forEach((n) => io.observe(n));
  } else {
    revealTargets.forEach((n) => n.classList.add('is-in'));
  }

  cart.load();
  renderCart();
  window.__sevenReady = true;
})();
