import { Platform } from 'react-native';

// ── In-memory store for web (SQLite doesn't work in browsers) ────
let memDB = {
  categories: [],
  transactions: [],
  budgets: [],
  assets: [],
  liabilities: [],
  nw_snapshots: [],
  nextId: { categories: 1, transactions: 1, budgets: 1, assets: 1, liabilities: 1, nw_snapshots: 1 },
};

// ── Native SQLite (mobile only) ──────────────────────────────────
let db = null;

function getNativeDB() {
  if (!db) {
    const SQLite = require('expo-sqlite');
    db = SQLite.openDatabaseSync('financialtracker.db');
  }
  return db;
}

// ── Seed default categories ──────────────────────────────────────
const DEFAULT_CATEGORIES = [
  { id: 1,  name: 'Salary',        icon: '💼', color: '#4CAF50', type: 'income' },
  { id: 2,  name: 'Freelance',     icon: '💻', color: '#2196F3', type: 'income' },
  { id: 3,  name: 'Investment',    icon: '📈', color: '#9C27B0', type: 'income' },
  { id: 4,  name: 'Food',          icon: '🍔', color: '#FF5722', type: 'expense' },
  { id: 5,  name: 'Transport',     icon: '🚗', color: '#FF9800', type: 'expense' },
  { id: 6,  name: 'Housing',       icon: '🏠', color: '#795548', type: 'expense' },
  { id: 7,  name: 'Health',        icon: '💊', color: '#F44336', type: 'expense' },
  { id: 8,  name: 'Shopping',      icon: '🛍️', color: '#E91E63', type: 'expense' },
  { id: 9,  name: 'Education',     icon: '📚', color: '#3F51B5', type: 'expense' },
  { id: 10, name: 'Entertainment', icon: '🎬', color: '#00BCD4', type: 'expense' },
  { id: 11, name: 'Utilities',     icon: '💡', color: '#607D8B', type: 'expense' },
  { id: 12, name: 'Other',         icon: '📦', color: '#9E9E9E', type: 'both' },
];

