/* ======================================================
   THE ROYAL RESTAURANT – SMART QR MANAGEMENT SYSTEM
   JavaScript Application Logic
   Features: QR Ordering, Real-time Orders, Admin Dashboard,
             Analytics, UPI/Card/Cash Payments, Live Tracking
   ====================================================== */

/* ─────────── FIREBASE SIMULATION (localStorage-based) ─────────── */
const DB = {
  get: (key) => {
    try { return JSON.parse(localStorage.getItem('royal_' + key)) || null; }
    catch { return null; }
  },
  set: (key, val) => localStorage.setItem('royal_' + key, JSON.stringify(val)),
  push: (key, val) => {
    const arr = DB.get(key) || [];
    arr.push(val);
    DB.set(key, arr);
    return val;
  }
};

/* ─────────── MENU DATA ─────────── */
const DEFAULT_MENU = [
  { id:'m1', name:'Paneer Tikka',      price:249, category:'Starters',     desc:'Smoky marinated cottage cheese, mint chutney', emoji:'🧀', veg:true,  available:true },
  { id:'m2', name:'Seekh Kebab',       price:299, category:'Starters',     desc:'Spiced minced lamb on iron skewers',           emoji:'🍢', veg:false, available:true },
  { id:'m3', name:'Veg Spring Rolls',  price:179, category:'Starters',     desc:'Crispy rolls, tangy dip',                      emoji:'🌯', veg:true,  available:true },
  { id:'m4', name:'Royal Biryani',     price:349, category:'Main Course',  desc:'Fragrant basmati, saffron, dry fruits',        emoji:'🍛', veg:false, available:true },
  { id:'m5', name:'Paneer Butter Masala', price:299, category:'Main Course', desc:'Rich tomato-cream gravy',                   emoji:'🫕', veg:true,  available:true },
  { id:'m6', name:'Dal Makhani',       price:249, category:'Main Course',  desc:'Slow-cooked black lentils, cream',             emoji:'🫘', veg:true,  available:true },
  { id:'m7', name:'Chicken Tikka Masala', price:369, category:'Main Course', desc:'Chargrilled chicken, aromatic sauce',       emoji:'🍗', veg:false, available:true },
  { id:'m8', name:'Butter Naan',       price:49,  category:'Breads',       desc:'Leavened bread from tandoor',                  emoji:'🫓', veg:true,  available:true },
  { id:'m9', name:'Garlic Naan',       price:59,  category:'Breads',       desc:'Garlic butter, fresh coriander',               emoji:'🥙', veg:true,  available:true },
  { id:'m10',name:'Laccha Paratha',    price:55,  category:'Breads',       desc:'Flaky layered whole-wheat bread',              emoji:'🥞', veg:true,  available:true },
  { id:'m11',name:'Gulab Jamun',       price:129, category:'Desserts',     desc:'Soft dumplings in rose-saffron syrup',         emoji:'🟤', veg:true,  available:true },
  { id:'m12',name:'Kulfi',             price:149, category:'Desserts',     desc:'Pistachio-rose traditional ice cream',         emoji:'🍦', veg:true,  available:true },
  { id:'m13',name:'Royal Lassi',       price:99,  category:'Beverages',    desc:'Thick yogurt drink, cardamom & rose',          emoji:'🥛', veg:true,  available:true },
  { id:'m14',name:'Masala Chai',       price:49,  category:'Beverages',    desc:'Spiced tea, fresh ginger',                     emoji:'🍵', veg:true,  available:true },
  { id:'m15',name:'Mango Shake',       price:129, category:'Beverages',    desc:'Alphonso mango, cold milk, saffron',           emoji:'🥭', veg:true,  available:true },
  { id:'m16',name:"Chef's Tasting Platter", price:699, category:'Specials', desc:'Selection of 10 chef\'s best creations',     emoji:'👨‍🍳', veg:false, available:true },
  { id:'m17',name:'Royal Thali',       price:499, category:'Specials',     desc:'Complete meal with 12 dishes',                 emoji:'🍱', veg:true,  available:true },
];

const TABLES = 12;
const STAGES = ['placed','confirmed','preparing','ready','served'];

/* ─────────── STATE ─────────── */
let currentTable = null;
let cart = [];
let menuItems = [];
let allOrders = [];
let adminMenuFilter = 'All';
let currentOrderId = null;

