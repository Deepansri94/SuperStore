// ── JSON Storage (localStorage) ──────────────────────────────────
// All data is stored as a single JSON object in localStorage under 'sm_db'.
// Export the JSON anytime from the Setup page.

let db = { products: [], bills: [], billCounter: 1, shop: null, expenses: [] };

function persistDB() {
  localStorage.setItem('sm_db', JSON.stringify(db));
  showSaveIndicator();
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

function syncFromDB() {
  products    = db.products;
  bills       = db.bills;
  billCounter = db.billCounter;
  shop        = db.shop;
  expenses    = db.expenses || [];
}

function syncToDB() {
  db.products    = products;
  db.bills       = bills;
  db.billCounter = billCounter;
  db.shop        = shop;
  db.expenses    = expenses;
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
    currency: '₹', footer: 'Thank you for shopping with us! Visit again 😊'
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
  return { products: getDefaultProducts(), bills: [], billCounter: 1, shop: getDefaultShop() };
}

function initApp() {
  syncFromDB();
  document.getElementById('headerShopName').textContent = '🛒 ' + shop.name;
  document.getElementById('pageTitle').textContent = shop.name + ' Billing';
  renderProductGrid();
  renderCart();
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
  document.getElementById('paymentMode').value = 'Cash';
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
  const total = Math.max(0, subtotal - disc);
  document.getElementById('subtotal').textContent = '₹' + subtotal.toFixed(2);
  document.getElementById('gstTotal').textContent = '₹' + gst.toFixed(2);
  document.getElementById('grandTotal').textContent = '₹' + total.toFixed(2);
}

// ── Save Bill ─────────────────────────────────────────────────────
function saveBill(andPrint) {
  if (!cart.length) { showToast('Cart is empty!', 'error'); return; }
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const gst = cart.reduce((s, i) => s + (i.price * i.qty * i.gst / (100 + i.gst)), 0);
  let discVal = parseFloat(document.getElementById('discountInput').value) || 0;
  const dtype = document.getElementById('discountType').value;
  const discAmt = dtype === 'percent' ? subtotal * discVal / 100 : discVal;
  const total = Math.max(0, subtotal - discAmt);
  const payment = document.getElementById('paymentMode').value;
  const customer = document.getElementById('customerName').value.trim() || 'Walk-in Customer';
  const phone = document.getElementById('customerPhone').value.trim();
  const billNo = (shop.billPrefix || 'SM') + String(billCounter).padStart(5, '0');

  cart.forEach(item => {
    const p = products.find(x => x.id === item.id);
    if (p) p.stock = roundQuantity(p.stock - item.qty);
  });

  const bill = { billNo, date: new Date().toLocaleString('en-IN'), customer, phone, items: [...cart], subtotal, gst, discAmt, total, payment };
  bills.unshift(bill);
  billCounter++;
  syncToDB();
  persistDB();

  cart = [];
  document.getElementById('discountInput').value = 0;
  document.getElementById('customerName').value = '';
  document.getElementById('customerPhone').value = '';
  renderCart();
  renderProductGrid();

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
  document.getElementById('productsTableBody').innerHTML = products.map(p => `
    <tr>
      <td>${escHtml(p.barcode)}</td><td>${escHtml(p.name)}${p.loose ? ' <span class="loose-badge">Loose</span>' : ''}</td><td>${escHtml(p.category)}</td>
      <td>₹${p.mrp}</td><td>₹${p.price}</td><td>${p.gst}%</td><td>${formatQuantity(p.stock)} ${escHtml(p.unit)}</td>
      <td>
        <button class="edit-btn" onclick="openProductModal(${p.id})">Edit</button>
        <button class="del-btn" onclick="deleteProduct(${p.id})">Del</button>
      </td>
    </tr>`).join('');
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
    barcode: document.getElementById('pBarcode').value.trim() || String(Date.now()).slice(-6),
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

function deleteProduct(id) {
  if (!confirm('Delete this product?')) return;
  products = products.filter(p => p.id !== id);
  syncToDB();
  persistDB();
  renderProductsTable();
}

// ── History ───────────────────────────────────────────────────────
function renderHistory() {
  document.getElementById('historyTableBody').innerHTML = bills.length
    ? bills.map(b => `
      <tr>
        <td>${escHtml(b.billNo)}</td><td>${escHtml(b.date)}</td><td>${escHtml(b.customer)}</td>
        <td>${b.items.length} items</td><td><b>₹${b.total.toFixed(2)}</b></td>
        <td>${escHtml(b.payment)}</td>
        <td><button class="edit-btn" onclick="showBillModal('${escHtml(b.billNo)}')">View</button></td>
      </tr>`).join('')
    : '<tr><td colspan="7" style="text-align:center;padding:20px;color:#aaa">No bills yet</td></tr>';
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
  updateBillPreview();
}

function saveSetup() {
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
    footer: document.getElementById('sFooter').value.trim() || 'Thank you for shopping with us!'
  };
  syncToDB();
  persistDB();
  document.getElementById('headerShopName').textContent = '🛒 ' + shop.name;
  document.getElementById('pageTitle').textContent = shop.name + ' Billing';
  updateBillPreview();
  showToast('✅ Settings saved!');
}

function resetSetup() {
  shop = getDefaultShop();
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
  document.getElementById('acctExpLogBody').innerHTML = filteredExp.length
    ? [...filteredExp].sort((a, b) => new Date(b.date) - new Date(a.date)).map(e =>
        `<tr>
          <td>${new Date(e.date).toLocaleDateString('en-IN')}</td>
          <td>${escHtml(e.category)}</td>
          <td>${escHtml(e.desc)}</td>
          <td>₹${e.amount.toFixed(2)}</td>
          <td><button class="del-btn" onclick="deleteExpense('${e.id}')">Del</button></td>
        </tr>`
      ).join('')
    : '<tr><td colspan="5" style="text-align:center;color:#aaa;padding:16px">No expenses for this period</td></tr>';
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
