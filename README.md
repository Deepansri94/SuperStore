# 🛒 SuperStore — Supermarket Billing Software

A complete, offline-ready billing software for Indian supermarkets and grocery stores. Built with plain HTML, CSS, and JavaScript — no frameworks, no installation required. Just open `index.html` in any browser.

---

## ✨ Features

### 🧾 Billing
- Search products by name or barcode
- Scan a barcode and press Enter to add the exact matching product
- Filter by category
- Add to cart with one click
- Add loose items by decimal weight or quantity
- Adjust quantity with +/− controls
- Flat or percentage discount
- GST calculation (0%, 5%, 12%, 18%, 28% — Indian tax slabs)
- Payment modes: Cash, UPI, Card, Credit
- Customer name & phone capture
- **Save Bill** or **Save & Print** in one click
- **Reset Cart** to clear everything

### 📦 Product Management
- 27 pre-loaded Indian grocery items across 8 categories
- Add / Edit / Delete products
- Set MRP, selling price, GST %, unit, and stock quantity
- Mark products as loose items for decimal quantity entry
- Stock auto-deducted on every bill

### 🏪 Shop Setup
- Shop name, tagline, owner name
- Full address with all Indian states
- GSTIN, FSSAI license number
- Bill prefix (e.g. `SM00001`)
- Custom bill footer message
- Live bill header preview
- Export / Import data as JSON

### 📋 Bill History
- All past bills stored and searchable
- Re-view and reprint any old bill
- Export all bills as CSV

### 📊 Accounts & Audit
- Period filter: This Week / Last Week / This Month / Last Month / This Year / Custom Range
- **Summary cards**: Total Income, Total Expenses, Net Profit, GST Collected
- **Day-by-day breakdown** table with income, expenses, and profit per day
- **Income by Payment Mode** split (Cash, UPI, Card, Credit)
- **Expenses by Category** (Rent, Electricity, Salaries, Stock Purchase, etc.)
- **Expense Log** with add / delete
- Profit margin percentage

---

## 🚀 Getting Started

1. Clone or download this repository
2. Open `index.html` in Chrome or Edge
3. Go to ⚙️ **Setup** tab and enter your shop details
4. Start billing!

```bash
git clone https://github.com/Deepansri94/SuperStore.git
cd SuperStore
# Open index.html in your browser
```

---

## 💾 Data Storage

All data (products, bills, expenses, shop settings) is stored as a **single JSON object** in the browser's `localStorage` under the key `sm_db`.

- **Export JSON** — download a backup of all your data anytime from the Setup page
- **Import JSON** — restore from a previously exported file

---

## 🗂️ Project Structure

```
SuperStore/
├── index.html          # Main app UI
├── app.js              # All application logic
├── style.css           # Styles
└── supermart-data.json # Sample data structure reference
```

---

## 🇮🇳 Indian Grocery Categories

| Category | Examples |
|---|---|
| Grains & Pulses | Rice, Dal, Wheat Flour |
| Fruits & Vegetables | Tomato, Onion, Potato |
| Dairy & Eggs | Milk, Butter, Eggs, Curd |
| Snacks & Beverages | Chips, Water, Cold Drinks |
| Spices & Masala | Turmeric, Chilli, Garam Masala |
| Oil & Ghee | Sunflower Oil, Amul Ghee |
| Personal Care | Toothpaste, Soap |
| Household | Detergent |
| Bakery | Bread, Pav |

---

## 🖨️ Bill Format

- Shop name, address, GSTIN, FSSAI
- Itemized bill with GST breakdown
- Subtotal, GST (inclusive), discount, total
- Payment mode
- Custom footer message

---

## 📄 License

MIT License — free to use and modify.
