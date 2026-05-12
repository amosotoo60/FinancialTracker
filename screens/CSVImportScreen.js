import { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Alert, Platform
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { getCategories, addTransaction } from '../database';

const COLORS = {
  primary: '#6C63FF',
  income:  '#4CAF50',
  expense: '#F44336',
  warning: '#FF9800',
  bg:      '#f9f9f9',
  card:    '#ffffff',
  border:  '#eeeeee',
  text:    '#1a1a2e',
  muted:   '#888888',
};

// ── Common bank CSV column name mappings ─────────────────────────
const DATE_KEYS    = ['date', 'transaction date', 'posted date', 'trans date', 'value date'];
const AMOUNT_KEYS  = ['amount', 'transaction amount', 'debit', 'credit', 'sum'];
const DESC_KEYS    = ['description', 'memo', 'details', 'transaction description', 'narrative', 'payee'];

function parseCSV(text) {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase());
  return lines.slice(1).map(line => {
    const values = line.match(/(".*?"|[^,]+|(?<=,)(?=,)|^(?=,)|(?<=,)$)/g) || line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      row[h] = (values[i] || '').replace(/"/g, '').trim();
    });
    return row;
  });
}

function findKey(row, keys) {
  const rowKeys = Object.keys(row);
  for (const k of keys) {
    const found = rowKeys.find(rk => rk.toLowerCase().includes(k));
    if (found) return row[found];
  }
  return null;
}

function detectType(amount, description = '') {
  if (amount > 0) return 'income';
  return 'expense';
}

function guessCategory(description, categories) {
  const desc = (description || '').toLowerCase();
  const keywords = {
    'food':          ['restaurant', 'cafe', 'coffee', 'mcdonald', 'pizza', 'burger', 'grocery', 'supermarket', 'eat'],
    'transport':     ['uber', 'lyft', 'taxi', 'gas', 'fuel', 'parking', 'transit', 'metro', 'bus'],
    'shopping':      ['amazon', 'walmart', 'target', 'shop', 'store', 'mall'],
    'health':        ['pharmacy', 'doctor', 'hospital', 'clinic', 'medical', 'health'],
    'entertainment': ['netflix', 'spotify', 'movie', 'cinema', 'game', 'entertainment'],
    'utilities':     ['electric', 'water', 'internet', 'phone', 'utility', 'bill'],
    'housing':       ['rent', 'mortgage', 'lease', 'airbnb', 'hotel'],
    'education':     ['school', 'university', 'tuition', 'course', 'book'],
    'salary':        ['salary', 'payroll', 'paycheck', 'wage', 'direct deposit'],
    'freelance':     ['freelance', 'invoice', 'payment received', 'client'],
  };
  for (const [catName, words] of Object.entries(keywords)) {
    if (words.some(w => desc.includes(w))) {
      const cat = categories.find(c => c.name.toLowerCase() === catName);
      if (cat) return cat.id;
    }
  }
  const other = categories.find(c => c.name.toLowerCase() === 'other');
  return other?.id ?? categories[0]?.id ?? null;
}

