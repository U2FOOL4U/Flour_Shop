/* ==========================================================================
   The Flour Shop — Shared UI: header, footer, mobile menu, cart drawer,
   search, chat widget, accessibility panel, newsletter popup, toasts.
   Every page includes this file and calls initSiteChrome() on load.
   ========================================================================== */

function fmtPrice(n){ return '$' + Number(n).toFixed(2); }

function starString(rating){
  const full = Math.round(rating * 2) / 2;
  let out = '';
  for(let i=1;i<=5;i++){
    if(full >= i) out += '★';
    else if(full >= i - 0.5) out += '⯨';
    else out += '☆';
  }
  return out;
}

function productMediaStyle(categorySlug){
  const c = catInfo(categorySlug);
  return `background:linear-gradient(135deg, ${c.gradient[0]}, ${c.gradient[1]})`;
}
// Renders a real photo when a product (or order-item snapshot) has an
// `image` field set, otherwise falls back to the big emoji illustration.
// Works for both PRODUCTS entries and the item snapshots saved on orders.
function productMediaInner(item){
  if(item && item.image){
    return `<img src="${item.image}" alt="${item.name || ''}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${item.emoji||'🎂'}'}))">`;
  }
  return (item && item.emoji) || '🎂';
}

function cartLineCount(){ return Store.getCart().reduce((s,l)=>s+l.qty,0); }
function cartSubtotal(){
  return Store.getCart().reduce((sum,l)=>{
    const p = getProduct(l.productId); if(!p) return sum;
    return sum + productPrice(p, l.sizeIndex) * l.qty;
  }, 0);
}
function reviewCountFor(productId){
  const p = getProduct(productId);
  return (p ? p.reviewBase : 0) + Store.getReviews(productId).length;
}
function avgRatingFor(productId){
  const p = getProduct(productId);
  const userReviews = Store.getReviews(productId);
  if(userReviews.length === 0) return p ? p.rating : 0;
  const baseWeight = p.reviewBase, baseTotal = p.rating * baseWeight;
  const userTotal = userReviews.reduce((s,r)=>s+r.rating,0);
  return (baseTotal + userTotal) / (baseWeight + userReviews.length);
}

