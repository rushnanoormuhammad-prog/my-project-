/* =============================================================
   COZA STORE — Application Script
   Vanilla JS, modular. Fake Store API + LocalStorage.
============================================================= */
'use strict';

/* =============================================================
   CONFIG & STATE
============================================================= */
const API_BASE = 'https://fakestoreapi.com';
const STORAGE_KEYS = { cart: 'coza_cart_v1', wishlist: 'coza_wishlist_v1' };

const CATEGORY_ICONS = {
  "electronics": "fa-laptop",
  "jewelery": "fa-gem",
  "men's clothing": "fa-shirt",
  "women's clothing": "fa-person-dress",
};
const CATEGORY_LABELS = {
  "electronics": "Electronics",
  "jewelery": "Jewelery",
  "men's clothing": "Men's Fashion",
  "women's clothing": "Women's Fashion",
};

const state = {
  allProducts: [],       // full catalogue from API
  categories: [],        // category name list from API
  shop: {                // shop page filter/sort state
    search: '',
    category: 'all',
    minPrice: null,
    maxPrice: null,
    minRating: 0,
    sort: 'featured',
  },
  cart: loadFromStorage(STORAGE_KEYS.cart, []),
  wishlist: loadFromStorage(STORAGE_KEYS.wishlist, []),
};

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn('Could not read from storage:', key, err);
    return fallback;
  }
}
function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Could not save to storage:', key, err);
  }
}

/* =============================================================
   UTILITIES
============================================================= */
function formatPrice(n) { return '$' + Number(n).toFixed(2); }

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function debounce(fn, delay = 350) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function renderStars(rate) {
  const rounded = Math.round(rate * 2) / 2; // nearest half
  let html = '';
  for (let i = 1; i <= 5; i++) {
    if (rounded >= i) html += '<i class="fas fa-star"></i>';
    else if (rounded >= i - 0.5) html += '<i class="fas fa-star-half-alt"></i>';
    else html += '<i class="far fa-star"></i>';
  }
  return html;
}

function categoryLabel(cat) {
  return CATEGORY_LABELS[cat] || (cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : 'General');
}
function categoryIcon(cat) {
  return CATEGORY_ICONS[cat] || 'fa-tag';
}

