const DATA_URL = './items.json';
const GRID_PAGE_SIZE = 24;
const TABLE_PAGE_SIZE = 20;

let products = [];
let state = {
  query: '',
  category: 'all',
  stock: 'all',
  sort: 'relevance',
  view: 'grid',
  gridLimit: GRID_PAGE_SIZE,
  page: 1
};

const els = {
  searchInput: document.querySelector('#searchInput'),
  clearSearch: document.querySelector('#clearSearch'),
  suggestions: document.querySelector('#suggestions'),
  categoryFilter: document.querySelector('#categoryFilter'),
  stockFilter: document.querySelector('#stockFilter'),
  sortSelect: document.querySelector('#sortSelect'),
  resultCount: document.querySelector('#resultCount'),
  searchReason: document.querySelector('#searchReason'),
  results: document.querySelector('#results'),
  emptyState: document.querySelector('#emptyState'),
  template: document.querySelector('#productCardTemplate'),
  skeletonTemplate: document.querySelector('#skeletonCardTemplate'),
  activeFilters: document.querySelector('#activeFilters'),
  viewGridBtn: document.querySelector('#viewGridBtn'),
  viewTableBtn: document.querySelector('#viewTableBtn'),
  tableWrap: document.querySelector('#tableWrap'),
  tableBody: document.querySelector('#tableBody'),
  tableHead: document.querySelector('.dataTable thead'),
  loadMoreWrap: document.querySelector('#loadMoreWrap'),
  loadMoreBtn: document.querySelector('#loadMoreBtn'),
  pagination: document.querySelector('#pagination'),
  modalOverlay: document.querySelector('#modalOverlay'),
  modal: document.querySelector('#productModal'),
  modalClose: document.querySelector('#modalClose'),
  modalImage: document.querySelector('#modalImage'),
  modalBadges: document.querySelector('#modalBadges'),
  modalTitle: document.querySelector('#modalTitle'),
  modalBrand: document.querySelector('#modalBrand'),
  modalRating: document.querySelector('#modalRating'),
  modalDescription: document.querySelector('#modalDescription'),
  modalSpecs: document.querySelector('#modalSpecs'),
  modalTags: document.querySelector('#modalTags'),
  modalPrice: document.querySelector('#modalPrice')
};

const clean = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
const normalize = (value) => clean(value).toLowerCase();
const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value) || 0);
const titleCase = (value) => clean(value).toLowerCase().replace(/\b\w/g, char => char.toUpperCase());

function prepareProduct(item) {
  const title = titleCase(item.title);
  const tags = Array.isArray(item.tags) ? item.tags.map(clean).filter(Boolean) : [];
  const searchable = [title, item.brand, item.category, tags.join(' '), item.description].map(normalize).join(' ');

  return {
    ...item,
    title,
    brand: clean(item.brand),
    category: clean(item.category),
    tags,
    price: Number(item.price) || 0,
    rating: item.rating == null ? null : Number(item.rating),
    reviews: Number(item.reviews) || 0,
    description: clean(item.description) || 'No description yet — shown with enough product detail to keep browsing useful.',
    searchable
  };
}

function scoreProduct(product, query) {
  if (!query) return (product.inStock ? 5 : 0) + (product.rating ?? 0) + Math.log10(product.reviews + 1);

  const tokens = normalize(query).split(' ').filter(Boolean);
  let score = 0;
  let matched = false;
  const title = normalize(product.title);
  const brand = normalize(product.brand);
  const category = normalize(product.category);
  const tagText = normalize(product.tags.join(' '));

  for (const token of tokens) {
    if (title.includes(token)) { score += 10; matched = true; }
    if (category.includes(token)) { score += 7; matched = true; }
    if (tagText.includes(token)) { score += 6; matched = true; }
    if (brand.includes(token)) { score += 5; matched = true; }
    if (product.searchable.includes(token)) { score += 2; matched = true; }
  }

  if (!matched) return 0;

  if (normalize(product.title) === normalize(query)) score += 20;
  if (product.inStock) score += 1.5;
  if (product.rating) score += product.rating / 2;
  score += Math.min(Math.log10(product.reviews + 1), 3);
  return score;
}