/* ─────────── INIT ─────────── */
window.onload = () => {
  // Load or seed menu
  menuItems = DB.get('menu') || DEFAULT_MENU;
  if (!DB.get('menu')) DB.set('menu', menuItems);
  allOrders = DB.get('orders') || [];

  // Seed some demo orders for admin preview
  if (!DB.get('demo_seeded')) {
    seedDemoOrders();
    DB.set('demo_seeded', true);
    allOrders = DB.get('orders') || [];
  }

  buildTableGrid();
};

/* ─────────── TABLE GRID ─────────── */
function buildTableGrid() {
  const grid = document.getElementById('table-grid');
  grid.innerHTML = '';
  for (let i = 1; i <= TABLES; i++) {
    const occupied = allOrders.some(o => o.table === i && !['served'].includes(o.status));
    const btn = document.createElement('button');
    btn.className = 'table-btn ' + (occupied ? 'occupied' : 'available');
    btn.innerHTML = `<span>🪑</span>T${i}`;
    btn.onclick = () => occupied ? showToast('Table ' + i + ' is occupied') : selectTable(i);
    grid.appendChild(btn);
  }
}

function enterAsGuest() {
  document.getElementById('table-select-wrap').style.display = 'block';
  buildTableGrid();
}

function selectTable(n) {
  currentTable = n;
  cart = [];
  document.getElementById('splash-screen').style.display = 'none';
  document.getElementById('customer-view').style.display = 'block';
  document.getElementById('customer-table-label').textContent = 'Table ' + n;
  renderMenu();
  updateCartUI();
}

/* ─────────── MENU RENDER ─────────── */
const CATEGORIES = ['All', 'Starters', 'Main Course', 'Breads', 'Desserts', 'Beverages', 'Specials'];
let activeCategory = 'All';

function renderMenu() {
  // Categories
  const catBar = document.getElementById('menu-categories');
  catBar.innerHTML = CATEGORIES.map(c => `
    <button class="cat-pill ${c === activeCategory ? 'active' : ''}" onclick="filterMenu('${c}')">${c}</button>
  `).join('');

  // Items
  const grid = document.getElementById('menu-grid');
  const items = menuItems.filter(i => i.available && (activeCategory === 'All' || i.category === activeCategory));
  grid.innerHTML = items.map(item => {
    const inCart = cart.find(c => c.id === item.id);
    return `
      <div class="menu-card" id="card-${item.id}">
        <div class="menu-card-img">
          <span style="font-size:72px">${item.emoji}</span>
          <div class="veg-dot ${item.veg ? 'veg' : 'nonveg'}"></div>
        </div>
        <div class="menu-card-body">
          <div class="menu-card-name">${item.name}</div>
          <div class="menu-card-desc">${item.desc}</div>
          <div class="menu-card-footer">
            <div class="menu-price">₹${item.price}<span>/serving</span></div>
            ${inCart
              ? `<div class="qty-control">
                   <button class="qty-minus" onclick="changeQty('${item.id}',-1)">−</button>
                   <span class="qty-num">${inCart.qty}</span>
                   <button class="qty-plus" onclick="changeQty('${item.id}',1)">+</button>
                 </div>`
              : `<button class="add-btn" onclick="addToCart('${item.id}')">+</button>`
            }
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function filterMenu(cat) {
  activeCategory = cat;
  renderMenu();
}

/* ─────────── CART ─────────── */
function addToCart(id) {
  const item = menuItems.find(m => m.id === id);
  cart.push({ id, name: item.name, price: item.price, emoji: item.emoji, qty: 1 });
  updateCartUI();
  renderMenu();
  showToast(`${item.emoji} ${item.name} added`);
}

function changeQty(id, delta) {
  const idx = cart.findIndex(c => c.id === id);
  if (idx < 0) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  updateCartUI();
  renderMenu();
}

function updateCartUI() {
  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const gst = Math.round(total * 0.05);
  const grand = total + gst;

  document.getElementById('cart-count').textContent = cart.reduce((s, c) => s + c.qty, 0);
  document.getElementById('cart-subtotal').textContent = '₹' + total;
  document.getElementById('cart-gst').textContent = '₹' + gst;
  document.getElementById('cart-grand').textContent = '₹' + grand;

  // Cart items
  const cartEl = document.getElementById('cart-items');
  if (cart.length === 0) {
    cartEl.innerHTML = '<p class="muted" style="text-align:center;padding:24px">Your cart is empty</p>';
    return;
  }
  cartEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      <span class="cart-item-emoji">${item.emoji}</span>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">₹${item.price} each</div>
      </div>
      <div class="cart-item-qty">
        <button class="qty-minus" onclick="changeQty('${item.id}',-1)" style="width:26px;height:26px;font-size:14px">−</button>
        <span>${item.qty}</span>
        <button class="qty-plus" onclick="changeQty('${item.id}',1)" style="width:26px;height:26px;font-size:14px">+</button>
      </div>
      <div class="cart-item-total">₹${item.price * item.qty}</div>
    </div>
  `).join('');
}

function toggleCart() {
  const drawer = document.getElementById('cart-drawer');
  const overlay = document.getElementById('cart-overlay');
  drawer.classList.toggle('open');
  overlay.classList.toggle('open');
}

/* ─────────── CHECKOUT ─────────── */
function proceedToCheckout() {
  if (cart.length === 0) { showToast('Add items to cart first!'); return; }
  toggleCart();
  renderCheckout();
  document.getElementById('customer-view').style.display = 'none';
  document.getElementById('checkout-view').style.display = 'block';
}

function renderCheckout() {
  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const gst = Math.round(total * 0.05);
  const grand = total + gst;
  document.getElementById('co-sub').textContent = '₹' + total;
  document.getElementById('co-gst').textContent = '₹' + gst;
  document.getElementById('co-grand').textContent = '₹' + grand;

  document.getElementById('checkout-items').innerHTML = cart.map(item => `
    <div class="checkout-item">
      <div class="checkout-item-left">
        <span>${item.emoji}</span>
        <span>${item.name} × ${item.qty}</span>
      </div>
      <span>₹${item.price * item.qty}</span>
    </div>
  `).join('');

  generateUpiQR(grand);
}

function showCustomerView() {
  document.getElementById('checkout-view').style.display = 'none';
  document.getElementById('customer-view').style.display = 'block';
}

// Payment method switching
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.pay-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.pay-option').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      const method = opt.dataset.method;
      document.getElementById('upi-panel').style.display = method === 'upi' ? 'block' : 'none';
      document.getElementById('card-panel').style.display = method === 'card' ? 'block' : 'none';
      document.getElementById('cash-panel').style.display = method === 'cash' ? 'block' : 'none';
    });
  });
});