/* =============================================================
   TOAST NOTIFICATIONS
============================================================= */
function showToast(message, type = 'info') {
  const stack = document.getElementById('toastStack');
  const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${escapeHtml(message)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

/* =============================================================
   API LAYER
============================================================= */
async function fetchAllProducts() {
  const res = await fetch(`${API_BASE}/products`);
  if (!res.ok) throw new Error('Failed to load products (' + res.status + ')');
  return res.json();
}
async function fetchProductById(id) {
  const res = await fetch(`${API_BASE}/products/${id}`);
  if (!res.ok) throw new Error('Product not found');
  return res.json();
}
async function fetchCategories() {
  const res = await fetch(`${API_BASE}/products/categories`);
  if (!res.ok) throw new Error('Failed to load categories');
  return res.json();
}

/* =============================================================
   PAGE NAVIGATION
============================================================= */
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-' + pageId);
  if (target) target.classList.add('active');

  document.querySelectorAll('nav.main-nav a').forEach(a => a.classList.remove('active'));
  const navLink = document.getElementById('nav-' + pageId);
  if (navLink) navLink.classList.add('active');

  window.scrollTo({ top: 0, behavior: 'smooth' });
  closeMobileNav();
}

/* =============================================================
   MOBILE NAV
============================================================= */
function openMobileNav() {
  document.getElementById('mobileNav').classList.add('open');
  document.getElementById('overlay').classList.add('open');
}
function closeMobileNav() {
  document.getElementById('mobileNav').classList.remove('open');
  document.getElementById('overlay').classList.remove('open');
}

/* =============================================================
   HERO SLIDER
============================================================= */
const Slider = (() => {
  let current = 0;
  let timer = null;
  let slides, dots;

  function init() {
    slides = document.querySelectorAll('.slide');
    dots = document.querySelectorAll('.dot');
    if (!slides.length) return;
    start();
  }
  function goTo(index) {
    if (!slides.length) return;
    slides[current].classList.remove('active');
    dots[current].classList.remove('active');
    current = (index + slides.length) % slides.length;
    slides[current].classList.add('active');
    dots[current].classList.add('active');
  }
  function next() { goTo(current + 1); reset(); }
  function prev() { goTo(current - 1); reset(); }
  function start() { timer = setInterval(() => goTo(current + 1), 5000); }
  function reset() { clearInterval(timer); start(); }

  return { init, goTo, next, prev };
})();

/* =============================================================
   PRODUCT CARD TEMPLATE
============================================================= */
function productCardHTML(product, index = 0) {
  const inWishlist = state.wishlist.some(w => w.id === product.id);
  const delay = Math.min(index * 0.04, 0.4);
  return `
    <div class="product-card" style="animation-delay:${delay}s" data-id="${product.id}" data-category="${escapeHtml(product.category)}" onclick="openProductDetail(${product.id})">
      <div class="prod-img-wrap">
        <span class="prod-cat-tag">${escapeHtml(categoryLabel(product.category))}</span>
        <img src="${product.image}" alt="${escapeHtml(product.title)}" loading="lazy" />
        <div class="wishlist-icon ${inWishlist ? 'active' : ''}" onclick="event.stopPropagation(); toggleWishlist(${product.id})" title="Toggle wishlist">
          <i class="${inWishlist ? 'fas' : 'far'} fa-heart"></i>
        </div>
        <div class="add-to-cart-overlay" onclick="event.stopPropagation(); addToCart(${product.id})">
          <i class="fas fa-bag-shopping"></i> Add to Cart
        </div>
      </div>
      <div class="prod-info">
        <p class="prod-name">${escapeHtml(product.title)}</p>
        <div class="prod-rating">
          <span class="stars">${renderStars(product.rating?.rate || 0)}</span>
          <span>(${product.rating?.count ?? 0})</span>
        </div>
        <div class="prod-bottom-row">
          <span class="prod-price">${formatPrice(product.price)}</span>
          <span class="prod-view-btn" onclick="event.stopPropagation(); openProductDetail(${product.id})">View <i class="fas fa-arrow-right"></i></span>
        </div>
      </div>
    </div>`;
}

function skeletonCardsHTML(count = 8) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-card">
        <div class="skeleton-block img"></div>
        <div class="sk-lines">
          <div class="skeleton-block"></div>
          <div class="skeleton-block"></div>
          <div class="skeleton-block"></div>
        </div>
      </div>`;
  }
  return html;
}

function emptyStateHTML(message, showReset = false) {
  return `
    <div class="grid-state">
      <i class="fas fa-box-open"></i>
      <h4>No products found</h4>
      <p>${escapeHtml(message)}</p>
      ${showReset ? '<button class="btn btn-dark" onclick="resetShopFilters()">Clear Filters</button>' : ''}
    </div>`;
}
function errorStateHTML(message, retryFn) {
  return `
    <div class="grid-state">
      <i class="fas fa-triangle-exclamation"></i>
      <h4>Something went wrong</h4>
      <p>${escapeHtml(message)}</p>
      <button class="btn btn-dark" onclick="${retryFn}">Try Again</button>
    </div>`;
}

/* =============================================================
   HOME PAGE
============================================================= */
async function initHomePage() {
  Slider.init();
  await renderCategoryGrid();
  await renderFeaturedProducts();
}

async function renderCategoryGrid() {
  const grid = document.getElementById('homeCatGrid');
  if (!grid) return;
  try {
    if (!state.categories.length) state.categories = await fetchCategories();
    grid.innerHTML = state.categories.map(cat => `
      <div class="cat-card" onclick="goToShopWithCategory('${escapeHtml(cat)}')">
        <i class="fas ${categoryIcon(cat)}"></i>
        <h3>${escapeHtml(categoryLabel(cat))}</h3>
        <p>Shop the collection</p>
      </div>`).join('');
  } catch (err) {
    grid.innerHTML = errorStateHTML('Could not load categories right now.', 'renderCategoryGrid()');
  }
}

async function renderFeaturedProducts() {
  const grid = document.getElementById('homeProductGrid');
  if (!grid) return;
  grid.innerHTML = skeletonCardsHTML(8);
  try {
    if (!state.allProducts.length) state.allProducts = await fetchAllProducts();
    const featured = state.allProducts.slice(0, 8);
    grid.innerHTML = featured.length
      ? featured.map((p, i) => productCardHTML(p, i)).join('')
      : emptyStateHTML('No featured products available right now.');
  } catch (err) {
    grid.innerHTML = errorStateHTML('We could not load products from the store.', 'renderFeaturedProducts()');
  }
}

function goToShopWithCategory(cat) {
  state.shop.category = cat;
  showPage('shop');
  initShopPage(true);
}

/* =============================================================
   SHOP PAGE
============================================================= */
let shopInitialized = false;

async function initShopPage(forceCategorySync = false) {
  const grid = document.getElementById('shopProductGrid');
  grid.innerHTML = skeletonCardsHTML(9);

  try {
    if (!state.allProducts.length) state.allProducts = await fetchAllProducts();
    if (!state.categories.length) state.categories = await fetchCategories();

    if (!shopInitialized) {
      buildShopSidebar();
      bindShopControls();
      shopInitialized = true;
    }
    if (forceCategorySync) syncCategorySidebarUI();

    applyShopFilters();
  } catch (err) {
    grid.innerHTML = errorStateHTML('We could not load the shop catalogue.', 'initShopPage()');
  }
}

function buildShopSidebar() {
  const list = document.getElementById('categoryRadioList');
  const allCount = state.allProducts.length;
  const rows = [`<div class="cat-radio active" data-cat="all" onclick="selectShopCategory('all')"><span>All Products</span><span class="count">${allCount}</span></div>`];
  state.categories.forEach(cat => {
    const count = state.allProducts.filter(p => p.category === cat).length;
    rows.push(`<div class="cat-radio" data-cat="${escapeHtml(cat)}" onclick="selectShopCategory('${escapeHtml(cat)}')"><span>${escapeHtml(categoryLabel(cat))}</span><span class="count">${count}</span></div>`);
  });
  list.innerHTML = rows.join('');

  const prices = state.allProducts.map(p => p.price);
  const maxPrice = Math.ceil(Math.max(...prices, 0));
  document.getElementById('priceMaxInput').placeholder = maxPrice;
  document.getElementById('priceRange').max = maxPrice;
  document.getElementById('priceRange').value = maxPrice;
  document.getElementById('priceHint').textContent = `Up to ${formatPrice(maxPrice)}`;
}

function syncCategorySidebarUI() {
  document.querySelectorAll('.cat-radio').forEach(el => {
    el.classList.toggle('active', el.dataset.cat === state.shop.category);
  });
}

function bindShopControls() {
  const searchInput = document.getElementById('shopSearchInput');
  searchInput.addEventListener('input', debounce(() => {
    state.shop.search = searchInput.value.trim().toLowerCase();
    applyShopFilters();
  }, 300));

  document.getElementById('sortSelect').addEventListener('change', (e) => {
    state.shop.sort = e.target.value;
    applyShopFilters();
  });

  document.getElementById('priceMinInput').addEventListener('input', debounce((e) => {
    state.shop.minPrice = e.target.value === '' ? null : Number(e.target.value);
    applyShopFilters();
  }, 400));
  document.getElementById('priceMaxInput').addEventListener('input', debounce((e) => {
    state.shop.maxPrice = e.target.value === '' ? null : Number(e.target.value);
    applyShopFilters();
  }, 400));
  document.getElementById('priceRange').addEventListener('input', (e) => {
    state.shop.maxPrice = Number(e.target.value);
    document.getElementById('priceMaxInput').value = e.target.value;
    document.getElementById('priceHint').textContent = `Up to ${formatPrice(e.target.value)}`;
    applyShopFilters();
  });

  document.querySelectorAll('.rating-filter').forEach(el => {
    el.addEventListener('click', () => {
      const rating = Number(el.dataset.rating);
      state.shop.minRating = state.shop.minRating === rating ? 0 : rating;
      document.querySelectorAll('.rating-filter').forEach(r => r.classList.remove('active'));
      if (state.shop.minRating > 0) el.classList.add('active');
      applyShopFilters();
    });
  });
}

function selectShopCategory(cat) {
  state.shop.category = cat;
  syncCategorySidebarUI();
  applyShopFilters();
}

function resetShopFilters() {
  state.shop = { search: '', category: 'all', minPrice: null, maxPrice: null, minRating: 0, sort: 'featured' };
  document.getElementById('shopSearchInput').value = '';
  document.getElementById('sortSelect').value = 'featured';
  document.getElementById('priceMinInput').value = '';
  const grid = document.getElementById('shopProductGrid');
  buildShopSidebar();
  syncCategorySidebarUI();
  document.querySelectorAll('.rating-filter').forEach(r => r.classList.remove('active'));
  applyShopFilters();
}

function getFilteredSortedProducts() {
  const { search, category, minPrice, maxPrice, minRating, sort } = state.shop;
  let list = [...state.allProducts];

  if (category !== 'all') list = list.filter(p => p.category === category);
  if (search) list = list.filter(p => p.title.toLowerCase().includes(search) || p.category.toLowerCase().includes(search));
  if (minPrice !== null && !isNaN(minPrice)) list = list.filter(p => p.price >= minPrice);
  if (maxPrice !== null && !isNaN(maxPrice)) list = list.filter(p => p.price <= maxPrice);
  if (minRating > 0) list = list.filter(p => (p.rating?.rate || 0) >= minRating);

  switch (sort) {
    case 'price-asc': list.sort((a, b) => a.price - b.price); break;
    case 'price-desc': list.sort((a, b) => b.price - a.price); break;
    case 'rating-desc': list.sort((a, b) => (b.rating?.rate || 0) - (a.rating?.rate || 0)); break;
    case 'name-asc': list.sort((a, b) => a.title.localeCompare(b.title)); break;
    default: break; // featured = API order
  }
  return list;
}

function applyShopFilters() {
  const grid = document.getElementById('shopProductGrid');
  const countEl = document.getElementById('resultsCount');
  const results = getFilteredSortedProducts();

  countEl.innerHTML = `<b>${results.length}</b> product${results.length === 1 ? '' : 's'} found`;
  grid.innerHTML = results.length
    ? results.map((p, i) => productCardHTML(p, i)).join('')
    : emptyStateHTML('Try adjusting your search, category, or price filters.', true);
}

function toggleMobileFilters() {
  document.getElementById('shopSidebar').classList.toggle('open');
}

/* =============================================================
   PRODUCT DETAIL PAGE
============================================================= */
let pdState = { product: null, qty: 1 };

async function openProductDetail(id) {
  document.getElementById('pdMainImg').style.opacity = '.3';

  try {
    let product = state.allProducts.find(p => p.id === id);
    if (!product) product = await fetchProductById(id);
    pdState = { product, qty: 1 };
    renderProductDetail(product);
    renderRelatedProducts(product);
  } catch (err) {
    showToast('Could not load this product.', 'error');
  } finally {
    document.getElementById('pdMainImg').style.opacity = '1';
  }
}

function renderProductDetail(product) {
  document.getElementById('pdCategoryBadge').textContent = categoryLabel(product.category);
  document.getElementById('pdName').textContent = product.title;
  document.getElementById('pdCrumbName').textContent = product.title;
  document.getElementById('pdPrice').textContent = formatPrice(product.price);
  document.getElementById('pdStars').innerHTML = renderStars(product.rating?.rate || 0);
  document.getElementById('pdRatingText').textContent = `${product.rating?.rate ?? '—'} · ${product.rating?.count ?? 0} reviews`;
  document.getElementById('pdDesc').textContent = product.description;
  document.getElementById('pdSku').textContent = 'CZ-' + String(product.id).padStart(4, '0');
  document.getElementById('pdCategory').textContent = categoryLabel(product.category);
  document.getElementById('pdMainImg').src = product.image;
  document.getElementById('pdMainImg').alt = product.title;

  const thumbWrap = document.getElementById('pdThumbs');
  thumbWrap.innerHTML = `<img src="${product.image}" class="active" onclick="pdSwitchThumb(this)" alt="${escapeHtml(product.title)}" />`;

  pdState.qty = 1;
  document.getElementById('pdQty').textContent = 1;

  const inWishlist = state.wishlist.some(w => w.id === product.id);
  const wishBtn = document.getElementById('pdWishBtn');
  wishBtn.classList.toggle('active', inWishlist);
  wishBtn.querySelector('i').className = inWishlist ? 'fas fa-heart' : 'far fa-heart';
}

function pdSwitchThumb(el) {
  document.getElementById('pdMainImg').src = el.src;
  document.querySelectorAll('.pd-thumbs img').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
}

function pdChangeQty(delta) {
  pdState.qty = Math.max(1, pdState.qty + delta);
  document.getElementById('pdQty').textContent = pdState.qty;
}

function pdAddToCart() {
  if (!pdState.product) return;
  addToCart(pdState.product.id, pdState.qty);
}

function pdToggleWishlist() {
  if (!pdState.product) return;
  toggleWishlist(pdState.product.id);
  const inWishlist = state.wishlist.some(w => w.id === pdState.product.id);
  const wishBtn = document.getElementById('pdWishBtn');
  wishBtn.classList.toggle('active', inWishlist);
  wishBtn.querySelector('i').className = inWishlist ? 'fas fa-heart' : 'far fa-heart';
}

function renderRelatedProducts(product) {
  const grid = document.getElementById('pdRelatedGrid');
  let pool = state.allProducts.filter(p => p.id !== product.id && p.category === product.category);
  if (pool.length < 4) {
    const extra = state.allProducts.filter(p => p.id !== product.id && !pool.includes(p));
    pool = pool.concat(extra);
  }
  const picked = pool.slice(0, 4);
  grid.innerHTML = picked.length
    ? picked.map((p, i) => productCardHTML(p, i)).join('')
    : '<p style="color:var(--muted); grid-column:1/-1;">No related products found.</p>';
}

/* =============================================================
   CART
============================================================= */
function addToCart(productId, qty = 1) {
  const product = state.allProducts.find(p => p.id === productId) || pdState.product;
  if (!product) return;

  const existing = state.cart.find(item => item.id === productId);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ id: product.id, title: product.title, price: product.price, image: product.image, qty });
  }
  persistCart();
  showToast(`Added "${truncate(product.title, 40)}" to cart`, 'success');
  renderCartDrawer();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter(item => item.id !== productId);
  persistCart();
  renderCartDrawer();
}

function changeCartQty(productId, delta) {
  const item = state.cart.find(i => i.id === productId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(productId);
    return;
  }
  persistCart();
  renderCartDrawer();
}

function cartTotal() {
  return state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
}
function cartCount() {
  return state.cart.reduce((sum, i) => sum + i.qty, 0);
}

function persistCart() {
  saveToStorage(STORAGE_KEYS.cart, state.cart);
  updateHeaderCounters();
}

function renderCartDrawer() {
  const body = document.getElementById('cartDrawerBody');
  const footer = document.getElementById('cartDrawerFooter');

  if (!state.cart.length) {
    body.innerHTML = `
      <div class="drawer-empty">
        <i class="fas fa-bag-shopping"></i>
        <h4>Your cart is empty</h4>
        <p>Looks like you haven't added anything yet.</p>
        <button class="btn btn-dark btn-sm" onclick="closeDrawer('cart'); showPage('shop'); initShopPage();">Start Shopping</button>
      </div>`;
    footer.style.display = 'none';
    return;
  }

  footer.style.display = 'block';
  body.innerHTML = state.cart.map(item => `
    <div class="drawer-item">
      <img src="${item.image}" alt="${escapeHtml(item.title)}" onclick="closeDrawer('cart'); openProductDetail(${item.id})" />
      <div class="drawer-item-info">
        <h5 onclick="closeDrawer('cart'); openProductDetail(${item.id})">${escapeHtml(item.title)}</h5>
        <p class="di-price">${formatPrice(item.price)}</p>
        <div class="drawer-item-row">
          <div class="di-qty">
            <button onclick="changeCartQty(${item.id}, -1)" aria-label="Decrease quantity">−</button>
            <span>${item.qty}</span>
            <button onclick="changeCartQty(${item.id}, 1)" aria-label="Increase quantity">+</button>
          </div>
          <button class="di-remove" onclick="removeFromCart(${item.id})">Remove</button>
        </div>
      </div>
    </div>`).join('');

  document.getElementById('cartSubtotal').textContent = formatPrice(cartTotal());
}

function checkoutCart() {
  if (!state.cart.length) return;
  showToast('Order placed! Thank you for shopping with COZA.', 'success');
  state.cart = [];
  persistCart();
  renderCartDrawer();
  closeDrawer('cart');
}

/* =============================================================
   WISHLIST
============================================================= */
function toggleWishlist(productId) {
  const product = state.allProducts.find(p => p.id === productId) || pdState.product;
  if (!product) return;

  const idx = state.wishlist.findIndex(w => w.id === productId);
  if (idx > -1) {
    state.wishlist.splice(idx, 1);
    showToast('Removed from wishlist', 'info');
  } else {
    state.wishlist.push({ id: product.id, title: product.title, price: product.price, image: product.image });
    showToast('Added to wishlist', 'success');
  }
  saveToStorage(STORAGE_KEYS.wishlist, state.wishlist);
  updateHeaderCounters();
  renderWishlistDrawer();
  refreshWishlistIconsOnScreen();
}

function removeFromWishlist(productId) {
  state.wishlist = state.wishlist.filter(w => w.id !== productId);
  saveToStorage(STORAGE_KEYS.wishlist, state.wishlist);
  updateHeaderCounters();
  renderWishlistDrawer();
  refreshWishlistIconsOnScreen();
}

function refreshWishlistIconsOnScreen() {
  document.querySelectorAll('.product-card').forEach(card => {
    const id = Number(card.dataset.id);
    const icon = card.querySelector('.wishlist-icon');
    if (!icon) return;
    const active = state.wishlist.some(w => w.id === id);
    icon.classList.toggle('active', active);
    icon.querySelector('i').className = active ? 'fas fa-heart' : 'far fa-heart';
  });
  if (pdState.product) {
    const active = state.wishlist.some(w => w.id === pdState.product.id);
    const wishBtn = document.getElementById('pdWishBtn');
    if (wishBtn) {
      wishBtn.classList.toggle('active', active);
      wishBtn.querySelector('i').className = active ? 'fas fa-heart' : 'far fa-heart';
    }
  }
}

function renderWishlistDrawer() {
  const body = document.getElementById('wishlistDrawerBody');

  if (!state.wishlist.length) {
    body.innerHTML = `
      <div class="drawer-empty">
        <i class="fas fa-heart"></i>
        <h4>Your wishlist is empty</h4>
        <p>Save items you love for later.</p>
        <button class="btn btn-dark btn-sm" onclick="closeDrawer('wishlist'); showPage('shop'); initShopPage();">Browse Products</button>
      </div>`;
    return;
  }

  body.innerHTML = state.wishlist.map(item => `
    <div class="drawer-item">
      <img src="${item.image}" alt="${escapeHtml(item.title)}" onclick="closeDrawer('wishlist'); openProductDetail(${item.id})" />
      <div class="drawer-item-info">
        <h5 onclick="closeDrawer('wishlist'); openProductDetail(${item.id})">${escapeHtml(item.title)}</h5>
        <p class="di-price">${formatPrice(item.price)}</p>
        <div class="drawer-item-row">
          <button class="di-move" onclick="addToCart(${item.id}); removeFromWishlist(${item.id})"><i class="fas fa-bag-shopping"></i> Move to Cart</button>
          <button class="di-remove" onclick="removeFromWishlist(${item.id})">Remove</button>
        </div>
      </div>
    </div>`).join('');
}

/* =============================================================
   HEADER COUNTERS & DRAWERS
============================================================= */
function updateHeaderCounters() {
  document.querySelectorAll('.cart-count').forEach(el => el.textContent = cartCount());
  document.querySelectorAll('.wishlist-count').forEach(el => el.textContent = state.wishlist.length);
}

function openDrawer(which) {
  const overlay = document.getElementById('drawerOverlay');
  overlay.classList.add('open');
  if (which === 'cart') {
    document.getElementById('cartDrawer').classList.add('open');
    renderCartDrawer();
  } else {
    document.getElementById('wishlistDrawer').classList.add('open');
    renderWishlistDrawer();
  }
}
function closeDrawer(which) {
  document.getElementById('drawerOverlay').classList.remove('open');
  document.getElementById('cartDrawer').classList.remove('open');
  document.getElementById('wishlistDrawer').classList.remove('open');
}

/* =============================================================
   SEARCH (navbar quick search -> shop page)
============================================================= */
function submitNavSearch(inputEl) {
  const q = inputEl.value.trim();
  state.shop.search = q.toLowerCase();
  showPage('shop');
  initShopPage().then(() => {
    document.getElementById('shopSearchInput').value = q;
  });
}
function handleNavSearchKey(e, inputEl) {
  if (e.key === 'Enter') submitNavSearch(inputEl);
}

/* =============================================================
   CONTACT FORM
============================================================= */
function submitContactForm(e) {
  e.preventDefault();
  const email = document.getElementById('contactEmail');
  const message = document.getElementById('contactMessage');
  let valid = true;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
  toggleFieldError(email, !emailValid);
  if (!emailValid) valid = false;

  const messageValid = message.value.trim().length >= 10;
  toggleFieldError(message, !messageValid);
  if (!messageValid) valid = false;

  if (!valid) {
    showToast('Please fix the highlighted fields.', 'error');
    return;
  }

  showToast("Message sent! We'll be in touch shortly.", 'success');
  e.target.reset();
}
function toggleFieldError(inputEl, hasError) {
  const group = inputEl.closest('.form-group');
  group.classList.toggle('has-error', hasError);
}

/* =============================================================
   NEWSLETTER
============================================================= */
function subscribeNewsletter(e) {
  e.preventDefault();
  const input = document.getElementById('newsletterInput');
  const msg = document.getElementById('newsletterMsg');
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
  if (!valid) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }
  msg.textContent = 'Thanks for subscribing!';
  input.value = '';
  showToast('Subscribed! Thank you.', 'success');
  setTimeout(() => msg.textContent = '', 4000);
}

/* =============================================================
   MISC HELPERS
============================================================= */
function truncate(str, len) { return str.length > len ? str.slice(0, len).trim() + '…' : str; }

/* =============================================================
   INIT
============================================================= */
document.addEventListener('DOMContentLoaded', () => {
  updateHeaderCounters();
  initHomePage();

  // Sticky header shadow on scroll
  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 10);
    const btn = document.getElementById('scrollTop');
    btn.classList.toggle('visible', window.scrollY > 400);
  });
});