const sorters = {
  relevance: (a, b) => b.score - a.score,
  rating: (a, b) => (b.product.rating ?? 0) - (a.product.rating ?? 0) || b.product.reviews - a.product.reviews,
  'price-low': (a, b) => a.product.price - b.product.price,
  'price-high': (a, b) => b.product.price - a.product.price,
  newest: (a, b) => new Date(b.product.releasedAt) - new Date(a.product.releasedAt),
  'title-asc': (a, b) => a.product.title.localeCompare(b.product.title),
  'title-desc': (a, b) => b.product.title.localeCompare(a.product.title)
};

function filterAndRank() {
  const query = normalize(state.query);
  let result = products.map(product => ({ product, score: scoreProduct(product, query) }));

  if (query) result = result.filter(({ score }) => score > 0);
  if (state.category !== 'all') result = result.filter(({ product }) => product.category === state.category);
  if (state.stock === 'in') result = result.filter(({ product }) => product.inStock);

  return result.sort(sorters[state.sort] || sorters.relevance).map(({ product }) => product);
}

const PLACEHOLDER_PALETTES = [
  ['#f1e8da', '#b5651d'],
  ['#e7eee2', '#5a7a52'],
  ['#eee4ef', '#8a5fa3'],
  ['#e4edf1', '#3f7a93'],
  ['#f3e6e2', '#b3432f']
];

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash;
}

function buildPlaceholder(product) {
  const [bg, ink] = PLACEHOLDER_PALETTES[hashString(product.category || product.title) % PLACEHOLDER_PALETTES.length];
  const wrap = document.createElement('div');
  wrap.className = 'imgPlaceholder';
  wrap.style.background = bg;
  wrap.innerHTML = `
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="${ink}" stroke-width="1.6"/>
      <circle cx="8.5" cy="10" r="1.6" stroke="${ink}" stroke-width="1.6"/>
      <path d="M4.5 16.5L9 12.5C9.7 11.9 10.7 11.9 11.4 12.5L14 14.8" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13 16.5L16.5 13.3C17.2 12.7 18.2 12.7 18.9 13.3L20 14.3" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <span style="color:${ink}">${product.category || 'No image yet'}</span>
  `;
  return wrap;
}

function renderCard(product) {
  const node = els.template.content.cloneNode(true);
  const card = node.querySelector('.card');
  card.dataset.id = product.id;
  const imageWrap = node.querySelector('.imageWrap');
  const badges = node.querySelector('.badges');

  if (product.image) {
    const img = document.createElement('img');
    img.src = product.image;
    img.alt = product.title;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.remove();
      imageWrap.appendChild(buildPlaceholder(product));
    }, { once: true });
    imageWrap.appendChild(img);
  } else {
    imageWrap.appendChild(buildPlaceholder(product));
  }

  badges.innerHTML = `
    <span class="badge">${product.category}</span>
    <span class="badge ${product.inStock ? 'stock' : 'out'}">${product.inStock ? 'In stock' : 'Out of stock'}</span>
  `;

  node.querySelector('h2').textContent = product.title;
  node.querySelector('.description').textContent = product.description;
  node.querySelector('.details').innerHTML = [
    product.brand,
    ...product.tags.slice(0, 3).map(titleCase)
  ].map(detail => `<span>${detail}</span>`).join(' · ');
  node.querySelector('.price').textContent = money(product.price);
  node.querySelector('.score').textContent = product.rating ? `★ ${product.rating.toFixed(1)} · ${product.reviews} reviews` : 'New / unrated';
  return node;
}

function renderSkeletons(container, count, asTable) {
  container.innerHTML = '';
  for (let i = 0; i < count; i += 1) {
    if (asTable) {
      const tr = document.createElement('tr');
      tr.className = 'skeletonRow';
      tr.innerHTML = `<td><div class="skeleton" style="width:48px;height:48px;border-radius:8px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:70%;height:14px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:50%;height:14px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:50%;height:14px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:40%;height:14px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:40%;height:14px"></div></td>
        <td><div class="skeleton skeletonLine" style="width:60%;height:14px"></div></td>`;
      container.appendChild(tr);
    } else {
      container.appendChild(els.skeletonTemplate.content.cloneNode(true));
    }
  }
}