export default function CSVImportScreen({ navigation }) {
  const [preview, setPreview]       = useState([]);
  const [imported, setImported]     = useState(false);
  const [fileName, setFileName]     = useState('');
  const [importing, setImporting]   = useState(false);
  const [errorRows, setErrorRows]   = useState([]);

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      setFileName(file.name);

      // Read file content
      let text = '';
      if (Platform.OS === 'web') {
        // Web: use FileReader
        text = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = e => resolve(e.target.result);
          reader.onerror = reject;
          fetch(file.uri)
            .then(r => r.blob())
            .then(blob => reader.readAsText(blob));
        });
      } else {
        const FileSystem = require('expo-file-system');
        text = await FileSystem.readAsStringAsync(file.uri);
      }

      const rows = parseCSV(text);
      const categories = getCategories();

      const parsed = rows.map((row, i) => {
        const dateVal   = findKey(row, DATE_KEYS);
        const amountVal = findKey(row, AMOUNT_KEYS);
        const descVal   = findKey(row, DESC_KEYS);
        const amount    = parseFloat((amountVal || '0').replace(/[^0-9.-]/g, ''));

        if (!dateVal || isNaN(amount) || amount === 0) {
          return { _error: true, _raw: JSON.stringify(row), index: i };
        }

        // Normalize date to YYYY-MM-DD
        let date = dateVal;
        try {
          const d = new Date(dateVal);
          if (!isNaN(d)) date = d.toISOString().slice(0, 10);
        } catch {}

        const type       = detectType(amount, descVal);
        const categoryId = guessCategory(descVal, categories.filter(c =>
          c.type === type || c.type === 'both'
        ));
        const cat = categories.find(c => c.id === categoryId);

        return {
          date,
          amount: Math.abs(amount),
          type,
          description: descVal || 'Imported',
          categoryId,
          categoryName: cat?.name || 'Other',
          categoryIcon: cat?.icon || '📦',
          _error: false,
          index: i,
        };
      });

      const valid  = parsed.filter(r => !r._error);
      const errors = parsed.filter(r => r._error);
      setPreview(valid);
      setErrorRows(errors);
      setImported(false);

    } catch (err) {
      Alert.alert('Error', 'Could not read the file. Make sure it is a CSV file.');
    }
  }

  function handleImport() {
    if (preview.length === 0) return;
    setImporting(true);
    let count = 0;
    preview.forEach(row => {
      try {
        addTransaction(row.amount, row.type, row.categoryId, row.description, row.date);
        count++;
      } catch {}
    });
    setImporting(false);
    setImported(true);
    Alert.alert(
      'Import complete! 🎉',
      `Successfully imported ${count} transactions.`,
      [{ text: 'View transactions', onPress: () => navigation.navigate('Transactions') }]
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.headerIcon}>🏦</Text>
        <Text style={styles.headerTitle}>Import Bank Statement</Text>
        <Text style={styles.headerSubtitle}>
          Download your bank statement as a CSV file and import it here. Works with most banks.
        </Text>
      </View>

      {/* How to get CSV */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How to export from your bank</Text>
        <View style={styles.card}>
          {[
            { icon: '1️⃣', text: 'Log into your bank website' },
            { icon: '2️⃣', text: 'Go to Transactions or Account History' },
            { icon: '3️⃣', text: 'Look for "Export", "Download" or "Save"' },
            { icon: '4️⃣', text: 'Choose CSV or spreadsheet format' },
            { icon: '5️⃣', text: 'Upload the file below' },
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Text style={styles.stepIcon}>{step.icon}</Text>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Upload button */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickFile}>
          <Text style={styles.uploadIcon}>📂</Text>
          <Text style={styles.uploadText}>
            {fileName ? fileName : 'Choose CSV File'}
          </Text>
          <Text style={styles.uploadSubtext}>Tap to browse your files</Text>
        </TouchableOpacity>
      </View>

      {/* Preview */}
      {preview.length > 0 && !imported && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Preview — {preview.length} transactions found
          </Text>

          {errorRows.length > 0 && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ⚠️ {errorRows.length} rows could not be parsed and will be skipped.
              </Text>
            </View>
          )}

          <View style={styles.card}>
            {preview.slice(0, 10).map((row, i) => (
              <View key={i} style={styles.previewRow}>
                <View style={styles.previewLeft}>
                  <Text style={styles.previewIcon}>{row.categoryIcon}</Text>
                  <View>
                    <Text style={styles.previewDesc} numberOfLines={1}>
                      {row.description}
                    </Text>
                    <Text style={styles.previewMeta}>
                      {row.categoryName} · {row.date}
                    </Text>
                  </View>
                </View>
                <Text style={[
                  styles.previewAmount,
                  { color: row.type === 'income' ? COLORS.income : COLORS.expense }
                ]}>
                  {row.type === 'income' ? '+' : '-'}${row.amount.toFixed(2)}
                </Text>
              </View>
            ))}
            {preview.length > 10 && (
              <Text style={styles.moreText}>
                + {preview.length - 10} more transactions
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.importBtn, importing && { opacity: 0.7 }]}
            onPress={handleImport}
            disabled={importing}
          >
            <Text style={styles.importBtnText}>
              {importing ? 'Importing...' : `Import All ${preview.length} Transactions`}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Success state */}
      {imported && (
        <View style={styles.successCard}>
          <Text style={styles.successIcon}>✅</Text>
          <Text style={styles.successTitle}>Import successful!</Text>
          <Text style={styles.successSubtext}>
            {preview.length} transactions added to your history
          </Text>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={() => navigation.navigate('Transactions')}
          >
            <Text style={styles.viewBtnText}>View Transactions</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.importAnotherBtn}
            onPress={() => { setPreview([]); setFileName(''); setImported(false); }}
          >
            <Text style={styles.importAnotherText}>Import Another File</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  headerCard: {
    backgroundColor: COLORS.primary,
    margin: 16,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  headerIcon: { fontSize: 40, marginBottom: 10 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  headerSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  section: { paddingHorizontal: 16, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 14,
    padding: 16, borderWidth: 1, borderColor: COLORS.border,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  stepIcon: { fontSize: 20, width: 28 },
  stepText: { fontSize: 14, color: COLORS.text, flex: 1 },
  uploadBtn: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    padding: 30,
    alignItems: 'center',
  },
  uploadIcon: { fontSize: 36, marginBottom: 10 },
  uploadText: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginBottom: 4 },
  uploadSubtext: { fontSize: 13, color: COLORS.muted },
  warningBox: {
    backgroundColor: '#FFF3E0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FFB74D',
  },
  warningText: { fontSize: 13, color: '#E65100' },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  previewLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  previewIcon: { fontSize: 20 },
  previewDesc: { fontSize: 13, fontWeight: '600', color: COLORS.text, maxWidth: 180 },
  previewMeta: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  previewAmount: { fontSize: 14, fontWeight: '700' },
  moreText: { fontSize: 13, color: COLORS.muted, textAlign: 'center', marginTop: 12 },
  importBtn: {
    backgroundColor: COLORS.income,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 14,
  },
  importBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  successCard: {
    backgroundColor: COLORS.card,
    margin: 16,
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  successIcon: { fontSize: 48, marginBottom: 12 },
  successTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  successSubtext: { fontSize: 14, color: COLORS.muted, marginBottom: 20 },
  viewBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 30,
    marginBottom: 10,
  },
  viewBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  importAnotherBtn: { paddingVertical: 10 },
  importAnotherText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
});