/* ─────────── QR CODE GENERATOR (pure canvas) ─────────── */
function generateUpiQR(amount) {
  const canvas = document.getElementById('upi-qr-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 140;
  canvas.width = size; canvas.height = size;

  // Draw a decorative QR-like pattern
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);

  const modules = 21;
  const mSize = Math.floor(size / modules);

  // Seeded pseudo-random from amount
  let seed = amount * 31 + 1337;
  const rand = () => { seed = (seed * 1664525 + 1013904223) & 0xFFFFFF; return seed / 0xFFFFFF; };

  ctx.fillStyle = '#1A1208';
  // Generate pattern
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // Finder patterns (corners)
      if ((r < 7 && c < 7) || (r < 7 && c >= modules-7) || (r >= modules-7 && c < 7)) {
        const inFinder = (r < 7 && c < 7) || (r < 7 && c >= modules-7) || (r >= modules-7 && c < 7);
        if (inFinder) {
          // Outer border
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6 ||
                           r === modules-7 || r === modules-1 || c === modules-7 ||
                           (r < 7 && c >= modules-7 && (r===0||r===6||c===modules-7||c===modules-1));
          ctx.fillStyle = '#1A1208';
          ctx.fillRect(c * mSize + 1, r * mSize + 1, mSize - 1, mSize - 1);
          // Inner clear
          if (!onBorder) {
            const isCenter = (r >= 2 && r <= 4 && c >= 2 && c <= 4) ||
                             (r >= 2 && r <= 4 && c >= modules-5 && c <= modules-3) ||
                             (r >= modules-5 && r <= modules-3 && c >= 2 && c <= 4);
            if (!isCenter) {
              ctx.fillStyle = '#fff';
              ctx.fillRect(c * mSize + 2, r * mSize + 2, mSize - 2, mSize - 2);
            }
          }
          ctx.fillStyle = '#1A1208';
          continue;
        }
      }
      if (rand() > 0.5) {
        ctx.fillStyle = '#1A1208';
        ctx.fillRect(c * mSize + 1, r * mSize + 1, mSize - 1, mSize - 1);
      }
    }
  }
  // Gold accent border
  ctx.strokeStyle = '#C9A84C';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
}