function renderTableRow(product) {
  const tr = document.createElement('tr');
  tr.dataset.id = product.id;
  tr.innerHTML = `
    <td class="thImg">${product.image
      ? `<img src="${product.image}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'tImgFallback',textContent:'${(product.category || '?').charAt(0)}'}))" />`
      : `<div class="tImgFallback">${(product.category || '?').charAt(0)}</div>`}</td>
    <td>
      <div class="tProduct">
        <span class="tTitle">${product.title}</span>
        <span class="tDesc">${product.description}</span>
      </div>
    </td>
    <td>${product.category}</td>
    <td>${product.brand}</td>
    <td class="tPrice">${money(product.price)}</td>
    <td>${product.rating ? `★ ${product.rating.toFixed(1)} <span class="tMuted">(${product.reviews})</span>` : '<span class="tMuted">New</span>'}</td>
    <td><span class="badge ${product.inStock ? 'stock' : 'out'}">${product.inStock ? 'In stock' : 'Out of stock'}</span></td>
  `;
  return tr;
}

function updateSortIndicators() {
  els.tableHead.querySelectorAll('.sortable').forEach(th => {
    th.classList.remove('sortAsc', 'sortDesc');
    if (th.dataset.sortAsc === state.sort) th.classList.add('sortAsc');
    if (th.dataset.sortDesc === state.sort && th.dataset.sortDesc !== th.dataset.sortAsc) th.classList.add('sortDesc');
  });
}

function renderChips() {
  const chips = [];
  if (state.query) chips.push({ label: `“${state.query}”`, clear: () => { state.query = ''; els.searchInput.value = ''; } });
  if (state.category !== 'all') chips.push({ label: state.category, clear: () => { state.category = 'all'; els.categoryFilter.value = 'all'; } });
  if (state.stock === 'in') chips.push({ label: 'In stock only', clear: () => { state.stock = 'all'; els.stockFilter.value = 'all'; } });

  els.activeFilters.classList.toggle('hidden', chips.length === 0);
  els.activeFilters.innerHTML = '';
  chips.forEach(chip => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.innerHTML = `${chip.label} <span aria-hidden="true">×</span>`;
    btn.addEventListener('click', () => { chip.clear(); resetPaging(); render(); });
    els.activeFilters.appendChild(btn);
  });
}

function resetPaging() {
  state.gridLimit = GRID_PAGE_SIZE;
  state.page = 1;
}

function renderPagination(totalItems) {
  const totalPages = Math.max(1, Math.ceil(totalItems / TABLE_PAGE_SIZE));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  els.pagination.classList.toggle('hidden', state.view !== 'table' || totalPages <= 1);
  if (state.view !== 'table' || totalPages <= 1) { els.pagination.innerHTML = ''; return; }

  const makeBtn = (label, page, opts = {}) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.className = 'pageBtn' + (opts.active ? ' active' : '');
    btn.disabled = !!opts.disabled;
    btn.addEventListener('click', () => { state.page = page; render(); window.scrollTo({ top: els.tableWrap.offsetTop - 90, behavior: 'smooth' }); });
    return btn;
  };

  els.pagination.innerHTML = '';
  els.pagination.appendChild(makeBtn('Prev', state.page - 1, { disabled: state.page === 1 }));

  const pages = new Set([1, totalPages, state.page, state.page - 1, state.page + 1]);
  let prev = 0;
  [...pages].filter(p => p >= 1 && p <= totalPages).sort((a, b) => a - b).forEach(p => {
    if (p - prev > 1) {
      const dots = document.createElement('span');
      dots.className = 'pageDots';
      dots.textContent = '…';
      els.pagination.appendChild(dots);
    }
    els.pagination.appendChild(makeBtn(String(p), p, { active: p === state.page }));
    prev = p;
  });

  els.pagination.appendChild(makeBtn('Next', state.page + 1, { disabled: state.page === totalPages }));
}

