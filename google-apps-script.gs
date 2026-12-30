const SHARED_SECRET = 'YOUR_SHARED_SECRET';

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (payload.action !== 'saveData' || !payload.data) {
      throw new Error('Invalid payload');
    }
    if (payload.secret !== SHARED_SECRET) {
      throw new Error('Unauthorized');
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      writeDatabase(payload.data, payload.sentAt);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message });
  }
}

function doGet() {
  return jsonResponse({ ok: true, message: 'Super Store Google Sheet bridge is ready' });
}

function writeDatabase(data, sentAt) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const products = Array.isArray(data.products) ? data.products : [];
  const bills = Array.isArray(data.bills) ? data.bills : [];
  const expenses = Array.isArray(data.expenses) ? data.expenses : [];
  const shop = data.shop || {};
  const syncedAt = sentAt ? new Date(sentAt) : new Date();

  writeTable('Products', [
    'Product ID', 'Barcode', 'Name', 'Category', 'MRP', 'Selling Price',
    'GST %', 'Unit', 'Stock', 'Loose Item'
  ], products.map(product => [
    blankIfNull(product.id),
    blankIfNull(product.barcode),
    blankIfNull(product.name),
    blankIfNull(product.category),
    numberValue(product.mrp),
    numberValue(product.price),
    numberValue(product.gst),
    blankIfNull(product.unit),
    numberValue(product.stock),
    product.loose === true ? 'Yes' : 'No'
  ]), [5, 6, 7, 9]);

  const customers = buildCustomers(bills, data.customers || []);
  writeTable('Customers', [
    'Customer ID', 'Name', 'Phone', 'Bill Count', 'Total Spend',
    'Reward Points', 'Registered'
  ], customers.map(customer => [
    customer.id,
    customer.name,
    customer.phone,
    customer.billCount,
    customer.totalSpend,
    customer.rewardPoints,
    customer.registered ? 'Yes' : 'No'
  ]), [4, 5, 6]);

  writeTable('Billing', [
    'Bill No', 'Date', 'Customer', 'Phone', 'Payment', 'Item Count',
    'Subtotal', 'GST', 'Discount', 'Total'
  ], bills.map(bill => [
    blankIfNull(bill.billNo),
    blankIfNull(bill.date),
    blankIfNull(bill.customer),
    blankIfNull(bill.phone),
    blankIfNull(bill.payment),
    Array.isArray(bill.items) ? bill.items.length : 0,
    numberValue(bill.subtotal),
    numberValue(bill.gst),
    numberValue(bill.discAmt),
    numberValue(bill.total)
  ]), [7, 8, 9, 10]);

  const billItems = [];
  bills.forEach(bill => {
    if (!Array.isArray(bill.items)) return;
    bill.items.forEach(item => {
      const quantity = numberValue(item.qty);
      const price = numberValue(item.price);
      billItems.push([
        blankIfNull(bill.billNo),
        blankIfNull(item.id),
        blankIfNull(item.name),
        quantity,
        blankIfNull(item.unit),
        price,
        numberValue(item.gst),
        quantity * price,
        item.loose === true ? 'Yes' : 'No'
      ]);
    });
  });
  writeTable('Bill Items', [
    'Bill No', 'Product ID', 'Item Name', 'Quantity', 'Unit',
    'Price', 'GST %', 'Line Amount', 'Loose Item'
  ], billItems, [4, 6, 7, 8]);

  writeTable('Expenses', [
    'Expense ID', 'Date', 'Category', 'Description', 'Amount', 'Paid Via'
  ], expenses.map(expense => [
    blankIfNull(expense.id),
    blankIfNull(expense.date),
    blankIfNull(expense.category),
    blankIfNull(expense.desc),
    numberValue(expense.amount),
    blankIfNull(expense.payMode)
  ]), [5]);

  const shopRows = Object.keys(shop).map(key => [key, textValue(shop[key])]);
  writeTable('Shop Settings', ['Setting', 'Value'], shopRows, []);

  writeTable('Sync Status', [
    'Last Synced', 'Bill Counter', 'Products', 'Bills', 'Customers',
    'Bill Items', 'Expenses'
  ], [[
    syncedAt,
    numberValue(data.billCounter),
    products.length,
    bills.length,
    customers.length,
    billItems.length,
    expenses.length
  ]], [2, 3, 4, 5, 6, 7]);

  deleteLegacySheet(spreadsheet);
}

function buildCustomers(bills, savedCustomers) {
  const customerMap = new Map();
  const savedByPhone = new Map(
    savedCustomers.map(customer => [textValue(customer.phone), customer])
  );

  bills.forEach(bill => {
    const name = textValue(bill.customer) || 'Walk-in Customer';
    const phone = textValue(bill.phone);
    const key = phone ? 'phone:' + phone : 'name:' + name.toLowerCase();
    const existing = customerMap.get(key);
    const total = numberValue(bill.total);

    if (existing) {
      existing.billCount += 1;
      existing.totalSpend += total;
      if (!existing.phone && phone) existing.phone = phone;
    } else {
      const saved = savedByPhone.get(phone);
      customerMap.set(key, {
        id: saved ? saved.id : 'CUST-' + hashString(key).toUpperCase(),
        name,
        phone,
        billCount: 1,
        totalSpend: total,
        rewardPoints: saved ? numberValue(saved.rewardPoints) : 0,
        registered: saved ? saved.registered === true : false
      });
    }
  });

  return Array.from(customerMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

function writeTable(sheetName, headers, rows, numberColumns) {
  const sheet = getOrCreateSheet(sheetName);
  const tableRows = [headers].concat(rows);

  sheet.clearContents();
  sheet.clearFormats();
  sheet.getRange(1, 1, tableRows.length, headers.length).setValues(tableRows);

  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange
    .setBackground('#1a6b3c')
    .setFontColor('#ffffff')
    .setFontWeight('bold');

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);

  numberColumns.forEach(column => {
    sheet.getRange(2, column, Math.max(1, rows.length), 1).setNumberFormat('0.00');
  });
}

function deleteLegacySheet(spreadsheet) {
  const legacySheet = spreadsheet.getSheetByName('SuperMart Data');
  if (legacySheet && spreadsheet.getSheets().length > 1) {
    spreadsheet.deleteSheet(legacySheet);
  } else if (legacySheet) {
    legacySheet.clearContents();
    legacySheet.getRange(1, 1).setValue(
      'Legacy JSON sheet replaced by normalized tables.'
    );
  }
}

function getOrCreateSheet(name) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  return spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
}

function blankIfNull(value) {
  return value === undefined || value === null ? '' : value;
}

function textValue(value) {
  return blankIfNull(value).toString();
}

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(16).padStart(8, '0').slice(-8);
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
