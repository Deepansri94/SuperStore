// ── JSON Storage (localStorage) ──────────────────────────────────
// All data is stored as a single JSON object in localStorage under 'sm_db'.
// Export the JSON anytime from the Setup page.

let db = {
  products: [],
  bills: [],
  billCounter: 1,
  shop: null,
  expenses: [],
  googleSheet: { enabled: false, webAppUrl: '', secret: '' }
};
let googleSheetSyncTimer = null;

function persistDB() {
  localStorage.setItem('sm_db', JSON.stringify(db));
  showSaveIndicator();
  queueGoogleSheetSync();
}

function queueGoogleSheetSync() {
  clearTimeout(googleSheetSyncTimer);
  if (!googleSheet.enabled || !googleSheet.webAppUrl || !googleSheet.secret) return;
  const status = document.getElementById('googleSheetStatus');
  if (status) status.textContent = 'Sync pending...';
  googleSheetSyncTimer = setTimeout(syncGoogleSheetData, 800);
}

function syncGoogleSheetNow() {
  if (!googleSheet.webAppUrl || !googleSheet.secret) {
    showToast('Save the Google Apps Script URL and shared secret using Save Settings first!', 'error');
    return;
  }
  syncGoogleSheetData();
}

async function syncGoogleSheetData() {
  const status = document.getElementById('googleSheetStatus');
  if (!googleSheet.webAppUrl || !googleSheet.secret) {
    if (status) status.textContent = 'Not configured';
    return;
  }
  if (status) status.textContent = 'Syncing...';
  try {
    await fetch(googleSheet.webAppUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveData',
        secret: googleSheet.secret,
        data: db,
        sentAt: new Date().toISOString()
      })
    });
    if (status) status.textContent = 'Sync request sent';
    showToast('Google Sheet sync request sent!');
  } catch (error) {
    if (status) status.textContent = 'Sync failed';
    showToast('Google Sheet sync failed: ' + error.message, 'error');
  }
}

function showSaveIndicator() {
  const el = document.getElementById('saveIndicator');
  if (!el) return;
  el.style.opacity = '1';
  setTimeout(() => el.style.opacity = '0', 1500);
}

// ── State ─────────────────────────────────────────────────────────
let products = [];
let bills    = [];
let cart     = [];
let billCounter = 1;
let shop = null;
let expenses = [];
let customers = [];
let googleSheet = { enabled: false, webAppUrl: '', secret: '' };
let paginationState = {
  customers: { page: 1, size: 10 },
  products: { page: 1, size: 10 },
  history: { page: 1, size: 10 },
  expenses: { page: 1, size: 10 }
};

function syncFromDB() {
  products    = db.products;
  bills       = db.bills;
  billCounter = db.billCounter;
  shop        = db.shop;
  expenses    = db.expenses || [];
  customers   = db.customers || [];
  googleSheet = db.googleSheet || { enabled: false, webAppUrl: '', secret: '' };
}

function syncToDB() {
  db.products    = products;
  db.bills       = bills;
  db.billCounter = billCounter;
  db.shop        = shop;
  db.expenses    = expenses;
  db.customers   = customers;
  db.googleSheet = googleSheet;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function isValidPhoneNumber(phone) {
  return /^\d{10}$/.test(String(phone || '').replace(/\D/g, ''));
}

function findRegisteredCustomerByPhone(phone) {
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) return null;
  return customers.find(customer =>
    customer.registered === true &&
    normalizePhone(customer.phone) === normalizedPhone
  ) || null;
}

function renderPagination(containerId, pageState, itemCount, renderFunction) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const pageCount = Math.max(1, Math.ceil(itemCount / pageState.size));
  pageState.page = Math.min(pageState.page, pageCount);
  container.innerHTML = `
    <span>Page ${pageState.page} of ${pageCount}</span>
    <button class="btn-secondary" onclick="changePage('${containerId}', -1)" ${pageState.page <= 1 ? 'disabled' : ''}>Previous</button>
    <button class="btn-secondary" onclick="changePage('${containerId}', 1)" ${pageState.page >= pageCount ? 'disabled' : ''}>Next</button>
  `;
  container.dataset.renderFunction = renderFunction.name;
}

function changePage(containerId, delta) {
  const stateName = containerId.replace('Pagination', '');
  const pageState = paginationState[stateName];
  if (!pageState) return;
  pageState.page += delta;
  if (stateName === 'customers') renderCustomersTable();
  if (stateName === 'products') renderProductsTable();
  if (stateName === 'history') renderHistory();
  if (stateName === 'expenses') renderExpenseLog(expenses);
}