/* ---------------- Product card (reused on home, shop, wishlist, related) ---------------- */
function tagLabel(p){
  if(p.tags.includes('sale')) return { text:'Sale', cls:'sale' };
  if(p.tags.includes('bestseller')) return { text:'Bestseller', cls:'' };
  if(p.tags.includes('new')) return { text:'New', cls:'' };
  if(p.tags.includes('seasonal')) return { text:'Seasonal', cls:'' };
  return null;
}
function productCardHTML(p){
  const tag = tagLabel(p);
  const wished = Store.isWishlisted(p.id);
  const rating = avgRatingFor(p.id), count = reviewCountFor(p.id);
  return `
  <div class="product-card" data-product="${p.id}">
    <a href="product.html?id=${p.id}" style="display:block;">
      <div class="product-media" style="${productMediaStyle(p.category)}">
        ${tag ? `<span class="tag ${tag.cls}">${tag.text}</span>` : ''}
        ${productMediaInner(p)}
      </div>
    </a>
    <button class="wish-btn ${wished?'active':''}" data-wish="${p.id}" aria-label="Toggle wishlist" style="position:absolute;">${wished ? '♥' : '♡'}</button>
    <a href="product.html?id=${p.id}" style="display:block;">
      <div class="product-body">
        <span class="product-cat">${catInfo(p.category).label}</span>
        <h4 class="product-name">${p.name}</h4>
        <div class="product-rating"><span class="stars">${starString(rating)}</span> ${rating.toFixed(1)} (${count})</div>
        <div class="product-price">
          ${fmtPrice(p.price)}
          ${p.compareAt ? `<span class="price-strike">${fmtPrice(p.compareAt)}</span>` : ''}
        </div>
      </div>
    </a>
  </div>`;
}
function renderProductGrid(containerId, products){
  const el = document.getElementById(containerId);
  if(!el) return;
  if(products.length === 0){
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="emoji">🔍</div><p>No cakes match those filters yet. Try clearing a few.</p></div>`;
    return;
  }
  el.innerHTML = products.map(productCardHTML).join('');
  wireWishlistButtons(el);
}
function wireWishlistButtons(scope){
  (scope || document).querySelectorAll('[data-wish]').forEach(btn=>{
    btn.style.position='absolute';
    btn.addEventListener('click', (e)=>{
      e.preventDefault(); e.stopPropagation();
      const id = btn.dataset.wish;
      const nowActive = Store.toggleWishlist(id);
      btn.classList.toggle('active', nowActive);
      btn.textContent = nowActive ? '♥' : '♡';
      showToast(nowActive ? 'Added to wishlist' : 'Removed from wishlist');
    });
  });
}

/* ---------------- Sample reviews (deterministic per product, so the
   review count on the card matches what's shown on the product page) ---------------- */
const REVIEW_POOL = {
  5:[ 'Absolutely worth it — arrived on time and tasted even better than it looked.',
      'This has become our go-to order. Never disappoints.',
      'Everyone at the party asked where we got it. Ordering again for sure.',
      'Perfectly moist, not overly sweet, and beautifully packaged.',
      'The flavor balance is spot on. Will be a repeat customer.' ],
  4:[ 'Really good overall, arrived a few hours later than expected but still fresh.',
      'Tasted great, portion size was slightly smaller than I pictured.',
      'Very good cake, would maybe ask for a touch less frosting next time.',
      'Solid choice for the price, everyone enjoyed it.' ],
  3:[ 'It was fine — good flavor but a little dense for my taste.',
      'Decent, though I\'ve had better from this same collection.' ],
};
function seedFromString(str){ let h=0; for(let i=0;i<str.length;i++){ h = (h*31 + str.charCodeAt(i)) | 0; } return Math.abs(h); }
const SAMPLE_NAMES = ['Jamie L.','Taylor R.','Morgan P.','Casey W.','Riley S.','Alex D.','Jordan F.','Sam K.','Drew N.','Reese C.'];
function sampleReviewsFor(product, count){
  count = count || 4;
  const out = [];
  for(let i=0;i<count;i++){
    // Each field gets its own independently-seeded hash (distinct suffix) so
    // values don't drift in lockstep with each other across i (that bug
    // previously made every sample review use the same reviewer name).
    const ratingSeed = seedFromString(product.id + '_rating_' + i);
    const rating = (ratingSeed % 10) < 7 ? 5 : ((ratingSeed % 10) < 9 ? 4 : 3);
    const pool = REVIEW_POOL[rating];
    const comment = pool[seedFromString(product.id + '_comment_' + i) % pool.length];
    const name = SAMPLE_NAMES[seedFromString(product.id + '_name_' + i) % SAMPLE_NAMES.length];
    const daysAgo = 4 + (seedFromString(product.id + '_days_' + i) % 240);
    out.push({ id:'sample_'+product.id+'_'+i, productId:product.id, userName:name, rating, comment, date: Date.now() - daysAgo*864e5, verified:true, sample:true });
  }
  return out.sort((a,b)=>b.date-a.date);
}
function allReviewsFor(product){
  const userReviews = Store.getReviews(product.id).map(r=>({...r, verified:false}));
  const sample = sampleReviewsFor(product, Math.min(6, Math.max(3, Math.round(product.reviewBase/40))));
  return [...userReviews, ...sample].sort((a,b)=>b.date-a.date);
}
function ratingBreakdown(product){
  const all = allReviewsFor(product);
  const counts = {5:0,4:0,3:0,2:0,1:0};
  all.forEach(r => counts[r.rating] = (counts[r.rating]||0) + 1);
  const total = all.length || 1;
  return {counts, total};
}

/* ---------------- Toasts ---------------- */
function ensureToastStack(){
  let el = document.querySelector('.toast-stack');
  if(!el){ el = document.createElement('div'); el.className='toast-stack'; document.body.appendChild(el); }
  return el;
}
function showToast(message, type){
  const stack = ensureToastStack();
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' '+type : '');
  t.textContent = message;
  stack.appendChild(t);
  setTimeout(()=>{ t.style.opacity='0'; t.style.transition='opacity .3s'; setTimeout(()=>t.remove(),300); }, 2800);
}

/* ---------------- Header ---------------- */
function headerHTML(){
  const user = Store.getCurrentUser();
  const count = cartLineCount();
  const catCols = [
    { title:'By Occasion', items:[
      {label:'Birthday Cakes', href:'shop.html?cat=birthday'},
      {label:'Wedding Cakes', href:'shop.html?cat=wedding'},
      {label:'Seasonal', href:'shop.html?cat=seasonal'},
    ]},
    { title:'By Type', items:[
      {label:'Cupcakes', href:'shop.html?cat=cupcakes'},
      {label:'Cheesecakes', href:'shop.html?cat=cheesecake'},
      {label:'Cake Jars', href:'shop.html?cat=jars'},
      {label:'Custom Cakes', href:'shop.html?cat=custom'},
    ]},
  ];
  return `
  <div class="header-announce">
    <span class="announce-full">🚚 Free local delivery on orders $75+ &nbsp;·&nbsp; Use code <strong>WELCOME10</strong> for 10% off your first order</span>
    <span class="announce-short">🚚 10% off your first order — code <strong>WELCOME10</strong></span>
  </div>
  <div class="header-inner">
    <a href="index.html" class="logo"><span class="mark">🎂</span> <span class="logo-text">The Flour Shop</span></a>
    <button class="hamburger icon-btn" id="hamburgerBtn" aria-label="Open menu">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
    </button>
    <ul class="main-nav">
      <li><a href="shop.html?filter=new">New</a></li>
      <li><a href="shop.html?filter=bestseller">Bestsellers</a></li>
      <li class="has-mega">
        <a href="shop.html" class="nav-btn">Shop <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg></a>
        <div class="mega">
          ${catCols.map(col => `<div class="mega-col"><h5>${col.title}</h5>${col.items.map(i=>`<a href="${i.href}">${i.label}</a>`).join('')}</div>`).join('')}
          <div class="mega-col">
            <div class="mega-feature">
              <div class="art" style="${productMediaStyle('vegan')};height:90px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:2.4rem;">🌱</div>
              <h5 style="margin-top:10px;">Vegan &amp; Gluten-Free</h5>
              <a href="shop.html?cat=vegan" style="padding:0;">Shop the line →</a>
            </div>
          </div>
        </div>
      </li>
      <li><a href="shop.html?cat=wedding">Wedding</a></li>
      <li><a href="blog.html">Journal</a></li>
      <li><a href="about.html">About</a></li>
    </ul>
    <div class="header-actions">
      <div class="search-wrap">
        <button class="icon-btn" id="searchToggle" aria-label="Search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </button>
        <div class="search-panel" id="searchPanel">
          <input type="search" id="searchInput" placeholder="Search cakes, cupcakes, flavors…" aria-label="Search products">
          <div class="results" id="searchResults"></div>
        </div>
      </div>
      <a href="${user ? 'account.html' : 'login.html'}" class="icon-btn account-link-text" aria-label="Account">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
      </a>
      <button class="icon-btn" id="cartToggle" aria-label="Cart">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
        ${count > 0 ? `<span class="badge-count">${count}</span>` : ''}
      </button>
    </div>
  </div>`;
}

function mobileMenuHTML(){
  const user = Store.getCurrentUser();
  return `
  <div class="mobile-menu-overlay" id="mobileMenuOverlay">
    <nav class="mobile-menu" aria-label="Mobile menu">
      <div class="mobile-menu-head">
        <span class="logo">🎂 The Flour Shop</span>
        <button class="icon-btn" id="mobileMenuClose" aria-label="Close menu">✕</button>
      </div>
      <a href="index.html">Home</a>
      <a href="shop.html?filter=new">New Arrivals</a>
      <a href="shop.html?filter=bestseller">Bestsellers</a>
      <details>
        <summary>Shop by Category</summary>
        <div class="sub">
          ${CATEGORIES.map(c=>`<a href="shop.html?cat=${c.slug}">${c.emoji} ${c.label}</a>`).join('')}
        </div>
      </details>
      <a href="blog.html">Journal</a>
      <a href="about.html">About</a>
      <a href="contact.html">Contact</a>
      <a href="${user ? 'account.html' : 'login.html'}">${user ? 'My Account' : 'Log In / Sign Up'}</a>
      ${user ? `<a href="#" id="mobileLogout">Log Out</a>` : ''}
    </nav>
  </div>`;
}

function footerHTML(){
  return `
  <div class="container footer-top">
    <div class="footer-col footer-brand">
      <a href="index.html" class="logo" style="color:#fff;margin-bottom:10px;display:inline-flex;">🎂 The Flour Shop</a>
      <p>Small-batch cakes, cupcakes and desserts, baked fresh and shipped or delivered to your door.</p>
      <div class="footer-social">
        <a href="#" aria-label="Instagram">📷</a>
        <a href="#" aria-label="Facebook">📘</a>
        <a href="#" aria-label="TikTok">🎵</a>
        <a href="#" aria-label="Pinterest">📌</a>
      </div>
    </div>
    <div class="footer-col">
      <h5>Shop</h5>
      ${CATEGORIES.slice(0,5).map(c=>`<a href="shop.html?cat=${c.slug}">${c.label}</a>`).join('')}
    </div>
    <div class="footer-col">
      <h5>Help</h5>
      <a href="faq.html">FAQ</a>
      <a href="shipping.html">Shipping &amp; Returns</a>
      <a href="contact.html">Contact Us</a>
      <a href="account.html">Track an Order</a>
    </div>
    <div class="footer-col">
      <h5>Company</h5>
      <a href="about.html">About Us</a>
      <a href="blog.html">The Journal</a>
      <a href="terms.html">Terms of Service</a>
      <a href="privacy.html">Privacy Policy</a>
    </div>
    <div class="footer-col footer-newsletter">
      <h5>Stay Sweet</h5>
      <p style="color:#D9C8B8;font-size:.85rem;margin-bottom:12px;">Email-only deals, early access to sales, and new flavors first.</p>
      <form id="footerNewsletterForm" style="display:flex;gap:8px;">
        <input type="email" required placeholder="you@example.com" aria-label="Email address">
        <button class="btn btn-accent btn-sm" type="submit">Join</button>
      </form>
    </div>
  </div>
  <div class="container footer-bottom">
    <div>
      <a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="faq.html">FAQ</a>
      <span>© ${new Date().getFullYear()} The Flour Shop. All rights reserved.</span>
    </div>
    <button class="a11y-trigger" id="a11yOpenBtn">♿ Accessibility</button>
  </div>`;
}

/* ---------------- Cart drawer ---------------- */
function cartDrawerHTML(){
  return `
  <div class="cart-drawer-overlay" id="cartDrawerOverlay">
    <div class="cart-drawer" role="dialog" aria-label="Shopping cart">
      <div class="cart-drawer-head">
        <h3>Your Cart</h3>
        <button class="icon-btn" id="cartDrawerClose" aria-label="Close cart">✕</button>
      </div>
      <div class="cart-drawer-items" id="cartDrawerItems"></div>
      <div class="cart-drawer-foot" id="cartDrawerFoot"></div>
    </div>
  </div>`;
}

function renderCartDrawer(){
  const cart = Store.getCart();
  const itemsEl = document.getElementById('cartDrawerItems');
  const footEl = document.getElementById('cartDrawerFoot');
  if(!itemsEl) return;
  if(cart.length === 0){
    itemsEl.innerHTML = `<div class="empty-state"><div class="emoji">🛒</div><p>Your cart is empty.</p><a href="shop.html" class="btn btn-primary" style="margin-top:14px;">Browse Cakes</a></div>`;
    footEl.innerHTML = '';
    return;
  }
  itemsEl.innerHTML = cart.map(line => {
    const p = getProduct(line.productId); if(!p) return '';
    const size = p.sizes[line.sizeIndex];
    const price = productPrice(p, line.sizeIndex);
    return `
    <div class="cart-line" data-line="${line.lineId}">
      <div class="cart-line-media" style="${productMediaStyle(p.category)}">${productMediaInner(p)}</div>
      <div class="cart-line-body">
        <div class="name">${p.name}</div>
        <div class="opts">${size ? size.label : ''}${line.flavor ? ' · '+line.flavor : ''}${line.message ? ' · "'+line.message+'"' : ''}</div>
        <div class="cart-line-foot">
          <div class="qty-stepper">
            <button data-act="dec" data-line="${line.lineId}" aria-label="Decrease quantity">−</button>
            <span>${line.qty}</span>
            <button data-act="inc" data-line="${line.lineId}" aria-label="Increase quantity">+</button>
          </div>
          <strong>${fmtPrice(price * line.qty)}</strong>
        </div>
        <button class="cart-line-remove" data-act="remove" data-line="${line.lineId}">Remove</button>
      </div>
    </div>`;
  }).join('');

  const subtotal = cartSubtotal();
  footEl.innerHTML = `
    <div class="cart-subtotal-row"><span>Subtotal</span><span>${fmtPrice(subtotal)}</span></div>
    <p class="muted" style="font-size:.8rem;margin-bottom:14px;">Shipping &amp; delivery date selected at checkout.</p>
    <a href="cart.html" class="btn btn-outline btn-block" style="margin-bottom:10px;">View Cart</a>
    <a href="checkout.html" class="btn btn-primary btn-block">Checkout Now</a>`;

  itemsEl.querySelectorAll('button[data-act]').forEach(btn=>{
    btn.addEventListener('click', () => {
      const lineId = btn.dataset.line;
      const act = btn.dataset.act;
      const line = Store.getCart().find(l=>l.lineId===lineId);
      if(!line) return;
      if(act === 'inc') Store.updateCartQty(lineId, line.qty + 1);
      if(act === 'dec') Store.updateCartQty(lineId, line.qty - 1);
      if(act === 'remove') Store.removeFromCart(lineId);
    });
  });
}

function openCartDrawer(){
  document.getElementById('cartDrawerOverlay')?.classList.add('open');
  document.body.style.overflow='hidden';
  renderCartDrawer();
}
function closeCartDrawer(){
  document.getElementById('cartDrawerOverlay')?.classList.remove('open');
  document.body.style.overflow='';
}

/* ---------------- Search ---------------- */
function initSearch(){
  const toggle = document.getElementById('searchToggle');
  const panel = document.getElementById('searchPanel');
  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  if(!toggle) return;
  toggle.addEventListener('click', (e)=>{
    e.stopPropagation();
    panel.classList.toggle('open');
    if(panel.classList.contains('open')) input.focus();
  });
  document.addEventListener('click', (e)=>{
    if(panel && !panel.contains(e.target) && e.target !== toggle) panel.classList.remove('open');
  });
  input?.addEventListener('input', ()=>{
    const q = input.value.trim().toLowerCase();
    if(q.length < 2){ results.innerHTML=''; return; }
    const matches = PRODUCTS.filter(p => p.name.toLowerCase().includes(q) || catInfo(p.category).label.toLowerCase().includes(q) || p.flavors.some(f=>f.toLowerCase().includes(q))).slice(0,6);
    if(matches.length===0){ results.innerHTML = `<p class="muted" style="padding:10px 8px;">No results for "${input.value}". Try "cheesecake" or "vegan".</p>`; return; }
    results.innerHTML = matches.map(p=>`
      <a class="search-result-item" href="product.html?id=${p.id}">
        <div class="search-thumb" style="${productMediaStyle(p.category)};display:flex;align-items:center;justify-content:center;font-size:1.3rem;">${productMediaInner(p)}</div>
        <div><div style="font-weight:700;font-size:.88rem;">${p.name}</div><div class="muted" style="font-size:.78rem;">${fmtPrice(p.price)}</div></div>
      </a>`).join('');
  });
  input?.addEventListener('keydown', (e)=>{
    if(e.key==='Enter'){ window.location.href = 'shop.html?q=' + encodeURIComponent(input.value.trim()); }
  });
}

/* ---------------- Accessibility panel ---------------- */
function applyA11y(prefs){
  document.documentElement.style.setProperty('--a11y-scale', prefs.scale || 1);
  document.body.classList.toggle('a11y-contrast', !!prefs.contrast);
  document.body.classList.toggle('a11y-dyslexia', !!prefs.dyslexia);
  document.body.classList.toggle('a11y-underline', !!prefs.underline);
  document.body.classList.toggle('a11y-spacing', !!prefs.spacing);
  document.body.classList.toggle('a11y-focus', !!prefs.focus);
}
function a11yPanelHTML(){
  return `
  <div class="a11y-panel" id="a11yPanel" role="region" aria-label="Accessibility settings">
    <div class="a11y-panel-inner">
      <div class="a11y-group">
        <span class="lbl">Text Size</span>
        <div class="a11y-controls" data-group="scale">
          <button data-val="1">A</button>
          <button data-val="1.15">A+</button>
          <button data-val="1.3">A++</button>
        </div>
      </div>
      <div class="a11y-group">
        <span class="lbl">Contrast</span>
        <div class="a11y-controls" data-group="contrast"><button data-val="toggle">High Contrast</button></div>
      </div>
      <div class="a11y-group">
        <span class="lbl">Reading</span>
        <div class="a11y-controls" data-group="dyslexia"><button data-val="toggle">Dyslexia-Friendly Font</button></div>
      </div>
      <div class="a11y-group">
        <span class="lbl">Links</span>
        <div class="a11y-controls" data-group="underline"><button data-val="toggle">Underline Links</button></div>
      </div>
      <div class="a11y-group">
        <span class="lbl">Spacing</span>
        <div class="a11y-controls" data-group="spacing"><button data-val="toggle">Extra Line Spacing</button></div>
      </div>
      <div class="a11y-group">
        <span class="lbl">Focus</span>
        <div class="a11y-controls" data-group="focus"><button data-val="toggle">Bold Focus Outline</button></div>
      </div>
      <button class="btn btn-ghost a11y-close" id="a11yCloseBtn">Reset &amp; Close</button>
    </div>
  </div>`;
}
function initA11yPanel(){
  const prefs = Store.getA11y();
  applyA11y(prefs);
  const panel = document.getElementById('a11yPanel');
  function refreshUI(){
    panel.querySelectorAll('[data-group="scale"] button').forEach(b=> b.classList.toggle('active', Number(b.dataset.val) === (prefs.scale||1)));
    ['contrast','dyslexia','underline','spacing','focus'].forEach(k=>{
      panel.querySelector(`[data-group="${k}"] button`)?.classList.toggle('active', !!prefs[k]);
    });
  }
  document.getElementById('a11yOpenBtn')?.addEventListener('click', ()=>{ panel.classList.add('open'); document.body.classList.add('a11y-panel-open'); });
  document.getElementById('a11yCloseBtn')?.addEventListener('click', ()=>{
    Object.assign(prefs, { scale:1, contrast:false, dyslexia:false, underline:false, spacing:false, focus:false });
    Store.saveA11y(prefs); applyA11y(prefs); refreshUI(); panel.classList.remove('open');
    document.body.classList.remove('a11y-panel-open');
  });
  panel.querySelectorAll('.a11y-controls button').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const group = btn.closest('.a11y-controls').dataset.group;
      if(group === 'scale') prefs.scale = Number(btn.dataset.val);
      else prefs[group] = !prefs[group];
      Store.saveA11y(prefs); applyA11y(prefs); refreshUI();
    });
  });
  refreshUI();
}

/* ---------------- Newsletter popup ---------------- */
function newsletterPopupHTML(){
  return `
  <div class="modal-overlay" id="newsletterOverlay">
    <div class="modal-box newsletter-popup">
      <button class="icon-btn modal-close" id="newsletterClose" aria-label="Close">✕</button>
      <div class="art">🎂✨</div>
      <h3>Get 10% Off Your First Order</h3>
      <p>Join our list for email-only deals, early sale access, and new flavor drops.</p>
      <form id="newsletterPopupForm">
        <div class="field"><input type="email" required placeholder="you@example.com" aria-label="Email address"></div>
        <button class="btn btn-primary btn-block" type="submit">Sign Me Up</button>
      </form>
      <p class="muted" style="text-align:center;margin-top:12px;font-size:.76rem;">No spam, unsubscribe anytime.</p>
    </div>
  </div>`;
}
function initNewsletterPopup(){
  if(sessionStorage.getItem('tfs_newsletter_dismissed')) return;
  const overlay = document.getElementById('newsletterOverlay');
  if(!overlay) return;
  setTimeout(()=>{
    if(!sessionStorage.getItem('tfs_newsletter_dismissed')) overlay.classList.add('open');
  }, 6000);
  function dismiss(){ overlay.classList.remove('open'); sessionStorage.setItem('tfs_newsletter_dismissed','1'); }
  document.getElementById('newsletterClose').addEventListener('click', dismiss);
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) dismiss(); });
  document.getElementById('newsletterPopupForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const email = e.target.querySelector('input').value;
    Store.subscribeNewsletter(email);
    showToast('Welcome! Use code WELCOME10 at checkout for 10% off. 🎉', 'success');
    dismiss();
  });
}

/* ---------------- Chat widget ---------------- */
const CHAT_RULES = [
  { k:['delivery','ship','when will','how long','lead time'], a:'Most cakes need 48 hours notice, wedding cakes need 2 weeks, and fully custom designs need 72 hours. You\'ll see exact availability when picking a date at checkout.' },
  { k:['track','order status','where is my order','my order'], a:'You can track any order under Account → Orders — it shows live status from "Placed" through "Delivered". Are you logged in?' },
  { k:['vegan','gluten','allergy','allergen','dairy free','egg free'], a:'We have a full Vegan & Gluten-Free line! Every product page also lists complete ingredients and allergens under the "Ingredients & Allergens" tab.' },
  { k:['cancel','refund','return','money back'], a:'Full refund if cancelled 72+ hours before your date, 50% within 24-72 hours, and no refund inside 24 hours since ingredients are already prepped. See our Shipping & Returns page for details.' },
  { k:['custom','design my own','personalize','message on cake'], a:'You can add a personal message to almost any cake at checkout, or head to our Custom Cakes category to fully design one from scratch — flavor, filling, colors and all.' },
  { k:['payment','pay','card','paypal'], a:'We accept major credit/debit cards at checkout, saved securely to your account for next time (this is a demo store, so no real payment is processed).' },
  { k:['human','agent','real person','representative'], a:'Our human team replies within a few hours during business hours (9am–6pm). Outside those hours, I\'m here to help with common questions, or you can leave a message on our Contact page.' },
  { k:['price','cost','how much'], a:'Prices vary by size — most layer cakes start around $40-50 for a 6", cupcakes start at $22/box of 6, and wedding cakes start at $260. Check each product page for exact sizing and pricing.' },
  { k:['size','serve','how many people','feed'], a:'A 6" cake serves 6-8, an 8" serves 10-12, and a 9-10" serves 16-20. For 30+ guests we\'d recommend a tiered cake or half-sheet — happy to help you pick!' },
  { k:['hello','hi','hey'], a:'Hi there! 👋 I\'m the Flour Shop assist bot. Ask me about delivery times, ingredients, custom orders, or order tracking.' },
  { k:['thank'], a:'You\'re so welcome! Let me know if there\'s anything else I can help with. 🍰' },
];
function chatReply(msg){
  const q = msg.toLowerCase();
  for(const rule of CHAT_RULES){ if(rule.k.some(k=>q.includes(k))) return rule.a; }
  return 'Thanks for the message! I\'m a simple assist bot so I might not have the perfect answer — for anything specific, please visit our Contact page and our team will follow up personally. In the meantime, try asking about delivery times, ingredients, or order tracking.';
}
function chatWidgetHTML(){
  return `
  <button class="chat-toggle" id="chatToggleBtn" aria-label="Open chat assistant">💬</button>
  <div class="chat-window" id="chatWindow" role="dialog" aria-label="Chat assistant">
    <div class="chat-head">
      <div><strong>Flour Shop Assist</strong><div class="sub"><span class="dot"></span> Here to help, even after hours</div></div>
      <button class="icon-btn" id="chatCloseBtn" style="color:#fff;" aria-label="Close chat">✕</button>
    </div>
    <div class="chat-body" id="chatBody"></div>
    <div class="chat-suggestions" id="chatSuggestions">
      <button data-q="What are your delivery times?">Delivery times</button>
      <button data-q="Do you have vegan options?">Vegan options</button>
      <button data-q="How do I track my order?">Track order</button>
      <button data-q="What is your refund policy?">Refund policy</button>
    </div>
    <form class="chat-input-row" id="chatForm">
      <input type="text" id="chatInput" placeholder="Type a message…" aria-label="Chat message">
      <button type="submit" aria-label="Send">➤</button>
    </form>
  </div>`;
}
function addChatMsg(text, who){
  const body = document.getElementById('chatBody');
  const div = document.createElement('div');
  div.className = 'chat-msg ' + who;
  div.textContent = text;
  body.appendChild(div);
  body.scrollTop = body.scrollHeight;
}
function initChat(){
  const toggle = document.getElementById('chatToggleBtn');
  const win = document.getElementById('chatWindow');
  if(!toggle) return;
  let opened = false;
  toggle.addEventListener('click', ()=>{
    win.classList.toggle('open');
    if(win.classList.contains('open') && !opened){
      opened = true;
      addChatMsg('Hi! I\'m the Flour Shop assist bot 🎂 Ask me about delivery, ingredients, custom orders, or order tracking — I\'m here even outside business hours.', 'bot');
    }
  });
  document.getElementById('chatCloseBtn').addEventListener('click', ()=> win.classList.remove('open'));
  document.getElementById('chatSuggestions').addEventListener('click', (e)=>{
    const q = e.target.dataset.q;
    if(!q) return;
    addChatMsg(q, 'user');
    setTimeout(()=> addChatMsg(chatReply(q), 'bot'), 450);
  });
  document.getElementById('chatForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const val = input.value.trim();
    if(!val) return;
    addChatMsg(val, 'user');
    input.value='';
    setTimeout(()=> addChatMsg(chatReply(val), 'bot'), 450);
  });
}

/* ---------------- Master init ---------------- */
function initSiteChrome(){
  const headerEl = document.getElementById('site-header');
  const footerEl = document.getElementById('site-footer');
  if(headerEl) headerEl.innerHTML = headerHTML();
  if(footerEl) footerEl.innerHTML = footerHTML();

  document.body.insertAdjacentHTML('beforeend', mobileMenuHTML());
  document.body.insertAdjacentHTML('beforeend', cartDrawerHTML());
  document.body.insertAdjacentHTML('beforeend', a11yPanelHTML());
  document.body.insertAdjacentHTML('beforeend', newsletterPopupHTML());
  document.body.insertAdjacentHTML('beforeend', chatWidgetHTML());

  // Mega menu hover (also supports keyboard focus)
  document.querySelectorAll('.main-nav > li.has-mega').forEach(li=>{
    li.addEventListener('mouseenter', ()=> li.classList.add('open'));
    li.addEventListener('mouseleave', ()=> li.classList.remove('open'));
  });

  // Hamburger / mobile menu
  const overlay = document.getElementById('mobileMenuOverlay');
  document.getElementById('hamburgerBtn')?.addEventListener('click', ()=> overlay.classList.add('open'));
  document.getElementById('mobileMenuClose')?.addEventListener('click', ()=> overlay.classList.remove('open'));
  overlay?.addEventListener('click', (e)=>{ if(e.target === overlay) overlay.classList.remove('open'); });
  document.getElementById('mobileLogout')?.addEventListener('click', (e)=>{ e.preventDefault(); Store.logout(); window.location.href='index.html'; });

  // Cart drawer
  document.getElementById('cartToggle')?.addEventListener('click', openCartDrawer);
  document.getElementById('cartDrawerClose')?.addEventListener('click', closeCartDrawer);
  document.getElementById('cartDrawerOverlay')?.addEventListener('click', (e)=>{ if(e.target.id==='cartDrawerOverlay') closeCartDrawer(); });
  document.addEventListener('cart:change', ()=>{
    const badge = document.querySelector('#cartToggle .badge-count');
    const count = cartLineCount();
    if(document.getElementById('cartDrawerOverlay')?.classList.contains('open')) renderCartDrawer();
    const btn = document.getElementById('cartToggle');
    if(btn){
      let b = btn.querySelector('.badge-count');
      if(count > 0){
        if(!b){ b = document.createElement('span'); b.className='badge-count'; btn.appendChild(b); }
        b.textContent = count;
      } else if(b){ b.remove(); }
    }
  });

  // Footer newsletter
  document.getElementById('footerNewsletterForm')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const input = e.target.querySelector('input');
    Store.subscribeNewsletter(input.value);
    showToast('Subscribed! Watch your inbox for a welcome discount. 🎂', 'success');
    input.value='';
  });

  initSearch();
  initA11yPanel();
  initNewsletterPopup();
  initChat();

  // Escape key closes any open overlay/drawer/panel
  document.addEventListener('keydown', (e)=>{
    if(e.key !== 'Escape') return;
    closeCartDrawer();
    overlay?.classList.remove('open');
    document.getElementById('searchPanel')?.classList.remove('open');
    document.getElementById('a11yPanel')?.classList.remove('open');
    document.body.classList.remove('a11y-panel-open');
    document.getElementById('newsletterOverlay')?.classList.remove('open');
  });
}

document.addEventListener('DOMContentLoaded', initSiteChrome);