function formatCard(input) {
  let v = input.value.replace(/\D/g, '').substring(0, 16);
  input.value = v.replace(/(.{4})/g, '$1 ').trim();
}

/* ─────────── PLACE ORDER ─────────── */
function placeOrderWithPayment(method) {
  // Validate card
  if (method === 'card') {
    const num = document.getElementById('card-number').value.replace(/\s/g, '');
    const exp = document.getElementById('card-expiry').value;
    const cvv = document.getElementById('card-cvv').value;
    const name = document.getElementById('card-name').value;
    if (num.length < 16 || exp.length < 4 || cvv.length < 3 || !name) {
      showToast('Please fill all card details'); return;
    }
  }

  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const gst = Math.round(total * 0.05);
  const grand = total + gst;
  const notes = document.getElementById('special-notes')?.value || '';

  const orderId = 'RR' + Date.now().toString().slice(-6);
  const order = {
    id: orderId,
    table: currentTable,
    items: [...cart],
    subtotal: total,
    gst,
    total: grand,
    payment: method,
    notes,
    status: 'placed',
    timestamp: new Date().toISOString(),
    statusHistory: [{ status: 'placed', time: new Date().toISOString() }]
  };

  // Save order
  const orders = DB.get('orders') || [];
  orders.unshift(order);
  DB.set('orders', orders);
  allOrders = orders;
  currentOrderId = orderId;

  // Simulate Razorpay for card payments
  if (method === 'card') {
    simulateRazorpay(order);
  } else {
    showConfirmation(order);
  }
}

function simulateRazorpay(order) {
  showToast('🔒 Processing payment via Razorpay…');
  setTimeout(() => {
    showToast('✅ Payment successful!');
    showConfirmation(order);
  }, 2000);
}

function showConfirmation(order) {
  document.getElementById('checkout-view').style.display = 'none';
  document.getElementById('confirmation-view').style.display = 'flex';
  document.getElementById('confirm-order-id').textContent = order.id;
  document.getElementById('confirm-table').textContent = 'Table ' + order.table;
  document.getElementById('confirm-payment').textContent = order.payment.toUpperCase();
  document.getElementById('confirm-amount').textContent = '₹' + order.total;
  cart = [];
  updateCartUI();
  startOrderSimulation(order.id);
}

function startOrderSimulation(orderId) {
  // Auto-progress order stages (for demo)
  const stages = ['confirmed','preparing','ready'];
  const delays = [8000, 20000, 40000];
  stages.forEach((stage, i) => {
    setTimeout(() => {
      updateOrderStatus(orderId, stage);
      highlightStage(stage);
    }, delays[i]);
  });
}

function highlightStage(stage) {
  const stageEls = document.querySelectorAll('#confirmation-view .stage');
  stageEls.forEach(el => {
    const s = el.dataset.stage;
    if (s === stage) el.classList.add('active');
    if (STAGES.indexOf(s) < STAGES.indexOf(stage)) {
      el.classList.remove('active');
      el.classList.add('done');
    }
  });
}

function updateOrderStatus(orderId, status) {
  const orders = DB.get('orders') || [];
  const idx = orders.findIndex(o => o.id === orderId);
  if (idx >= 0) {
    orders[idx].status = status;
    orders[idx].statusHistory = orders[idx].statusHistory || [];
    orders[idx].statusHistory.push({ status, time: new Date().toISOString() });
    DB.set('orders', orders);
    allOrders = orders;
  }
}

function backToMenu() {
  document.getElementById('confirmation-view').style.display = 'none';
  document.getElementById('customer-view').style.display = 'block';
  renderMenu();
}