function render() {
  const matches = filterAndRank();
  renderChips();

  const isTable = state.view === 'table';
  els.results.classList.toggle('hidden', isTable);
  els.tableWrap.classList.toggle('hidden', !isTable);
  els.loadMoreWrap.classList.toggle('hidden', isTable);

  if (isTable) {
    const totalPages = Math.max(1, Math.ceil(matches.length / TABLE_PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), totalPages);
    const start = (state.page - 1) * TABLE_PAGE_SIZE;
    const pageItems = matches.slice(start, start + TABLE_PAGE_SIZE);
    els.tableBody.innerHTML = '';
    pageItems.forEach(product => els.tableBody.appendChild(renderTableRow(product)));
    updateSortIndicators();
    renderPagination(matches.length);
  } else {
    const visible = matches.slice(0, state.gridLimit);
    els.results.innerHTML = '';
    visible.forEach(product => els.results.appendChild(renderCard(product)));
    els.loadMoreWrap.classList.toggle('hidden', visible.length >= matches.length);
  }

  els.resultCount.textContent = `${matches.length.toLocaleString()} result${matches.length === 1 ? '' : 's'}`;
  els.searchReason.textContent = state.query ? `Ranked for “${state.query}” across title, category, tags, brand, and description.` : 'Showing a quality-weighted browse view.';
  els.emptyState.classList.toggle('hidden', matches.length !== 0);

  syncUrl();
}

function setView(view) {
  state.view = view;
  resetPaging();
  els.viewGridBtn.classList.toggle('active', view === 'grid');
  els.viewTableBtn.classList.toggle('active', view === 'table');
  render();
}

function syncUrl() {
  const params = new URLSearchParams();
  if (state.query) params.set('q', state.query);
  if (state.category !== 'all') params.set('category', state.category);
  if (state.stock !== 'all') params.set('stock', state.stock);
  if (state.sort !== 'relevance') params.set('sort', state.sort);
  if (state.view !== 'grid') params.set('view', state.view);
  if (state.view === 'table' && state.page > 1) params.set('page', String(state.page));
  const qs = params.toString();
  const url = qs ? `${location.pathname}?${qs}` : location.pathname;
  history.replaceState(null, '', url);
}

function restoreFromUrl() {
  const params = new URLSearchParams(location.search);
  if (params.has('q')) state.query = params.get('q');
  if (params.has('category')) state.category = params.get('category');
  if (params.has('stock')) state.stock = params.get('stock');
  if (params.has('sort')) state.sort = params.get('sort');
  if (params.has('view')) state.view = params.get('view') === 'table' ? 'table' : 'grid';
  if (params.has('page')) state.page = Math.max(1, Number(params.get('page')) || 1);

  els.searchInput.value = state.query;
  els.stockFilter.value = state.stock;
  if (els.sortSelect.querySelector(`option[value="${state.sort}"]`)) els.sortSelect.value = state.sort;
  els.viewGridBtn.classList.toggle('active', state.view === 'grid');
  els.viewTableBtn.classList.toggle('active', state.view === 'table');
}

function initFilters() {
  [...new Set(products.map(product => product.category))].sort().forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    els.categoryFilter.appendChild(option);
  });
  if (els.categoryFilter.querySelector(`option[value="${state.category}"]`)) els.categoryFilter.value = state.category;

  const popular = ['minimal tray', 'oak lamp', 'rattan outdoor', 'storage crate', 'linen textiles'];
  popular.forEach(term => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = term;
    button.addEventListener('click', () => {
      state.query = term;
      els.searchInput.value = term;
      resetPaging();
      render();
    });
    els.suggestions.appendChild(button);
  });
}

async function loadProducts() {
  renderSkeletons(els.results, 8, false);

  try {
    const res = await fetch(DATA_URL, { cache: 'no-store' });

    if (!res.ok) {
      throw new Error(`Could not load catalog from ${DATA_URL}`);
    }

    const raw = await res.json();
    const items = Array.isArray(raw) ? raw : raw.items;

    if (!Array.isArray(items)) {
      throw new Error('Catalog JSON was not an array');
    }

    products = items.map(prepareProduct);
    productsById = new Map(products.map(p => [String(p.id), p]));

    restoreFromUrl();
    initFilters();
    render();
  } catch (error) {
    console.error(error);

    els.results.innerHTML = '';
    els.emptyState.classList.remove('hidden');
    els.emptyState.querySelector('h2').textContent = 'Catalog did not load.';
    els.emptyState.querySelector('p').textContent =
      'Make sure items.json is in the same folder as app.js, then run the app with: python3 -m http.server 5173';

    els.resultCount.textContent = 'Could not load the product catalog.';
    els.searchReason.textContent = 'This app loads the provided catalog locally from ./items.json.';
  }
}

