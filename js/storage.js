/* ==========================================================================
   The Flour Shop — Storage layer
   Everything the site "remembers" lives in the browser's localStorage.
   There is no server: this file is the entire persistence layer.

   IMPORTANT NOTE ON SECURITY: this is a front-end-only demo. Passwords are
   run through a simple non-cryptographic hash (see hashPassword below) just
   so plain text isn't sitting in localStorage — this is NOT real security.
   Anyone with access to this browser's dev tools can read localStorage.
   Do not reuse a real password here, and do not treat this as production
   authentication. A real store would verify credentials on a server.
   ========================================================================== */

const Store = (() => {
  const KEYS = {
    users:'tfs_users', session:'tfs_session', cart:'tfs_cart', wishlist:'tfs_wishlist',
    orders:'tfs_orders', reviews:'tfs_reviews', newsletter:'tfs_newsletter',
    contact:'tfs_contact', a11y:'tfs_a11y', promoUsed:'tfs_promo_used', chat:'tfs_chat_history'
  };

  function read(key, fallback){
    try{
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }catch(e){ console.warn('Store read failed for', key, e); return fallback; }
  }
  function write(key, value){
    try{ localStorage.setItem(key, JSON.stringify(value)); }
    catch(e){ console.warn('Store write failed for', key, e); }
  }
  function uid(prefix){ return (prefix||'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

  // Simple non-cryptographic hash — obfuscation only, see file header note.
  function hashPassword(pw){
    let h = 5381;
    for(let i=0;i<pw.length;i++){ h = ((h << 5) + h) + pw.charCodeAt(i); h |= 0; }
    return 'h' + Math.abs(h).toString(36) + '_' + pw.length;
  }

  // ---------------- Users / Auth ----------------
  function getUsers(){ return read(KEYS.users, []); }
  function saveUsers(u){ write(KEYS.users, u); }
  function findUserByEmail(email){
    return getUsers().find(u => u.email.toLowerCase() === String(email).toLowerCase());
  }
  function getSession(){ return read(KEYS.session, null); }
  function setSession(userId){ write(KEYS.session, { userId, since:Date.now() }); }
  function clearSession(){ localStorage.removeItem(KEYS.session); }
  function getCurrentUser(){
    const s = getSession();
    if(!s) return null;
    return getUsers().find(u => u.id === s.userId) || null;
  }
  function createUser({ name, email, password }){
    if(findUserByEmail(email)) return { error:'An account with this email already exists.' };
    const user = {
      id: uid('user'), name, email, passwordHash: hashPassword(password),
      addresses: [], payments: [], createdAt: Date.now()
    };
    const users = getUsers(); users.push(user); saveUsers(users);
    setSession(user.id);
    return { user };
  }
  function login(email, password){
    const user = findUserByEmail(email);
    if(!user) return { error:'No account found with that email.' };
    if(user.passwordHash !== hashPassword(password)) return { error:'Incorrect password.' };
    setSession(user.id);
    return { user };
  }
  function logout(){ clearSession(); }
  function updateUser(userId, patch){
    const users = getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if(idx === -1) return null;
    users[idx] = { ...users[idx], ...patch };
    saveUsers(users);
    return users[idx];
  }
  function changePassword(userId, currentPw, newPw){
    const users = getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if(idx === -1) return { error:'User not found.' };
    if(users[idx].passwordHash !== hashPassword(currentPw)) return { error:'Current password is incorrect.' };
    users[idx].passwordHash = hashPassword(newPw);
    saveUsers(users);
    return { ok:true };
  }

  // ---------------- Addresses ----------------
  function addAddress(userId, addr){
    const users = getUsers();
    const u = users.find(x=>x.id===userId); if(!u) return null;
    addr.id = uid('addr');
    if(addr.isDefault || u.addresses.length===0){
      u.addresses.forEach(a=>a.isDefault=false);
      addr.isDefault = true;
    }
    u.addresses.push(addr);
    saveUsers(users);
    return addr;
  }
  function removeAddress(userId, addrId){
    const users = getUsers();
    const u = users.find(x=>x.id===userId); if(!u) return;
    u.addresses = u.addresses.filter(a=>a.id!==addrId);
    if(u.addresses.length && !u.addresses.some(a=>a.isDefault)) u.addresses[0].isDefault = true;
    saveUsers(users);
  }
  function setDefaultAddress(userId, addrId){
    const users = getUsers();
    const u = users.find(x=>x.id===userId); if(!u) return;
    u.addresses.forEach(a=> a.isDefault = (a.id===addrId));
    saveUsers(users);
  }

  // ---------------- Payment methods (mock — no real card data validated/stored) ----------------
  function addPayment(userId, pay){
    const users = getUsers();
    const u = users.find(x=>x.id===userId); if(!u) return null;
    pay.id = uid('pay');
    if(pay.isDefault || u.payments.length===0){
      u.payments.forEach(p=>p.isDefault=false);
      pay.isDefault = true;
    }
    u.payments.push(pay);
    saveUsers(users);
    return pay;
  }
  function removePayment(userId, payId){
    const users = getUsers();
    const u = users.find(x=>x.id===userId); if(!u) return;
    u.payments = u.payments.filter(p=>p.id!==payId);
    if(u.payments.length && !u.payments.some(p=>p.isDefault)) u.payments[0].isDefault = true;
    saveUsers(users);
  }

  // ---------------- Cart (guest-friendly, browser-level) ----------------
  function getCart(){ return read(KEYS.cart, []); }
  function saveCart(cart){ write(KEYS.cart, cart); document.dispatchEvent(new CustomEvent('cart:change')); }
  function addToCart(item){
    const cart = getCart();
    const existing = cart.find(l => l.productId===item.productId && l.sizeIndex===item.sizeIndex && l.flavor===item.flavor && l.message===item.message);
    if(existing){ existing.qty += item.qty; }
    else { cart.push({ lineId: uid('line'), ...item }); }
    saveCart(cart);
  }
  function updateCartQty(lineId, qty){
    let cart = getCart();
    if(qty <= 0){ cart = cart.filter(l=>l.lineId!==lineId); }
    else { const l = cart.find(x=>x.lineId===lineId); if(l) l.qty = qty; }
    saveCart(cart);
  }
  function removeFromCart(lineId){
    saveCart(getCart().filter(l=>l.lineId!==lineId));
  }
  function clearCart(){ saveCart([]); }

  // ---------------- Wishlist ----------------
  function getWishlist(){ return read(KEYS.wishlist, []); }
  function toggleWishlist(productId){
    let list = getWishlist();
    if(list.includes(productId)) list = list.filter(id=>id!==productId);
    else list.push(productId);
    write(KEYS.wishlist, list);
    document.dispatchEvent(new CustomEvent('wishlist:change'));
    return list.includes(productId);
  }
  function isWishlisted(productId){ return getWishlist().includes(productId); }

  // ---------------- Orders ----------------
  function getOrders(){ return read(KEYS.orders, []); }
  function getOrdersForUser(userId){ return getOrders().filter(o=>o.userId===userId).sort((a,b)=>b.createdAt-a.createdAt); }
  function getOrderById(id){ return getOrders().find(o=>o.id===id); }
  function createOrder(order){
    const orders = getOrders();
    order.id = 'FS' + (100000 + orders.length + Math.floor(Math.random()*899)) ;
    order.createdAt = Date.now();
    orders.push(order);
    write(KEYS.orders, orders);
    return order;
  }
  // Simulated status derived from time-since-order so it changes as the demo "ages"
  function computeOrderStatus(order){
    const hours = (Date.now() - order.createdAt) / 36e5;
    const steps = ['placed','baking','transit','delivered'];
    let idx;
    if(hours < 1) idx = 0;
    else if(hours < 24) idx = 1;
    else if(hours < 48) idx = 2;
    else idx = 3;
    return { index: idx, key: steps[idx], steps };
  }

  // ---------------- Reviews ----------------
  function getReviews(productId){ return read(KEYS.reviews, []).filter(r=>r.productId===productId); }
  function getAllReviews(){ return read(KEYS.reviews, []); }
  function addReview(review){
    const all = read(KEYS.reviews, []);
    review.id = uid('rev');
    review.date = Date.now();
    all.unshift(review);
    write(KEYS.reviews, all);
    return review;
  }

  // ---------------- Newsletter / Contact ----------------
  function subscribeNewsletter(email){
    const list = read(KEYS.newsletter, []);
    if(!list.includes(email.toLowerCase())) list.push(email.toLowerCase());
    write(KEYS.newsletter, list);
  }
  function isSubscribed(email){ return read(KEYS.newsletter, []).includes(email.toLowerCase()); }
  function saveContactMessage(msg){
    const list = read(KEYS.contact, []);
    msg.id = uid('msg'); msg.date = Date.now();
    list.push(msg);
    write(KEYS.contact, list);
  }

  // ---------------- Accessibility prefs ----------------
  function getA11y(){ return read(KEYS.a11y, { scale:1, contrast:false, dyslexia:false, underline:false, spacing:false, focus:false }); }
  function saveA11y(prefs){ write(KEYS.a11y, prefs); }

  // ---------------- Promo codes (hard-coded demo codes) ----------------
  const PROMO_CODES = { WELCOME10:0.10, SWEET15:0.15, FLOUR20:0.20 };
  function validatePromo(code){
    const c = (code||'').trim().toUpperCase();
    if(PROMO_CODES[c] !== undefined) return { code:c, discount: PROMO_CODES[c] };
    return null;
  }

  return {
    uid, hashPassword,
    getUsers, saveUsers, findUserByEmail, getSession, setSession, clearSession, getCurrentUser,
    createUser, login, logout, updateUser, changePassword,
    addAddress, removeAddress, setDefaultAddress,
    addPayment, removePayment,
    getCart, saveCart, addToCart, updateCartQty, removeFromCart, clearCart,
    getWishlist, toggleWishlist, isWishlisted,
    getOrders, getOrdersForUser, getOrderById, createOrder, computeOrderStatus,
    getReviews, getAllReviews, addReview,
    subscribeNewsletter, isSubscribed, saveContactMessage,
    getA11y, saveA11y,
    validatePromo,
  };
})();