/* ─────────── TRACKING ─────────── */
function showTracking() {
  document.getElementById('tracking-overlay').style.display = 'flex';
  renderTracking();
}
function closeTracking() {
  document.getElementById('tracking-overlay').style.display = 'none';
}
function renderTracking() {
  const orders = (DB.get('orders') || []).filter(o => o.table === currentTable);
  const box = document.getElementById('tracking-content');
  if (!orders.length) {
    box.innerHTML = '<p class="muted" style="text-align:center;padding:24px">No orders for this table yet.</p>';
    return;
  }
  box.innerHTML = orders.slice(0, 5).map(o => `
    <div class="tracking-item">
      <div style="font-size:28px">🍽️</div>
      <div class="tracking-info">
        <h4>Order ${o.id} – ₹${o.total}</h4>
        <p>${o.items.map(i => i.name).join(', ')}</p>
        <div class="tracking-stages">
          ${STAGES.map(s => `<span class="t-stage ${
            s === o.status ? 'active' : STAGES.indexOf(s) < STAGES.indexOf(o.status) ? 'done' : ''
          }">${s}</span>`).join('')}
        </div>
      </div>
    </div>
  `).join('');
}

/* ─────────── ADMIN LOGIN ─────────── */
function showAdminLogin() {
  document.getElementById('splash-screen').style.display = 'none';
  document.getElementById('admin-login').style.display = 'flex';
}

function adminLogin() {
  const user = document.getElementById('admin-user').value;
  const pass = document.getElementById('admin-pass').value;
  if (user === 'admin' && pass === 'royal123') {
    document.getElementById('admin-login').style.display = 'none';
    document.getElementById('admin-dashboard').style.display = 'flex';
    allOrders = DB.get('orders') || [];
    refreshAdminDashboard();
    startAdminAutoRefresh();
  } else {
    document.getElementById('login-error').style.display = 'block';
    setTimeout(() => document.getElementById('login-error').style.display = 'none', 3000);
  }
}

function adminLogout() {
  document.getElementById('admin-dashboard').style.display = 'none';
  document.getElementById('splash-screen').style.display = 'flex';
  buildTableGrid();
}

function backToSplash() {
  document.getElementById('admin-login').style.display = 'none';
  document.getElementById('splash-screen').style.display = 'flex';
}

/* ─────────── ADMIN DASHBOARD ─────────── */
let adminRefreshInterval;

function startAdminAutoRefresh() {
  clearInterval(adminRefreshInterval);
  adminRefreshInterval = setInterval(() => {
    allOrders = DB.get('orders') || [];
    refreshAdminDashboard();
  }, 5000);
}

function switchTab(tab) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  const navItems = document.querySelectorAll('.nav-item');
  const tabMap = { dashboard: 0, orders: 1, menu: 2, tables: 3, analytics: 4 };
  navItems[tabMap[tab]]?.classList.add('active');

  allOrders = DB.get('orders') || [];
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'orders') renderLiveOrders();
  if (tab === 'menu') renderAdminMenu();
  if (tab === 'tables') renderTables();
  if (tab === 'analytics') renderAnalytics();
}

function refreshAdminDashboard() {
  const activeTab = document.querySelector('.tab-content.active')?.id?.replace('tab-', '');
  if (activeTab === 'dashboard') renderDashboard();
  if (activeTab === 'orders') renderLiveOrders();
  if (activeTab === 'tables') renderTables();
  if (activeTab === 'analytics') renderAnalytics();
}

function renderDashboard() {
  const orders = allOrders;
  const today = new Date().toDateString();
  const todayOrders = orders.filter(o => new Date(o.timestamp).toDateString() === today);
  const revenue = todayOrders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const pending = orders.filter(o => o.status === 'placed').length;
  const preparing = orders.filter(o => o.status === 'preparing').length;

  document.getElementById('stat-total-orders').textContent = orders.length;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-preparing').textContent = preparing;
  document.getElementById('stat-revenue').textContent = '₹' + revenue.toLocaleString('en-IN');

  // Recent orders
  const recentEl = document.getElementById('recent-order-list');
  recentEl.innerHTML = orders.slice(0, 6).map(o => buildOrderCard(o, true)).join('');
}

function buildOrderCard(o, mini = false) {
  const statusClass = 'status-' + o.status;
  const elapsed = timeSince(o.timestamp);
  const nextStage = STAGES[STAGES.indexOf(o.status) + 1];
  return `
    <div class="order-card ${o.status}" id="ocard-${o.id}">
      <div class="order-table-badge">🪑<br>T${o.table}</div>
      <div class="order-meta">
        <span class="order-id">#${o.id}</span>
        <span class="order-items">${o.items.slice(0,2).map(i => i.name).join(', ')}${o.items.length > 2 ? ` +${o.items.length-2} more` : ''}</span>
        <span class="order-time">${elapsed} · ${o.payment.toUpperCase()}</span>
      </div>
      <div class="order-actions">
        <span class="order-amount">₹${o.total}</span>
        <span class="order-status ${statusClass}">${o.status}</span>
        ${!mini ? `<div class="order-actions-btns">
          ${nextStage ? `<button class="action-btn primary" onclick="adminUpdateStatus('${o.id}','${nextStage}')">→ ${nextStage}</button>` : ''}
          <button class="action-btn secondary" onclick="viewOrderDetail('${o.id}')">View</button>
          ${o.status !== 'served' ? `<button class="action-btn danger" onclick="adminCancelOrder('${o.id}')">Cancel</button>` : ''}
        </div>` : `<div class="order-actions-btns">
          <button class="action-btn secondary" onclick="viewOrderDetail('${o.id}')">View</button>
        </div>`}
      </div>
    </div>
  `;
}

function renderLiveOrders() {
  const filter = document.getElementById('order-filter')?.value || 'all';
  const filtered = filter === 'all' ? allOrders : allOrders.filter(o => o.status === filter);
  const el = document.getElementById('live-orders-list');
  el.innerHTML = filtered.length
    ? filtered.map(o => buildOrderCard(o)).join('')
    : '<p class="muted" style="padding:24px">No orders found.</p>';
}

function filterOrders() { renderLiveOrders(); }

function adminUpdateStatus(orderId, newStatus) {
  updateOrderStatus(orderId, newStatus);
  allOrders = DB.get('orders') || [];
  renderLiveOrders();
  renderDashboard();
  showToast('Order updated → ' + newStatus);
}

function adminCancelOrder(orderId) {
  updateOrderStatus(orderId, 'cancelled');
  allOrders = DB.get('orders') || [];
  renderLiveOrders();
  renderDashboard();
  showToast('Order cancelled');
}

function viewOrderDetail(orderId) {
  const o = allOrders.find(x => x.id === orderId);
  if (!o) return;
  const el = document.getElementById('order-detail-content');
  el.innerHTML = `
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
      <div><strong>Order ID:</strong> #${o.id}</div>
      <div><strong>Table:</strong> ${o.table}</div>
      <div><strong>Time:</strong> ${new Date(o.timestamp).toLocaleTimeString()}</div>
      <div><strong>Payment:</strong> ${o.payment.toUpperCase()}</div>
      <div><strong>Status:</strong> <span class="order-status status-${o.status}">${o.status}</span></div>
    </div>
    <div style="margin-bottom:16px">
      <strong>Items Ordered:</strong>
      ${o.items.map(i => `
        <div class="checkout-item">
          <div class="checkout-item-left"><span>${i.emoji}</span><span>${i.name} × ${i.qty}</span></div>
          <span>₹${i.price * i.qty}</span>
        </div>
      `).join('')}
    </div>
    <div class="summary-row"><span>Subtotal</span><span>₹${o.subtotal}</span></div>
    <div class="summary-row"><span>GST (5%)</span><span>₹${o.gst}</span></div>
    <div class="summary-row grand"><span>Grand Total</span><span>₹${o.total}</span></div>
    ${o.notes ? `<p style="margin-top:12px;font-size:13px;color:var(--text-muted)">📝 ${o.notes}</p>` : ''}
    <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">
      ${STAGES.filter(s => s !== o.status && STAGES.indexOf(s) > STAGES.indexOf(o.status))
        .slice(0,2).map(s => `<button class="action-btn primary" onclick="adminUpdateStatus('${o.id}','${s}');closeOrderDetail()">→ Mark as ${s}</button>`).join('')}
    </div>
  `;
  document.getElementById('order-detail-modal').style.display = 'flex';
}

function closeOrderDetail() {
  document.getElementById('order-detail-modal').style.display = 'none';
}

/* ─────────── ADMIN MENU MANAGER ─────────── */
function renderAdminMenu() {
  menuItems = DB.get('menu') || DEFAULT_MENU;
  const categories = ['All', ...new Set(menuItems.map(i => i.category))];

  // Category filter
  const catsEl = document.getElementById('menu-cats-admin');
  catsEl.innerHTML = categories.map(c => `
    <button class="cat-pill ${c === adminMenuFilter ? 'active' : ''}"
      onclick="setAdminCat('${c}')">${c}</button>
  `).join('');

  // Items
  const filtered = adminMenuFilter === 'All' ? menuItems : menuItems.filter(i => i.category === adminMenuFilter);
  document.getElementById('admin-menu-grid').innerHTML = filtered.map(item => `
    <div class="admin-menu-card ${item.available ? '' : 'unavailable'}">
      <div class="admin-item-emoji">${item.emoji}</div>
      <div class="admin-item-info">
        <div class="admin-item-name">${item.name}</div>
        <div class="admin-item-cat">${item.category} · ${item.veg ? '🟢 Veg' : '🔴 Non-Veg'}</div>
        <div class="admin-item-price">₹${item.price}</div>
      </div>
      <div class="admin-item-actions">
        <button class="icon-btn edit" onclick="editItem('${item.id}')">✏️</button>
        <button class="icon-btn del" onclick="deleteItem('${item.id}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

function setAdminCat(cat) {
  adminMenuFilter = cat;
  renderAdminMenu();
}

function openAddItem() {
  document.getElementById('item-modal-title').textContent = 'Add Menu Item';
  document.getElementById('edit-item-id').value = '';
  ['item-name','item-price','item-desc','item-emoji'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('item-category').value = 'Starters';
  document.getElementById('item-veg').checked = true;
  document.getElementById('item-available').checked = true;
  document.getElementById('add-item-modal').style.display = 'flex';
}

function editItem(id) {
  const item = menuItems.find(m => m.id === id);
  if (!item) return;
  document.getElementById('item-modal-title').textContent = 'Edit Menu Item';
  document.getElementById('edit-item-id').value = id;
  document.getElementById('item-name').value = item.name;
  document.getElementById('item-price').value = item.price;
  document.getElementById('item-desc').value = item.desc;
  document.getElementById('item-emoji').value = item.emoji;
  document.getElementById('item-category').value = item.category;
  document.getElementById('item-veg').checked = item.veg;
  document.getElementById('item-available').checked = item.available;
  document.getElementById('add-item-modal').style.display = 'flex';
}

function saveMenuItem() {
  const id = document.getElementById('edit-item-id').value;
  const newItem = {
    id: id || 'custom_' + Date.now(),
    name: document.getElementById('item-name').value,
    price: parseInt(document.getElementById('item-price').value),
    desc: document.getElementById('item-desc').value,
    emoji: document.getElementById('item-emoji').value || '🍽️',
    category: document.getElementById('item-category').value,
    veg: document.getElementById('item-veg').checked,
    available: document.getElementById('item-available').checked,
  };
  if (!newItem.name || !newItem.price) { showToast('Name and price required'); return; }
  if (id) {
    const idx = menuItems.findIndex(m => m.id === id);
    if (idx >= 0) menuItems[idx] = newItem;
  } else {
    menuItems.push(newItem);
  }
  DB.set('menu', menuItems);
  closeAddItem();
  renderAdminMenu();
  showToast(id ? 'Item updated ✅' : 'Item added ✅');
}

function deleteItem(id) {
  if (!confirm('Delete this menu item?')) return;
  menuItems = menuItems.filter(m => m.id !== id);
  DB.set('menu', menuItems);
  renderAdminMenu();
  showToast('Item deleted');
}

function closeAddItem() {
  document.getElementById('add-item-modal').style.display = 'none';
}

/* ─────────── ADMIN TABLES ─────────── */
function renderTables() {
  const el = document.getElementById('tables-overview');
  el.innerHTML = '';
  for (let i = 1; i <= TABLES; i++) {
    const tableOrders = allOrders.filter(o => o.table === i && o.status !== 'served');
    const occupied = tableOrders.length > 0;
    const card = document.createElement('div');
    card.className = 'table-card ' + (occupied ? 'occupied' : 'available');
    card.innerHTML = `
      <div class="table-icon">🪑</div>
      <h4>Table ${i}</h4>
      <span class="table-status ${occupied ? 'occ' : 'avail'}">${occupied ? 'Occupied' : 'Available'}</span>
      <p class="table-orders">${occupied ? tableOrders.length + ' active order(s)' : 'No active orders'}</p>
      ${occupied ? `<button class="action-btn secondary" style="margin-top:8px;font-size:11px" onclick="filterByTable(${i})">View Orders</button>` : ''}
    `;
    el.appendChild(card);
  }
}

function filterByTable(tableNum) {
  switchTab('orders');
  setTimeout(() => {
    const orderCards = document.querySelectorAll('.order-card');
    orderCards.forEach(c => {
      c.style.display = c.id.includes(allOrders.find(o => o.table === tableNum)?.id) ? 'grid' : 'none';
    });
  }, 100);
}

/* ─────────── ANALYTICS ─────────── */
function renderAnalytics() {
  const orders = allOrders;

  // Revenue by payment method
  const methods = { upi: 0, card: 0, cash: 0 };
  orders.filter(o => o.status !== 'cancelled').forEach(o => { methods[o.payment] = (methods[o.payment] || 0) + o.total; });
  const maxMethod = Math.max(...Object.values(methods)) || 1;
  document.getElementById('revenue-chart').innerHTML = Object.entries(methods).map(([k, v]) => `
    <div class="bar-row">
      <span class="bar-label">${k === 'upi' ? '📱 UPI' : k === 'card' ? '💳 Card' : '💵 Cash'}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(v/maxMethod)*100}%"></div></div>
      <span class="bar-value">₹${v.toLocaleString('en-IN')}</span>
    </div>
  `).join('');

  // Top selling items
  const itemCounts = {};
  orders.forEach(o => o.items.forEach(i => {
    itemCounts[i.name] = (itemCounts[i.name] || 0) + i.qty;
  }));
  const sorted = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxCount = sorted[0]?.[1] || 1;
  document.getElementById('top-items-chart').innerHTML = sorted.map(([name, count]) => `
    <div class="bar-row">
      <span class="bar-label" style="font-size:12px">${name.slice(0,15)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(count/maxCount)*100}%;background:linear-gradient(90deg,#7C3AED,#a855f7)"></div></div>
      <span class="bar-value">${count} sold</span>
    </div>
  `).join('') || '<p class="muted">No data yet</p>';

  // Orders timeline (hourly buckets for today)
  const today = new Date().toDateString();
  const hourly = {};
  for (let h = 10; h <= 22; h++) hourly[h] = 0;
  orders.filter(o => new Date(o.timestamp).toDateString() === today).forEach(o => {
    const h = new Date(o.timestamp).getHours();
    if (h >= 10 && h <= 22) hourly[h]++;
  });
  const maxH = Math.max(...Object.values(hourly)) || 1;
  document.getElementById('orders-timeline').innerHTML = Object.entries(hourly).map(([h, c]) => `
    <div class="t-bar-wrap">
      <div class="t-bar" style="height:${Math.max(4,(c/maxH)*100)}px" title="${c} orders"></div>
      <span class="t-label">${h}:00</span>
    </div>
  `).join('');
}

/* ─────────── DEMO SEED DATA ─────────── */
function seedDemoOrders() {
  const sampleOrders = [
    { table:3, items:[{id:'m4',name:'Royal Biryani',price:349,emoji:'🍛',qty:2},{id:'m8',name:'Butter Naan',price:49,emoji:'🫓',qty:4}], payment:'upi', status:'preparing' },
    { table:7, items:[{id:'m5',name:'Paneer Butter Masala',price:299,emoji:'🫕',qty:1},{id:'m9',name:'Garlic Naan',price:59,emoji:'🥙',qty:2}], payment:'card', status:'ready' },
    { table:1, items:[{id:'m16',name:"Chef's Tasting Platter",price:699,emoji:'👨‍🍳',qty:1}], payment:'cash', status:'placed' },
    { table:5, items:[{id:'m1',name:'Paneer Tikka',price:249,emoji:'🧀',qty:2},{id:'m13',name:'Royal Lassi',price:99,emoji:'🥛',qty:2}], payment:'upi', status:'served' },
    { table:9, items:[{id:'m7',name:'Chicken Tikka Masala',price:369,emoji:'🍗',qty:1},{id:'m11',name:'Gulab Jamun',price:129,emoji:'🟤',qty:2}], payment:'card', status:'confirmed' },
  ];

  const now = Date.now();
  const orders = sampleOrders.map((o, i) => {
    const subtotal = o.items.reduce((s, item) => s + item.price * item.qty, 0);
    const gst = Math.round(subtotal * 0.05);
    return {
      id: 'RR' + (100 + i),
      table: o.table,
      items: o.items,
      subtotal,
      gst,
      total: subtotal + gst,
      payment: o.payment,
      notes: '',
      status: o.status,
      timestamp: new Date(now - (i * 15 * 60000)).toISOString(),
      statusHistory: [{ status: 'placed', time: new Date(now - (i * 15 * 60000)).toISOString() }]
    };
  });
  DB.set('orders', orders);
}

/* ─────────── UTILITIES ─────────── */
function timeSince(ts) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + 'm ago';
  return Math.floor(mins/60) + 'h ago';
}

let toastTimer;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

// Initial dashboard render when tab switches
document.addEventListener('DOMContentLoaded', () => {
  // No-op, tabs render on switch
});