// ── Init ─────────────────────────────────────────────────────────
export function initDatabase() {
  if (Platform.OS === 'web') {
    memDB.categories = [...DEFAULT_CATEGORIES];
    memDB.nextId.categories = 13;
    return;
  }
  const db = getNativeDB();
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, icon TEXT DEFAULT '📦',
      color TEXT DEFAULT '#6C63FF',
      type TEXT DEFAULT 'both'
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL, type TEXT NOT NULL,
      category_id INTEGER, note TEXT, date TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      monthly_limit REAL NOT NULL, alert_threshold REAL DEFAULT 0.8
    );
    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, category TEXT NOT NULL,
      value REAL NOT NULL, date TEXT NOT NULL, note TEXT
    );
    CREATE TABLE IF NOT EXISTS liabilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, type TEXT DEFAULT 'credit_card',
      balance REAL NOT NULL, date TEXT NOT NULL, note TEXT
    );
    CREATE TABLE IF NOT EXISTS nw_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      total REAL NOT NULL, total_assets REAL NOT NULL,
      total_debts REAL NOT NULL, month TEXT NOT NULL UNIQUE
    );
  `);
  const count = db.getFirstSync('SELECT COUNT(*) as c FROM categories');
  if (count.c === 0) {
    DEFAULT_CATEGORIES.forEach(c => {
      db.runSync(
        'INSERT INTO categories (name, icon, color, type) VALUES (?, ?, ?, ?)',
        [c.name, c.icon, c.color, c.type]
      );
    });
  }
}

// ── Transactions ─────────────────────────────────────────────────
export function addTransaction(amount, type, categoryId, note, date) {
  if (Platform.OS === 'web') {
    const cat = memDB.categories.find(c => c.id === categoryId);
    memDB.transactions.unshift({
      id: memDB.nextId.transactions++,
      amount, type, category_id: categoryId, note, date,
      category_name: cat?.name, icon: cat?.icon, color: cat?.color,
    });
    return;
  }
  getNativeDB().runSync(
    'INSERT INTO transactions (amount, type, category_id, note, date) VALUES (?, ?, ?, ?, ?)',
    [amount, type, categoryId, note, date]
  );
}

export function getTransactions(limit = 50) {
  if (Platform.OS === 'web') {
    return memDB.transactions.slice(0, limit);
  }
  return getNativeDB().getAllSync(`
    SELECT t.*, c.name as category_name, c.icon, c.color
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    ORDER BY t.date DESC, t.created_at DESC LIMIT ?
  `, [limit]);
}

export function deleteTransaction(id) {
  if (Platform.OS === 'web') {
    memDB.transactions = memDB.transactions.filter(t => t.id !== id);
    return;
  }
  getNativeDB().runSync('DELETE FROM transactions WHERE id = ?', [id]);
}

export function getTotalsByType() {
  if (Platform.OS === 'web') {
    const now = new Date().toISOString().slice(0, 7);
    const thisMonth = memDB.transactions.filter(t => t.date.startsWith(now));
    return {
      total_income:   thisMonth.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      total_expenses: thisMonth.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    };
  }
  return getNativeDB().getFirstSync(`
    SELECT
      SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) as total_income,
      SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as total_expenses
    FROM transactions
    WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now')
  `);
}

export function getSpendingByCategory() {
  if (Platform.OS === 'web') {
    const now = new Date().toISOString().slice(0, 7);
    const map = {};
    memDB.transactions
      .filter(t => t.type === 'expense' && t.date.startsWith(now))
      .forEach(t => {
        if (!map[t.category_id]) {
          map[t.category_id] = { name: t.category_name, icon: t.icon, color: t.color, total: 0 };
        }
        map[t.category_id].total += t.amount;
      });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }
  return getNativeDB().getAllSync(`
    SELECT c.name, c.icon, c.color, SUM(t.amount) as total
    FROM transactions t JOIN categories c ON t.category_id = c.id
    WHERE t.type='expense' AND strftime('%Y-%m', t.date)=strftime('%Y-%m','now')
    GROUP BY c.id ORDER BY total DESC
  `);
}

// ── Categories ───────────────────────────────────────────────────
export function getCategories(type = null) {
  if (Platform.OS === 'web') {
    if (!type) return memDB.categories;
    return memDB.categories.filter(c => c.type === type || c.type === 'both');
  }
  if (type) {
    return getNativeDB().getAllSync(
      "SELECT * FROM categories WHERE type=? OR type='both' ORDER BY name", [type]
    );
  }
  return getNativeDB().getAllSync('SELECT * FROM categories ORDER BY name');
}

// ── Budgets ──────────────────────────────────────────────────────
export function setBudget(categoryId, limit, threshold = 0.8) {
  if (Platform.OS === 'web') {
    const existing = memDB.budgets.findIndex(b => b.category_id === categoryId);
    const cat = memDB.categories.find(c => c.id === categoryId);
    if (existing >= 0) {
      memDB.budgets[existing] = { ...memDB.budgets[existing], monthly_limit: limit, alert_threshold: threshold };
    } else {
      memDB.budgets.push({ id: memDB.nextId.budgets++, category_id: categoryId, monthly_limit: limit, alert_threshold: threshold, name: cat?.name, icon: cat?.icon, color: cat?.color });
    }
    return;
  }
  getNativeDB().runSync(
    `INSERT INTO budgets (category_id, monthly_limit, alert_threshold) VALUES (?,?,?)
     ON CONFLICT(category_id) DO UPDATE SET monthly_limit=?, alert_threshold=?`,
    [categoryId, limit, threshold, limit, threshold]
  );
}

export function getBudgetsWithSpending() {
  if (Platform.OS === 'web') {
    const now = new Date().toISOString().slice(0, 7);
    return memDB.budgets.map(b => {
      const spent = memDB.transactions
        .filter(t => t.category_id === b.category_id && t.type === 'expense' && t.date.startsWith(now))
        .reduce((s, t) => s + t.amount, 0);
      return { ...b, spent };
    });
  }
  return getNativeDB().getAllSync(`
    SELECT b.*, c.name, c.icon, c.color, IFNULL(SUM(t.amount),0) as spent
    FROM budgets b JOIN categories c ON b.category_id=c.id
    LEFT JOIN transactions t ON t.category_id=b.category_id AND t.type='expense'
      AND strftime('%Y-%m',t.date)=strftime('%Y-%m','now')
    GROUP BY b.id
  `);
}

// ── Assets ───────────────────────────────────────────────────────
export function addAsset(name, category, value, date, note = '') {
  if (Platform.OS === 'web') {
    memDB.assets.push({ id: memDB.nextId.assets++, name, category, value, date, note });
    return;
  }
  getNativeDB().runSync(
    'INSERT INTO assets (name,category,value,date,note) VALUES (?,?,?,?,?)',
    [name, category, value, date, note]
  );
}

export function getAssets() {
  if (Platform.OS === 'web') return [...memDB.assets].sort((a, b) => b.value - a.value);
  return getNativeDB().getAllSync('SELECT * FROM assets ORDER BY value DESC');
}

export function updateAsset(id, value, date) {
  if (Platform.OS === 'web') {
    const i = memDB.assets.findIndex(a => a.id === id);
    if (i >= 0) { memDB.assets[i].value = value; memDB.assets[i].date = date; }
    return;
  }
  getNativeDB().runSync('UPDATE assets SET value=?,date=? WHERE id=?', [value, date, id]);
}

export function deleteAsset(id) {
  if (Platform.OS === 'web') { memDB.assets = memDB.assets.filter(a => a.id !== id); return; }
  getNativeDB().runSync('DELETE FROM assets WHERE id=?', [id]);
}

// ── Liabilities ──────────────────────────────────────────────────
export function addLiability(name, type, balance, date, note = '') {
  if (Platform.OS === 'web') {
    memDB.liabilities.push({ id: memDB.nextId.liabilities++, name, type, balance, date, note });
    return;
  }
  getNativeDB().runSync(
    'INSERT INTO liabilities (name,type,balance,date,note) VALUES (?,?,?,?,?)',
    [name, type, balance, date, note]
  );
}

export function getLiabilities() {
  if (Platform.OS === 'web') return [...memDB.liabilities].sort((a, b) => b.balance - a.balance);
  return getNativeDB().getAllSync('SELECT * FROM liabilities ORDER BY balance DESC');
}

export function deleteLiability(id) {
  if (Platform.OS === 'web') { memDB.liabilities = memDB.liabilities.filter(l => l.id !== id); return; }
  getNativeDB().runSync('DELETE FROM liabilities WHERE id=?', [id]);
}

// ── Net Worth ────────────────────────────────────────────────────
export function getNetWorthSummary() {
  if (Platform.OS === 'web') {
    const totalAssets = memDB.assets.reduce((s, a) => s + a.value, 0);
    const totalDebts  = memDB.liabilities.reduce((s, l) => s + l.balance, 0);
    return { totalAssets, totalDebts, netWorth: totalAssets - totalDebts };
  }
  const assets = getNativeDB().getFirstSync('SELECT IFNULL(SUM(value),0) as total FROM assets');
  const debts  = getNativeDB().getFirstSync('SELECT IFNULL(SUM(balance),0) as total FROM liabilities');
  return { totalAssets: assets.total, totalDebts: debts.total, netWorth: assets.total - debts.total };
}

export function saveNetWorthSnapshot() {
  const { totalAssets, totalDebts, netWorth } = getNetWorthSummary();
  const month = new Date().toISOString().slice(0, 7);
  if (Platform.OS === 'web') {
    const i = memDB.nw_snapshots.findIndex(s => s.month === month);
    const snap = { total: netWorth, total_assets: totalAssets, total_debts: totalDebts, month };
    if (i >= 0) memDB.nw_snapshots[i] = { ...memDB.nw_snapshots[i], ...snap };
    else memDB.nw_snapshots.push({ id: memDB.nextId.nw_snapshots++, ...snap });
    return;
  }
  getNativeDB().runSync(
    `INSERT INTO nw_snapshots (total,total_assets,total_debts,month) VALUES (?,?,?,?)
     ON CONFLICT(month) DO UPDATE SET total=?,total_assets=?,total_debts=?`,
    [netWorth, totalAssets, totalDebts, month, netWorth, totalAssets, totalDebts]
  );
}

export function getNetWorthHistory() {
  if (Platform.OS === 'web') return [...memDB.nw_snapshots].sort((a, b) => a.month.localeCompare(b.month));
  return getNativeDB().getAllSync('SELECT * FROM nw_snapshots ORDER BY month ASC');
}