function renderCustomersTable() {
  const registeredCustomers = customers.filter(customer => customer.registered === true);
  const pageState = paginationState.customers;
  pageState.page = Math.min(
    pageState.page,
    Math.max(1, Math.ceil(registeredCustomers.length / pageState.size))
  );
  const start = (pageState.page - 1) * pageState.size;
  const pageCustomers = registeredCustomers.slice(start, start + pageState.size);
  document.getElementById('customersTableBody').innerHTML = pageCustomers.length
    ? pageCustomers.map(customer => `
      <tr>
        <td>${escHtml(customer.name)}</td>
        <td>${escHtml(customer.phone)}</td>
        <td>${customer.rewardPoints || 0}</td>
        <td>${customer.billCount || 0}</td>
        <td>₹${(customer.totalSpend || 0).toFixed(2)}</td>
        <td>
          <button class="edit-btn" onclick="openCustomerModal('${escHtml(customer.id)}')">Edit</button>
          <button class="del-btn" onclick="deleteCustomer('${escHtml(customer.id)}')">Delete</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="6" style="text-align:center;padding:20px;color:#aaa">No registered customers</td></tr>';
  renderPagination('customersPagination', pageState, registeredCustomers.length, renderCustomersTable);
}

function openCustomerModal(id, phone) {
  document.getElementById('customerModalTitle').textContent =
    id ? 'Edit Customer' : 'Register Customer';
  document.getElementById('editCustomerId').value = id || '';
  const customer = id ? customers.find(item => item.id === id) : null;
  document.getElementById('cName').value = customer ? customer.name : '';
  document.getElementById('cPhone').value = customer ? customer.phone : (phone || '');
  document.getElementById('customerModal').style.display = 'flex';
}

function saveCustomer() {
  const name = document.getElementById('cName').value.trim();
  const phone = document.getElementById('cPhone').value.trim();
  const normalizedPhone = normalizePhone(phone);
  if (!name || !isValidPhoneNumber(phone)) {
    showToast('Customer name and a valid 10-digit phone number are required!', 'error');
    return;
  }

  const id = document.getElementById('editCustomerId').value;
  const duplicate = customers.find(customer =>
    customer.id !== id &&
    customer.registered === true &&
    normalizePhone(customer.phone) === normalizedPhone
  );
  if (duplicate) {
    showToast('This phone number is already registered!', 'error');
    return;
  }

  const existing = id
    ? customers.find(customer => customer.id === id)
    : customers.find(customer => normalizePhone(customer.phone) === normalizedPhone);
  if (existing) {
    existing.name = name;
    existing.phone = phone;
    existing.key = normalizedPhone;
    existing.registered = true;
  } else {
    customers.push({
      id: 'CUST-' + normalizedPhone.slice(-10),
      key: normalizedPhone,
      name,
      phone,
      billCount: 0,
      totalSpend: 0,
      rewardPoints: 0,
      registered: true
    });
  }
  syncToDB();
  persistDB();
  closeModal('customerModal');
  renderCustomersTable();
  if (normalizePhone(document.getElementById('customerPhone').value) === normalizedPhone) {
    lookupCustomerByPhone();
  }
  showToast('Customer saved!');
}

function deleteCustomer(id) {
  if (!confirm('Delete this customer registration?')) return;
  customers = customers.filter(customer => customer.id !== id);
  syncToDB();
  persistDB();
  renderCustomersTable();
}

function lookupCustomerByPhone() {
  const rawPhone = document.getElementById('customerPhone').value;
  const phone = normalizePhone(rawPhone);
  const status = document.getElementById('customerLookupStatus');
  if (!phone) {
    clearCustomerLookupStatus();
    syncRewardClaimControls();
    return;
  }
  if (!isValidPhoneNumber(rawPhone)) {
    status.textContent = 'Enter a valid 10-digit phone number';
    status.className = 'customer-lookup-status new';
    document.getElementById('customerName').value = '';
    syncRewardClaimControls();
    updateBill();
    return;
  }
  const customer = findRegisteredCustomerByPhone(phone);
  if (customer) {
    document.getElementById('customerName').value = customer.name;
    status.textContent = shop.rewardRedemptionEnabled
      ? `Existing customer - ${customer.rewardPoints || 0} points available`
      : `Existing customer - ${customer.rewardPoints || 0} points balance`;
    status.className = 'customer-lookup-status existing';
  } else {
    status.innerHTML =
      'New / unregistered phone number — <a href="#" onclick="openCustomerRegistrationFromBilling(event)">Register New Customer</a>';
    status.className = 'customer-lookup-status new';
  }
  syncRewardClaimControls();
  updateBill();
}

function syncRewardClaimControls() {
  const input = document.getElementById('rewardPointsToClaim');
  const container = document.getElementById('rewardClaimControls');
  const redemptionEnabled = shop.rewardEnabled === true &&
    shop.rewardRedemptionEnabled === true;
  const enabled = redemptionEnabled &&
    Boolean(findRegisteredCustomerByPhone(document.getElementById('customerPhone').value));
  if (container) container.hidden = !redemptionEnabled;
  if (input) {
    input.disabled = !enabled;
    if (!enabled) {
      input.value = '0';
      input.removeAttribute('max');
    }
  }
}

function syncRewardSetupControls() {
  const enabled = document.getElementById('sRewardEnabled');
  const earningInput = document.getElementById('sRewardRupeesPerPoint');
  const redemptionInput = document.getElementById('sRewardRedemptionEnabled');
  const pointsPerRupeeInput = document.getElementById('sRewardPointsPerRupee');
  if (!enabled || !earningInput || !redemptionInput || !pointsPerRupeeInput) return;

  earningInput.disabled = !enabled.checked;
  redemptionInput.disabled = !enabled.checked;
  pointsPerRupeeInput.disabled =
    !enabled.checked || !redemptionInput.checked;
}

function openCustomerRegistrationFromBilling(event) {
  event.preventDefault();
  const phone = document.getElementById('customerPhone').value.trim();
  openCustomerModal('', phone);
  document.getElementById('cName').focus();
}

function clearCustomerLookupStatus() {
  const status = document.getElementById('customerLookupStatus');
  if (!status) return;
  status.textContent = '';
  status.className = 'customer-lookup-status';
}

function refreshRewardClaimControls() {
  syncRewardClaimControls();
  updateBill();
}

function awardRewardPoints(customerName, phone, billTotal, pointsRedeemed) {
  const normalizedPhone = normalizePhone(phone);
  const customer = findRegisteredCustomerByPhone(normalizedPhone);
  const registered = Boolean(customerName && normalizedPhone && customer);
  if (!registered) return { earned: 0, balance: 0 };

  customer.name = customerName;
  customer.billCount = (customer.billCount || 0) + 1;
  customer.totalSpend = (customer.totalSpend || 0) + billTotal;
  customer.rewardPoints = Math.max(0, (customer.rewardPoints || 0) - pointsRedeemed);

  const threshold = Number(shop.rewardRupeesPerPoint);
  const earningEnabled = shop.rewardEnabled === true && threshold > 0;
  const earned = earningEnabled ? Math.floor(billTotal / threshold) : 0;
  customer.rewardPoints = (customer.rewardPoints || 0) + earned;
  return { earned, balance: customer.rewardPoints };
}

function exportDataJSON() {
  const json = JSON.stringify(db, null, 2);
  const a = document.createElement('a');
  a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
  a.download = 'supermart-data.json';
  a.click();
}

function importDataJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed.products || !parsed.bills) { showToast('Invalid data file!', 'error'); return; }
      db = parsed;
      persistDB();
      syncFromDB();
      initApp();
      showToast('✅ Data imported successfully!');
    } catch { showToast('Failed to read file!', 'error'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ── Defaults ──────────────────────────────────────────────────────
function getDefaultShop() {
  return {
    name: 'SuperMart', tagline: 'Your Neighbourhood Grocery Store',
    owner: '', phone1: '9XXXXXXXXX', phone2: '', email: '',
    street: '', city: '', state: 'Tamil Nadu', pincode: '',
    gstin: '33XXXXX0000X1ZX', fssai: '', billPrefix: 'SM',
    currency: '₹', footer: 'Thank you for shopping with us! Visit again 😊',
    rewardEnabled: false,
    rewardRupeesPerPoint: 100,
    rewardPointsPerRupee: 100,
    rewardRedemptionEnabled: false
  };
}

function getDefaultProducts() {
  const items = [
    ['Basmati Rice 1kg','Grains & Pulses',80,75,5,'kg'],
    ['Toor Dal 500g','Grains & Pulses',65,60,5,'g'],
    ['Wheat Flour 1kg','Grains & Pulses',45,42,0,'kg'],
    ['Moong Dal 500g','Grains & Pulses',55,50,5,'g'],
    ['Chana Dal 500g','Grains & Pulses',50,46,5,'g'],
    ['Tomato 1kg','Fruits & Vegetables',30,28,0,'kg'],
    ['Onion 1kg','Fruits & Vegetables',25,22,0,'kg'],
    ['Potato 1kg','Fruits & Vegetables',20,18,0,'kg'],
    ['Banana (dozen)','Fruits & Vegetables',40,36,0,'dozen'],
    ['Amul Milk 500ml','Dairy & Eggs',28,28,5,'ml'],
    ['Amul Butter 100g','Dairy & Eggs',55,52,12,'g'],
    ['Eggs (dozen)','Dairy & Eggs',72,68,0,'dozen'],
    ['Curd 400g','Dairy & Eggs',40,38,5,'g'],
    ['Lays Chips 26g','Snacks & Beverages',20,20,12,'pcs'],
    ['Bisleri Water 1L','Snacks & Beverages',20,18,18,'L'],
    ['Coca Cola 750ml','Snacks & Beverages',40,38,28,'ml'],
    ['Parle-G 100g','Snacks & Beverages',10,10,18,'g'],
    ['Turmeric 100g','Spices & Masala',18,16,5,'g'],
    ['Red Chilli Powder 100g','Spices & Masala',22,20,5,'g'],
    ['Garam Masala 50g','Spices & Masala',30,28,5,'g'],
    ['Sunflower Oil 1L','Oil & Ghee',130,125,5,'L'],
    ['Amul Ghee 500ml','Oil & Ghee',290,280,12,'ml'],
    ['Colgate 200g','Personal Care',95,90,18,'g'],
    ['Dove Soap 100g','Personal Care',45,42,18,'g'],
    ['Surf Excel 500g','Household',110,105,18,'g'],
    ['Bread (loaf)','Bakery',35,32,0,'pcs'],
    ['Pav (6pcs)','Bakery',25,22,0,'pcs'],
  ];
  return items.map((r, i) => ({
    id: i + 1, barcode: String(1000 + i + 1),
    name: r[0], category: r[1], mrp: r[2], price: r[3], gst: r[4], unit: r[5], stock: 100
  }));
}

// ── File Picker ───────────────────────────────────────────────────
function buildDefaultDB() {
  return {
    products: getDefaultProducts(),
    bills: [],
    billCounter: 1,
    shop: getDefaultShop(),
    expenses: [],
    customers: [],
    googleSheet: { enabled: false, webAppUrl: '', secret: '' }
  };
}

function initApp() {
  syncFromDB();
  migrateCustomers();
  migrateRewardSettings();
  syncRewardClaimControls();
  syncRewardSetupControls();
  document.getElementById('headerShopName').textContent = '🛒 ' + shop.name;
  document.getElementById('pageTitle').textContent = shop.name + ' Billing';
  renderProductGrid();
  renderCart();
}

function migrateRewardSettings() {
  if (!shop) return;
  if (!Number.isFinite(Number(shop.rewardPointsPerRupee)) ||
      Number(shop.rewardPointsPerRupee) <= 0) {
    const legacyRupeeValue = Number(shop.rewardRupeeValue);
    shop.rewardPointsPerRupee =
      legacyRupeeValue > 0 ? 1 / legacyRupeeValue : 100;
  }
  shop.rewardRedemptionEnabled = shop.rewardRedemptionEnabled === true;
  syncToDB();
}

function migrateCustomers() {
  if (customers.length) return;
  customers = bills.reduce((result, bill) => {
    const name = bill.customer || 'Walk-in Customer';
    const phone = bill.phone || '';
    const key = normalizePhone(phone) || name.toLowerCase();
    const existing = result.find(customer => customer.key === key);
    if (existing) {
      existing.billCount++;
      existing.totalSpend += bill.total || 0;
    } else {
      result.push({
        id: 'CUST-' + key.replace(/[^a-z0-9]/gi, '').slice(-10).toUpperCase(),
        key,
        name,
        phone,
        billCount: 1,
        totalSpend: bill.total || 0,
        rewardPoints: 0,
        registered: false
      });
    }
    return result;
  }, []);
  syncToDB();
}

// ── DateTime ──────────────────────────────────────────────────────
function updateClock() {
  const el = document.getElementById('datetime');
  if (el) el.textContent = new Date().toLocaleString('en-IN');
}
setInterval(updateClock, 1000);
updateClock();

// ── Tabs ──────────────────────────────────────────────────────────
function showTab(tab) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + tab).classList.add('active');
  document.getElementById('tab-' + tab).classList.add('active');
  if (tab === 'products') renderProductsTable();
  if (tab === 'customers') renderCustomersTable();
  if (tab === 'history') renderHistory();
  if (tab === 'billing') renderProductGrid();
  if (tab === 'accounts') renderAccounts();
  if (tab === 'setup') loadSetupForm();
}

// ── Category Filter ───────────────────────────────────────────────
function populateCategoryFilter() {
  const cats = [...new Set(products.map(p => p.category))].sort();
  const sel = document.getElementById('categoryFilter');
  sel.innerHTML = '<option value="">All Categories</option>';
  cats.forEach(c => sel.innerHTML += `<option>${c}</option>`);
}

// ── Product Grid ──────────────────────────────────────────────────
function renderProductGrid() {
  populateCategoryFilter();
  filterProducts();
}

function filterProducts() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const cat = document.getElementById('categoryFilter').value;
  const filtered = products.filter(p =>
    (!cat || p.category === cat) &&
    (!q || p.name.toLowerCase().includes(q) || String(p.barcode || '').includes(q))
  );
  const grid = document.getElementById('productGrid');
  grid.innerHTML = filtered.length
    ? filtered.map(productCard).join('')
    : '<p style="padding:20px;color:#999">No products found</p>';
}

function handleSearchKeydown(event) {
  if (event.key !== 'Enter' || event.isComposing) return;
  const barcode = document.getElementById('searchInput').value.trim();
  if (!barcode) return;

  const product = products.find(p => String(p.barcode).trim() === barcode);
  if (!product) {
    showToast('Barcode not found!', 'error');
    return;
  }

  event.preventDefault();
  document.getElementById('searchInput').value = '';
  addToCart(product.id);
  filterProducts();
}

function productCard(p) {
  const oos = p.stock <= 0;
  return `<div class="product-card${oos ? ' out-of-stock' : ''}" ${oos ? '' : `onclick="addToCart(${p.id})"`}>
    <div class="cat-badge">${escHtml(p.category)}</div>${p.loose ? '<span class="loose-badge">Loose</span>' : ''}
    <div class="p-name">${escHtml(p.name)}</div>
    <div class="p-price">₹${p.price.toFixed(2)}</div>
    ${p.mrp > p.price ? `<div class="p-mrp">MRP ₹${p.mrp}</div>` : ''}
    <div class="p-stock">${oos ? '❌ Out of Stock' : `Stock: ${formatQuantity(p.stock)} ${escHtml(p.unit)}`}</div>
  </div>`;
}

// ── Cart ──────────────────────────────────────────────────────────
function addToCart(id) {
  const p = products.find(x => x.id === id);
  if (!p || p.stock <= 0) return;
  if (p.loose) {
    openLooseModal(id);
    return;
  }
  const existing = cart.find(c => c.id === id);
  if (existing) {
    if (existing.qty >= p.stock) { showToast('Insufficient stock!', 'error'); return; }
    existing.qty++;
  } else {
    cart.push({ id: p.id, name: p.name, price: p.price, gst: p.gst, unit: p.unit, qty: 1 });
  }
  renderCart();
}

function openLooseModal(id) {
  const p = products.find(x => x.id === id);
  if (!p || p.stock <= 0) return;
  const step = getLooseQtyStep(p.unit);
  document.getElementById('looseProductId').value = p.id;
  document.getElementById('looseModalTitle').textContent = 'Add Loose Item';
  document.getElementById('looseItemInfo').innerHTML =
    `<b>${escHtml(p.name)}</b><br>₹${p.price.toFixed(2)} / ${escHtml(p.unit)} · Stock: ${formatQuantity(p.stock)} ${escHtml(p.unit)}`;
  document.getElementById('looseUnitLabel').textContent = '(' + p.unit + ')';
  document.getElementById('looseQty').value = formatQuantity(step);
  document.getElementById('looseQty').step = String(step);
  document.getElementById('looseQty').min = String(step);
  document.getElementById('looseModal').style.display = 'flex';
  document.getElementById('looseQty').focus();
}

function addLooseToCart() {
  const id = Number(document.getElementById('looseProductId').value);
  const p = products.find(x => x.id === id);
  const qty = roundQuantity(document.getElementById('looseQty').value);
  if (!p || !Number.isFinite(qty) || qty <= 0) {
    showToast('Enter a valid quantity!', 'error');
    return;
  }
  const existing = cart.find(c => c.id === id);
  const nextQty = roundQuantity((existing ? existing.qty : 0) + qty);
  if (nextQty > p.stock) {
    showToast('Insufficient stock!', 'error');
    return;
  }
  if (existing) {
    existing.qty = nextQty;
  } else {
    cart.push({
      id: p.id, name: p.name, price: p.price, gst: p.gst,
      unit: p.unit, qty, loose: true
    });
  }
  closeModal('looseModal');
  renderCart();
}

function changeQty(id, delta) {
  const item = cart.find(c => c.id === id);
  if (!item) return;
  if (delta === -999) {
    cart = cart.filter(c => c.id !== id);
    renderCart();
    return;
  }
  const p = products.find(x => x.id === id);
  const step = item.loose ? getLooseQtyStep(item.unit) : 1;
  const nextQty = roundQuantity(item.qty + (delta * step));
  if (nextQty <= 0) {
    cart = cart.filter(c => c.id !== id);
  } else if (p && nextQty > p.stock) {
    showToast('Insufficient stock!', 'error');
    return;
  } else {
    item.qty = nextQty;
  }
  renderCart();
}

function changeLooseQty(id, value) {
  const item = cart.find(c => c.id === id);
  const p = products.find(x => x.id === id);
  const qty = roundQuantity(value);
  if (!item || !p || !Number.isFinite(qty) || qty <= 0) {
    showToast('Enter a valid quantity!', 'error');
    renderCart();
    return;
  }
  if (qty > p.stock) {
    showToast('Insufficient stock!', 'error');
    renderCart();
    return;
  }
  item.qty = qty;
  renderCart();
}

function clearCart() { cart = []; renderCart(); }

function resetCart() {
  cart = [];
  document.getElementById('discountInput').value = 0;
  document.getElementById('discountType').value = 'flat';
  document.getElementById('customerName').value = '';
  document.getElementById('customerPhone').value = '';
  document.getElementById('rewardPointsToClaim').value = '0';
  document.getElementById('paymentMode').value = 'Cash';
  clearCustomerLookupStatus();
  syncRewardClaimControls();
  renderCart();
}

function renderCart() {
  const el = document.getElementById('cartItems');
  if (!cart.length) {
    el.innerHTML = '<p style="padding:16px;color:#aaa;text-align:center">Cart is empty</p>';
    updateBill(); return;
  }
  el.innerHTML = cart.map(item => {
    const lineTotal = item.price * item.qty;
    const qtyControl = item.loose
      ? `<div class="qty-ctrl">
          <button onclick="changeQty(${item.id},-1)">−</button>
          <input class="loose-qty-input" type="number" min="${getLooseQtyStep(item.unit)}" step="${getLooseQtyStep(item.unit)}" value="${formatQuantity(item.qty)}" onchange="changeLooseQty(${item.id},this.value)">
          <button onclick="changeQty(${item.id},1)">+</button>
        </div>`
      : `<div class="qty-ctrl">
          <button onclick="changeQty(${item.id},-1)">−</button>
          <span>${item.qty}</span>
          <button onclick="changeQty(${item.id},1)">+</button>
        </div>`;
    return `<div class="cart-item">
      <div class="cart-item-name">${escHtml(item.name)}<small>GST ${item.gst}% | ₹${item.price}/${escHtml(item.unit)}</small></div>
      ${qtyControl}
      <div class="cart-item-price">₹${lineTotal.toFixed(2)}</div>
      <button class="remove-btn" onclick="changeQty(${item.id},-999)">✕</button>
    </div>`;
  }).join('');
  updateBill();
}

function updateBill() {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const gst = cart.reduce((s, i) => s + (i.price * i.qty * i.gst / (100 + i.gst)), 0);
  let disc = parseFloat(document.getElementById('discountInput').value) || 0;
  const dtype = document.getElementById('discountType').value;
  if (dtype === 'percent') disc = subtotal * disc / 100;
  const pointsRedeemed = getRedeemedPoints(subtotal - disc);
  const rewardDiscount = getRewardDiscount(pointsRedeemed);
  const total = Math.max(0, subtotal - disc - rewardDiscount);
  document.getElementById('subtotal').textContent = '₹' + subtotal.toFixed(2);
  document.getElementById('gstTotal').textContent = '₹' + gst.toFixed(2);
  document.getElementById('grandTotal').textContent = '₹' + total.toFixed(2);
  const rewardDiscountEl = document.getElementById('rewardDiscount');
  if (rewardDiscountEl) rewardDiscountEl.textContent = '₹' + rewardDiscount.toFixed(2);
}

function getRewardDiscount(points) {
  const pointsPerRupee = Number(shop.rewardPointsPerRupee);
  const redemptionEnabled = shop.rewardEnabled === true &&
    shop.rewardRedemptionEnabled === true;
  return redemptionEnabled && Number.isFinite(pointsPerRupee) && pointsPerRupee > 0
    ? points / pointsPerRupee
    : 0;
}

function getRedeemedPoints(maxBillTotal) {
  const input = document.getElementById('rewardPointsToClaim');
  const requested = parseInt(input ? input.value : '0', 10) || 0;
  const phone = document.getElementById('customerPhone').value;
  const customer = findRegisteredCustomerByPhone(phone);
  const available = customer ? Math.max(0, Number(customer.rewardPoints) || 0) : 0;
  const pointsPerRupee = Number(shop.rewardPointsPerRupee);
  const redemptionEnabled = shop.rewardEnabled === true &&
    shop.rewardRedemptionEnabled === true;
  const eligible = pointsPerRupee > 0
    ? Math.floor(Math.max(0, maxBillTotal || 0) * pointsPerRupee)
    : 0;
  const points = redemptionEnabled
    ? Math.min(requested, available, eligible)
    : 0;
  if (requested > available) {
    showToast(`You can claim only ${available} available reward points.`, 'error');
  } else if (requested > eligible) {
    showToast(`This bill supports a maximum of ${eligible} reward points.`, 'error');
  }
  if (input) {
    input.max = String(Math.min(available, eligible));
    input.value = points > 0 ? String(points) : '0';
  }
  return points;
}

// ── Save Bill ─────────────────────────────────────────────────────
function saveBill(andPrint) {
  if (!cart.length) { showToast('Cart is empty!', 'error'); return; }
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const gst = cart.reduce((s, i) => s + (i.price * i.qty * i.gst / (100 + i.gst)), 0);
  let discVal = parseFloat(document.getElementById('discountInput').value) || 0;
  const dtype = document.getElementById('discountType').value;
  const discAmt = dtype === 'percent' ? subtotal * discVal / 100 : discVal;
  const billTotalBeforeReward = Math.max(0, subtotal - discAmt);
  const pointsRedeemed = getRedeemedPoints(billTotalBeforeReward);
  const rewardDiscount = getRewardDiscount(pointsRedeemed);
  const total = Math.max(0, billTotalBeforeReward - rewardDiscount);
  const payment = document.getElementById('paymentMode').value;
  const customer = document.getElementById('customerName').value.trim() || 'Walk-in Customer';
  const phone = document.getElementById('customerPhone').value.trim();
  if (phone && !isValidPhoneNumber(phone)) {
    showToast('Phone number must contain exactly 10 digits!', 'error');
    return;
  }
  const billNo = (shop.billPrefix || 'SM') + String(billCounter).padStart(5, '0');
  const reward = awardRewardPoints(customer, phone, total, pointsRedeemed);

  cart.forEach(item => {
    const p = products.find(x => x.id === item.id);
    if (p) p.stock = roundQuantity(p.stock - item.qty);
  });

  const bill = {
    billNo,
    date: new Date().toLocaleString('en-IN'),
    customer,
    phone,
    items: [...cart],
    subtotal,
    gst,
    discAmt,
    total,
    payment,
    rewardPointsEarned: reward.earned,
    rewardPointsBalance: reward.balance,
    rewardPointsRedeemed: pointsRedeemed,
    rewardDiscount
  };
  bills.unshift(bill);
  billCounter++;
  syncToDB();
  persistDB();

  cart = [];
  document.getElementById('discountInput').value = 0;
  document.getElementById('customerName').value = '';
  document.getElementById('customerPhone').value = '';
  document.getElementById('rewardPointsToClaim').value = '0';
  clearCustomerLookupStatus();
  renderCart();
  renderProductGrid();
  renderCustomersTable();

  if (andPrint) {
    showBillModal(bill);
    setTimeout(() => window.print(), 400);
  } else {
    showToast('\u2705 Bill ' + billNo + ' saved!');
  }
}

// ── Bill HTML ─────────────────────────────────────────────────────
function buildBillHTML(bill) {
  const s = shop;
  const cur = s.currency || '₹';
  const addr = [s.street, s.city, s.state, s.pincode].filter(Boolean).join(', ');
  const rows = bill.items.map(i =>
    `<tr><td>${escHtml(i.name)}</td><td class="right">${formatQuantity(i.qty)} ${escHtml(i.unit)}</td><td class="right">${cur}${i.price.toFixed(2)}</td><td class="right">${i.gst}%</td><td class="right bold">${cur}${(i.price * i.qty).toFixed(2)}</td></tr>`
  ).join('');
  return `<div class="bill-print">
    <div class="shop-name">🛒 ${escHtml(s.name)}</div>
    <div class="shop-sub">${escHtml(s.tagline)}</div>
    ${s.owner ? `<div class="shop-sub">Prop: ${escHtml(s.owner)}</div>` : ''}
    ${addr ? `<div class="shop-sub">${escHtml(addr)}</div>` : ''}
    <div class="shop-sub">${s.gstin ? 'GSTIN: ' + escHtml(s.gstin) : ''}${s.phone1 ? ' | Ph: ' + escHtml(s.phone1) : ''}</div>
    ${s.fssai ? `<div class="shop-sub">FSSAI: ${escHtml(s.fssai)}</div>` : ''}
    <hr>
    <div>Bill No: <b>${escHtml(bill.billNo)}</b> &nbsp;&nbsp; Date: ${escHtml(bill.date)}</div>
    <div>Customer: ${escHtml(bill.customer)}${bill.phone ? ' | ' + escHtml(bill.phone) : ''}</div>
    <div>Payment: ${escHtml(bill.payment)}</div>
    <hr>
    <table><thead><tr><th>Item</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amt</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <hr>
    <table>
      <tr><td>Subtotal</td><td class="right">${cur}${bill.subtotal.toFixed(2)}</td></tr>
      <tr><td>GST (incl.)</td><td class="right">${cur}${bill.gst.toFixed(2)}</td></tr>
      ${bill.discAmt > 0 ? `<tr><td>Discount</td><td class="right">-${cur}${bill.discAmt.toFixed(2)}</td></tr>` : ''}
      <tr class="total-line"><td><b>TOTAL</b></td><td class="right bold">${cur}${bill.total.toFixed(2)}</td></tr>
    </table>
    ${bill.rewardPointsEarned > 0 || bill.rewardPointsBalance > 0 ? `<hr><div>Reward Points Earned: <b>${bill.rewardPointsEarned}</b></div><div>Reward Points Balance: <b>${bill.rewardPointsBalance}</b></div>` : ''}
    <hr>
    <div class="footer">${escHtml(s.footer)}</div>
  </div>`;
}

function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = String(str || '');
  return d.innerHTML;
}

function formatQuantity(value) {
  return Number(value).toFixed(2).replace(/\.?0+$/, '');
}

function getLooseQtyStep(unit) {
  return unit === 'kg' || unit === 'L' ? 0.1 : 1;
}

function roundQuantity(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function showBillModal(billNoOrObj) {
  const bill = typeof billNoOrObj === 'object' ? billNoOrObj : bills.find(b => b.billNo === billNoOrObj);
  if (!bill) return;
  document.getElementById('billContent').innerHTML = buildBillHTML(bill);
  document.getElementById('billModal').style.display = 'flex';
}

// ── Products CRUD ─────────────────────────────────────────────────
function renderProductsTable() {
  const pageState = paginationState.products;
  pageState.page = Math.min(pageState.page, Math.max(1, Math.ceil(products.length / pageState.size)));
  const start = (pageState.page - 1) * pageState.size;
  const pageProducts = products.slice(start, start + pageState.size);
  document.getElementById('productsTableBody').innerHTML = pageProducts.map(p => `
    <tr>
      <td>${escHtml(p.barcode)}</td><td>${escHtml(p.name)}${p.loose ? ' <span class="loose-badge">Loose</span>' : ''}</td><td>${escHtml(p.category)}</td>
      <td>₹${p.mrp}</td><td>₹${p.price}</td><td>${p.gst}%</td><td>${formatQuantity(p.stock)} ${escHtml(p.unit)}</td>
      <td>
        <button class="edit-btn" onclick="openProductModal(${p.id})">Edit</button>
        <button class="edit-btn" onclick="printProductBarcode(${p.id})">Print Barcode</button>
        <button class="del-btn" onclick="deleteProduct(${p.id})">Del</button>
      </td>
    </tr>    `).join('');
    renderPagination('productsPagination', pageState, products.length, renderProductsTable);
}

function openProductModal(id) {
  document.getElementById('modalTitle').textContent = id ? 'Edit Product' : 'Add Product';
  if (id) {
    const p = products.find(x => x.id === id);
    document.getElementById('editProductId').value = p.id;
    document.getElementById('pBarcode').value = p.barcode;
    document.getElementById('pName').value = p.name;
    document.getElementById('pCategory').value = p.category;
    document.getElementById('pMrp').value = p.mrp;
    document.getElementById('pPrice').value = p.price;
    document.getElementById('pGst').value = p.gst;
    document.getElementById('pUnit').value = p.unit;
    document.getElementById('pStock').value = p.stock;
    document.getElementById('pLoose').checked = p.loose === true;
  } else {
    document.getElementById('editProductId').value = '';
    ['pBarcode','pName','pMrp','pPrice'].forEach(f => document.getElementById(f).value = '');
    document.getElementById('pBarcode').value = generateProductBarcode();
    document.getElementById('pGst').value = '5';
    document.getElementById('pStock').value = '100';
    document.getElementById('pLoose').checked = false;
  }
  document.getElementById('productModal').style.display = 'flex';
}

function saveProduct() {
  const name = document.getElementById('pName').value.trim();
  const price = parseFloat(document.getElementById('pPrice').value);
  const stock = parseFloat(document.getElementById('pStock').value);
  if (!name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
    showToast('Name, valid price, and valid stock are required!', 'error');
    return;
  }
  const id = document.getElementById('editProductId').value;
  const data = {
    barcode: document.getElementById('pBarcode').value.trim() || generateProductBarcode(),
    name, category: document.getElementById('pCategory').value,
    mrp: parseFloat(document.getElementById('pMrp').value) || price,
    price, gst: parseInt(document.getElementById('pGst').value),
    unit: document.getElementById('pUnit').value,
    stock: roundQuantity(stock),
    loose: document.getElementById('pLoose').checked
  };
  if (id) {
    const idx = products.findIndex(p => p.id == id);
    if (idx > -1) products[idx] = Object.assign({}, products[idx], data);
  } else {
    data.id = Date.now();
    products.push(data);
  }
  syncToDB();
  persistDB();
  closeModal('productModal');
  renderProductsTable();
}

function generateProductBarcode() {
  let barcode;
  do {
    const sequence = String(Date.now()).slice(-10);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    barcode = 'SS' + sequence + random;
  } while (products.some(product => product.barcode === barcode));
  return barcode;
}

function code39Svg(value) {
  const patterns = {
    '0':'000110100','1':'100100001','2':'001100001','3':'101100000',
    '4':'000110001','5':'100110000','6':'001110000','7':'000100101',
    '8':'100100100','9':'001100100','A':'100001001','B':'001001001',
    'C':'101001000','D':'000011001','E':'100011000','F':'001011000',
    'G':'000001101','H':'100001100','I':'001001100','J':'000011100',
    'K':'100000011','L':'001000011','M':'101000010','N':'000010011',
    'O':'100010010','P':'001010010','Q':'000000111','R':'100000110',
    'S':'001000110','T':'000010110','U':'110000001','V':'011000001',
    'W':'111000000','X':'010010001','Y':'110010000','Z':'011010000',
    '-':'010000101','.':'110000100',' ':'011000100','$':'010101000',
    '/':'010100010','+':'010001010','%':'000101010','*':'010010100'
  };
  const normalized = String(value).toUpperCase();
  const encoded = '*' + normalized + '*';
  let x = 8;
  const rects = [];
  for (const character of encoded) {
    const pattern = patterns[character];
    if (!pattern) continue;
    for (let index = 0; index < pattern.length; index++) {
      const isBar = index % 2 === 0;
      const width = pattern[index] === '1' ? 3 : 1;
      if (isBar) rects.push(`<rect x="${x}" y="8" width="${width}" height="70"/>`);
      x += width;
    }
    x += 1;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${x + 8}" height="96" viewBox="0 0 ${x + 8} 96">${rects.join('')}<text x="${(x + 8) / 2}" y="92" text-anchor="middle" font-family="monospace" font-size="12">${escHtml(normalized)}</text></svg>`;
}

function printProductBarcode(id) {
  const product = products.find(item => item.id === id);
  if (!product) return;
  document.getElementById('barcodeLabelContent').innerHTML =
    `<div class="barcode-label">
      <strong>${escHtml(product.name)}</strong>
      ${code39Svg(product.barcode)}
      <span>₹${Number(product.price).toFixed(2)}</span>
    </div>`;
  document.getElementById('barcodeLabelModal').style.display = 'flex';
}

function printBarcodeLabel() {
  const content = document.getElementById('barcodeLabelContent').innerHTML;
  const printWindow = window.open('', '_blank', 'width=500,height=400');
  if (!printWindow) {
    showToast('Allow popups to print the barcode label.', 'error');
    return;
  }
  printWindow.document.write(
    '<html><head><title>Product Barcode</title><style>@page{margin:8mm}body{font-family:sans-serif;text-align:center}.barcode-label{display:inline-block;border:1px dashed #333;padding:8px}.barcode-label strong,.barcode-label span{display:block;margin:4px}svg{display:block}</style></head><body>' +
    content +
    '</body></html>'
  );
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 300);
}