let productsById = new Map();

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function openModal(productId) {
  const product = productsById.get(String(productId));
  if (!product) return;

  els.modalImage.innerHTML = '';
  if (product.image) {
    const img = document.createElement('img');
    img.src = product.image;
    img.alt = product.title;
    img.addEventListener('error', () => { img.remove(); els.modalImage.appendChild(buildPlaceholder(product)); }, { once: true });
    els.modalImage.appendChild(img);
  } else {
    els.modalImage.appendChild(buildPlaceholder(product));
  }

  els.modalBadges.innerHTML = `
    <span class="badge">${product.category}</span>
    <span class="badge ${product.inStock ? 'stock' : 'out'}">${product.inStock ? 'In stock' : 'Out of stock'}</span>
  `;
  els.modalTitle.textContent = product.title;
  els.modalBrand.textContent = product.brand ? `by ${product.brand}` : '';
  els.modalRating.innerHTML = product.rating
    ? `★ ${product.rating.toFixed(1)} <span class="tMuted">· ${product.reviews.toLocaleString()} reviews</span>`
    : `<span class="tMuted">New · not yet rated</span>`;
  els.modalDescription.textContent = product.description;

  const released = formatDate(product.releasedAt);
  els.modalSpecs.innerHTML = [
    ['Price', money(product.price)],
    ['Category', product.category || '—'],
    ['Brand', product.brand || '—'],
    ['Availability', product.inStock ? 'In stock' : 'Out of stock'],
    ['Reviews', product.reviews ? product.reviews.toLocaleString() : 'None yet'],
    released ? ['Released', released] : null
  ].filter(Boolean).map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');

  els.modalTags.innerHTML = product.tags.length
    ? product.tags.map(tag => `<span>${titleCase(tag)}</span>`).join('')
    : '';
  els.modalPrice.textContent = money(product.price);

  els.modalOverlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  els.modalClose.focus();
}

function closeModal() {
  els.modalOverlay.classList.add('hidden');
  document.body.style.overflow = '';
}

els.results.addEventListener('click', event => {
  const card = event.target.closest('.card');
  if (card) openModal(card.dataset.id);
});
els.tableBody.addEventListener('click', event => {
  const row = event.target.closest('tr[data-id]');
  if (row) openModal(row.dataset.id);
});
els.modalClose.addEventListener('click', closeModal);
els.modalOverlay.addEventListener('click', event => { if (event.target === els.modalOverlay) closeModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !els.modalOverlay.classList.contains('hidden')) closeModal(); });

els.searchInput.addEventListener('input', event => { state.query = event.target.value; resetPaging(); render(); });
els.clearSearch.addEventListener('click', () => { state.query = ''; els.searchInput.value = ''; resetPaging(); render(); els.searchInput.focus(); });
els.categoryFilter.addEventListener('change', event => { state.category = event.target.value; resetPaging(); render(); });
els.stockFilter.addEventListener('change', event => { state.stock = event.target.value; resetPaging(); render(); });
els.sortSelect.addEventListener('change', event => { state.sort = event.target.value; render(); });
els.viewGridBtn.addEventListener('click', () => setView('grid'));
els.viewTableBtn.addEventListener('click', () => setView('table'));
els.loadMoreBtn.addEventListener('click', () => { state.gridLimit += GRID_PAGE_SIZE; render(); });
els.tableHead.querySelectorAll('.sortable').forEach(th => {
  th.addEventListener('click', () => {
    const asc = th.dataset.sortAsc;
    const desc = th.dataset.sortDesc;
    state.sort = state.sort === asc && asc !== desc ? desc : asc;
    if (els.sortSelect.querySelector(`option[value="${state.sort}"]`)) els.sortSelect.value = state.sort;
    render();
  });
});

loadProducts();