function deleteProduct(id) {
  if (!confirm('Delete this product?')) return;
  products = products.filter(p => p.id !== id);
  syncToDB();
  persistDB();
  renderProductsTable();
}

// ── History ───────────────────────────────────────────────────────
function renderHistory() {
  const pageState = paginationState.history;
  pageState.page = Math.min(pageState.page, Math.max(1, Math.ceil(bills.length / pageState.size)));
  const start = (pageState.page - 1) * pageState.size;
  const pageBills = bills.slice(start, start + pageState.size);
  document.getElementById('historyTableBody').innerHTML = pageBills.length
    ? pageBills.map(b => `
      <tr>
        <td>${escHtml(b.billNo)}</td><td>${escHtml(b.date)}</td><td>${escHtml(b.customer)}</td>
        <td>${b.items.length} items</td><td><b>₹${b.total.toFixed(2)}</b></td>
        <td>${escHtml(b.payment)}</td>
        <td><button class="edit-btn" onclick="showBillModal('${escHtml(b.billNo)}')">View</button></td>
      </tr>`).join('')
    : '<tr><td colspan="7" style="text-align:center;padding:20px;color:#aaa">No bills yet</td></tr>';
  renderPagination('historyPagination', pageState, bills.length, renderHistory);
}

function exportHistory() {
  if (!bills.length) { showToast('No bills to export!', 'error'); return; }
  const rows = [['Bill No','Date','Customer','Phone','Items','Subtotal','GST','Discount','Total','Payment']];
  bills.forEach(b => rows.push([b.billNo, b.date, b.customer, b.phone || '', b.items.length,
    b.subtotal.toFixed(2), b.gst.toFixed(2), b.discAmt.toFixed(2), b.total.toFixed(2), b.payment]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'bills_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
}

// ── Shop Setup ────────────────────────────────────────────────────
function loadSetupForm() {
  const fields = ['Name','Tagline','Owner','Phone1','Phone2','Email','Street','City','State','Pincode','Gstin','Fssai','BillPrefix','Currency','Footer'];
  fields.forEach(f => {
    const el = document.getElementById('s' + f);
    if (el) el.value = shop[f.charAt(0).toLowerCase() + f.slice(1)] || '';
  });
  document.getElementById('sGoogleSheetEnabled').checked = googleSheet.enabled === true;
  document.getElementById('sGoogleSheetUrl').value = googleSheet.webAppUrl || '';
  document.getElementById('sGoogleSheetSecret').value = googleSheet.secret || '';
  document.getElementById('googleSheetStatus').textContent =
    googleSheet.enabled && googleSheet.webAppUrl && googleSheet.secret
      ? 'Ready'
      : 'Not configured';
  document.getElementById('sRewardEnabled').checked = shop.rewardEnabled === true;
  document.getElementById('sRewardRupeesPerPoint').value =
    shop.rewardRupeesPerPoint || 100;
  document.getElementById('sRewardPointsPerRupee').value =
    shop.rewardPointsPerRupee || 100;
  document.getElementById('sRewardRedemptionEnabled').checked =
    shop.rewardRedemptionEnabled === true;
  syncRewardSetupControls();
  updateBillPreview();
}

function saveSetup() {
  const rewardThreshold = parseFloat(document.getElementById('sRewardRupeesPerPoint').value);
  const pointsPerRupee = parseFloat(document.getElementById('sRewardPointsPerRupee').value);
  shop = {
    name: document.getElementById('sName').value.trim() || 'SuperMart',
    tagline: document.getElementById('sTagline').value.trim(),
    owner: document.getElementById('sOwner').value.trim(),
    phone1: document.getElementById('sPhone1').value.trim(),
    phone2: document.getElementById('sPhone2').value.trim(),
    email: document.getElementById('sEmail').value.trim(),
    street: document.getElementById('sStreet').value.trim(),
    city: document.getElementById('sCity').value.trim(),
    state: document.getElementById('sState').value,
    pincode: document.getElementById('sPincode').value.trim(),
    gstin: document.getElementById('sGstin').value.trim(),
    fssai: document.getElementById('sFssai').value.trim(),
    billPrefix: document.getElementById('sBillPrefix').value.trim() || 'SM',
    currency: document.getElementById('sCurrency').value || '₹',
    footer: document.getElementById('sFooter').value.trim() || 'Thank you for shopping with us!',
    rewardEnabled: document.getElementById('sRewardEnabled').checked,
    rewardRupeesPerPoint: Number.isFinite(rewardThreshold) ? rewardThreshold : 100,
    rewardPointsPerRupee: Number.isFinite(pointsPerRupee) ? pointsPerRupee : 100,
    rewardRedemptionEnabled: document.getElementById('sRewardRedemptionEnabled').checked
  };
  if (shop.rewardEnabled && (shop.rewardRupeesPerPoint <= 0 || shop.rewardPointsPerRupee <= 0)) {
    showToast('Reward earning amount and points per rupee must be greater than zero!', 'error');
    return;
  }
  if (shop.rewardRedemptionEnabled && shop.rewardPointsPerRupee <= 0) {
    showToast('Points per rupee must be greater than zero to allow discounts!', 'error');
    return;
  }
  googleSheet = {
    enabled: document.getElementById('sGoogleSheetEnabled').checked,
    webAppUrl: document.getElementById('sGoogleSheetUrl').value.trim(),
    secret: document.getElementById('sGoogleSheetSecret').value.trim()
  };
  if (googleSheet.enabled && !googleSheet.webAppUrl) {
    showToast('Enter the Google Apps Script Web App URL!', 'error');
    document.getElementById('sGoogleSheetUrl').focus();
    return;
  }
  if (googleSheet.enabled) {
    try {
      const webAppUrl = new URL(googleSheet.webAppUrl);
      if (webAppUrl.protocol !== 'https:' ||
          webAppUrl.hostname !== 'script.google.com' ||
          !webAppUrl.pathname.includes('/macros/s/')) {
        throw new Error('Invalid Apps Script URL');
      }
    } catch {
      showToast('Enter a valid Google Apps Script Web App URL!', 'error');
      document.getElementById('sGoogleSheetUrl').focus();
      return;
    }
  }
  if (googleSheet.enabled && !googleSheet.secret) {
    showToast('Enter the shared secret configured in Google Apps Script!', 'error');
    document.getElementById('sGoogleSheetSecret').focus();
    return;
  }
  syncToDB();
  persistDB();
  syncRewardClaimControls();
  document.getElementById('headerShopName').textContent = '🛒 ' + shop.name;
  document.getElementById('pageTitle').textContent = shop.name + ' Billing';
  updateBillPreview();
  showToast('✅ Settings saved!');
}

function resetSetup() {
  shop = getDefaultShop();
  googleSheet = { enabled: false, webAppUrl: '', secret: '' };
  syncToDB();
  persistDB();
  loadSetupForm();
}

function updateBillPreview() {
  const s = shop;
  const addr = [s.street, s.city, s.state, s.pincode].filter(Boolean).join(', ');
  document.getElementById('billPreview').innerHTML = `
    <div class="bill-print">
      <div class="shop-name">🛒 ${escHtml(s.name)}</div>
      <div class="shop-sub">${escHtml(s.tagline)}</div>
      ${s.owner ? `<div class="shop-sub">Prop: ${escHtml(s.owner)}</div>` : ''}
      ${addr ? `<div class="shop-sub">${escHtml(addr)}</div>` : ''}
      <div class="shop-sub">${s.gstin ? 'GSTIN: ' + escHtml(s.gstin) : ''}${s.phone1 ? ' | Ph: ' + escHtml(s.phone1) : ''}</div>
      <hr>
      <div class="shop-sub" style="text-align:left">Bill No: <b>${escHtml(s.billPrefix)}00001</b> &nbsp; Date: ${new Date().toLocaleDateString('en-IN')}</div>
    </div>`;
}

// ── Toast ─────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('globalToast');
  t.textContent = msg;
  t.className = 'global-toast show ' + type;
  setTimeout(() => t.classList.remove('show'), 2500);
}

// ── Modal ─────────────────────────────────────────────────────────
function closeModal(id) { document.getElementById(id).style.display = 'none'; }
document.querySelectorAll('.modal-overlay').forEach(m =>
  m.addEventListener('click', e => { if (e.target === m) m.style.display = 'none'; })
);

// ── Init ──────────────────────────────────────────────────────────
const raw = localStorage.getItem('sm_db');
db = raw ? JSON.parse(raw) : buildDefaultDB();
initApp();

// ── Accounts ──────────────────────────────────────────────────────

function getDateRange() {
  const period = document.getElementById('acctPeriod').value;
  const now = new Date();
  let from, to;

  if (period === 'custom') {
    from = new Date(document.getElementById('acctFrom').value);
    to   = new Date(document.getElementById('acctTo').value);
    to.setHours(23, 59, 59);
    return { from, to };
  }

  to = new Date(now); to.setHours(23, 59, 59);

  if (period === 'this_week') {
    from = new Date(now);
    from.setDate(now.getDate() - now.getDay());
    from.setHours(0, 0, 0, 0);
  } else if (period === 'last_week') {
    from = new Date(now);
    from.setDate(now.getDate() - now.getDay() - 7);
    from.setHours(0, 0, 0, 0);
    to = new Date(from); to.setDate(from.getDate() + 6); to.setHours(23, 59, 59);
  } else if (period === 'this_month') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (period === 'last_month') {
    from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    to   = new Date(now.getFullYear(), now.getMonth(), 0); to.setHours(23, 59, 59);
  } else if (period === 'this_year') {
    from = new Date(now.getFullYear(), 0, 1);
  }
  return { from, to };
}

function parseBillDate(str) {
  // format: "DD/MM/YYYY, HH:MM:SS AM/PM" from toLocaleString('en-IN')
  try {
    const [datePart, timePart] = str.split(', ');
    const [d, m, y] = datePart.split('/');
    return new Date(`${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}T00:00:00`);
  } catch { return new Date(str); }
}

function renderAccounts() {
  const period = document.getElementById('acctPeriod').value;
  document.getElementById('acctFrom').style.display = period === 'custom' ? 'inline-block' : 'none';
  document.getElementById('acctTo').style.display   = period === 'custom' ? 'inline-block' : 'none';

  const { from, to } = getDateRange();

  const filteredBills = bills.filter(b => {
    const d = parseBillDate(b.date);
    return d >= from && d <= to;
  });

  const filteredExp = expenses.filter(e => {
    const d = new Date(e.date);
    return d >= from && d <= to;
  });

  const totalIncome  = filteredBills.reduce((s, b) => s + b.total, 0);
  const totalGst     = filteredBills.reduce((s, b) => s + b.gst, 0);
  const totalExpense = filteredExp.reduce((s, e) => s + e.amount, 0);
  const netProfit    = totalIncome - totalExpense;
  const margin       = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : 0;

  document.getElementById('acctIncome').textContent   = '₹' + totalIncome.toFixed(2);
  document.getElementById('acctExpense').textContent  = '₹' + totalExpense.toFixed(2);
  document.getElementById('acctProfit').textContent   = '₹' + netProfit.toFixed(2);
  document.getElementById('acctGst').textContent      = '₹' + totalGst.toFixed(2);
  document.getElementById('acctBillCount').textContent = filteredBills.length + ' bills';
  document.getElementById('acctExpCount').textContent  = filteredExp.length + ' entries';
  document.getElementById('acctMargin').textContent    = margin + '% margin';
  document.getElementById('acctProfit').style.color   = netProfit >= 0 ? '#1a6b3c' : '#c62828';

  renderBreakdown(filteredBills, filteredExp, from, to, period);
  renderPaymentSplit(filteredBills);
  renderExpenseCats(filteredExp);
  renderExpenseLog(filteredExp);
}

function renderBreakdown(filteredBills, filteredExp, from, to, period) {
  const isWeekly = period === 'this_week' || period === 'last_week';
  const groups = {};

  filteredBills.forEach(b => {
    const d = parseBillDate(b.date);
    const key = isWeekly
      ? d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    if (!groups[key]) groups[key] = { bills: 0, income: 0, gst: 0, expense: 0 };
    groups[key].bills++;
    groups[key].income += b.total;
    groups[key].gst    += b.gst;
  });

  filteredExp.forEach(e => {
    const d = new Date(e.date);
    const key = isWeekly
      ? d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    if (!groups[key]) groups[key] = { bills: 0, income: 0, gst: 0, expense: 0 };
    groups[key].expense += e.amount;
  });

  const rows = Object.entries(groups).map(([k, v]) => {
    const profit = v.income - v.expense;
    return `<tr>
      <td>${k}</td><td>${v.bills}</td>
      <td>₹${v.income.toFixed(2)}</td>
      <td>₹${v.gst.toFixed(2)}</td>
      <td>₹${v.expense.toFixed(2)}</td>
      <td style="color:${profit >= 0 ? '#1a6b3c' : '#c62828'};font-weight:600">₹${profit.toFixed(2)}</td>
    </tr>`;
  });

  document.getElementById('acctBreakdownBody').innerHTML =
    rows.length ? rows.join('') : '<tr><td colspan="6" style="text-align:center;color:#aaa;padding:16px">No data for this period</td></tr>';
}

function renderPaymentSplit(filteredBills) {
  const modes = {};
  filteredBills.forEach(b => {
    if (!modes[b.payment]) modes[b.payment] = { count: 0, total: 0 };
    modes[b.payment].count++;
    modes[b.payment].total += b.total;
  });
  document.getElementById('acctPaymentBody').innerHTML = Object.entries(modes).length
    ? Object.entries(modes).map(([m, v]) =>
        `<tr><td>${escHtml(m)}</td><td>${v.count}</td><td>₹${v.total.toFixed(2)}</td></tr>`
      ).join('')
    : '<tr><td colspan="3" style="text-align:center;color:#aaa;padding:12px">No data</td></tr>';
}

function renderExpenseCats(filteredExp) {
  const cats = {};
  filteredExp.forEach(e => {
    cats[e.category] = (cats[e.category] || 0) + e.amount;
  });
  document.getElementById('acctExpCatBody').innerHTML = Object.entries(cats).length
    ? Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) =>
        `<tr><td>${escHtml(c)}</td><td>₹${v.toFixed(2)}</td></tr>`
      ).join('')
    : '<tr><td colspan="2" style="text-align:center;color:#aaa;padding:12px">No expenses</td></tr>';
}

function renderExpenseLog(filteredExp) {
  const sortedExpenses = [...filteredExp].sort((a, b) => new Date(b.date) - new Date(a.date));
  const pageState = paginationState.expenses;
  pageState.page = Math.min(pageState.page, Math.max(1, Math.ceil(sortedExpenses.length / pageState.size)));
  const start = (pageState.page - 1) * pageState.size;
  const pageExpenses = sortedExpenses.slice(start, start + pageState.size);
  document.getElementById('acctExpLogBody').innerHTML = pageExpenses.length
    ? pageExpenses.map(e =>
        `<tr>
          <td>${new Date(e.date).toLocaleDateString('en-IN')}</td>
          <td>${escHtml(e.category)}</td>
          <td>${escHtml(e.desc)}</td>
          <td>₹${e.amount.toFixed(2)}</td>
          <td><button class="del-btn" onclick="deleteExpense('${e.id}')">Del</button></td>
        </tr>`
      ).join('')
    : '<tr><td colspan="5" style="text-align:center;color:#aaa;padding:16px">No expenses for this period</td></tr>';
  renderPagination('expensesPagination', pageState, sortedExpenses.length, renderExpenseLog);
}

// ── Expense CRUD ──────────────────────────────────────────────────
function openExpenseModal(id) {
  document.getElementById('expModalTitle').textContent = id ? 'Edit Expense' : 'Add Expense';
  document.getElementById('editExpenseId').value = id || '';
  if (id) {
    const e = expenses.find(x => x.id === id);
    document.getElementById('eDate').value     = e.date;
    document.getElementById('eCategory').value = e.category;
    document.getElementById('eDesc').value     = e.desc;
    document.getElementById('eAmount').value   = e.amount;
    document.getElementById('ePayMode').value  = e.payMode;
  } else {
    document.getElementById('eDate').value     = new Date().toISOString().slice(0, 10);
    document.getElementById('eCategory').value = 'Rent';
    document.getElementById('eDesc').value     = '';
    document.getElementById('eAmount').value   = '';
    document.getElementById('ePayMode').value  = 'Cash';
  }
  document.getElementById('expenseModal').style.display = 'flex';
}

function saveExpense() {
  const amount = parseFloat(document.getElementById('eAmount').value);
  const date   = document.getElementById('eDate').value;
  if (!amount || !date) { showToast('Date and Amount are required!', 'error'); return; }
  const id = document.getElementById('editExpenseId').value;
  const data = {
    id: id || Date.now().toString(),
    date, category: document.getElementById('eCategory').value,
    desc: document.getElementById('eDesc').value.trim(),
    amount, payMode: document.getElementById('ePayMode').value
  };
  if (id) {
    const idx = expenses.findIndex(e => e.id === id);
    if (idx > -1) expenses[idx] = data;
  } else {
    expenses.push(data);
  }
  syncToDB(); persistDB();
  closeModal('expenseModal');
  renderAccounts();
}

function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  expenses = expenses.filter(e => e.id !== id);
  syncToDB(); persistDB();
  renderAccounts();
}
