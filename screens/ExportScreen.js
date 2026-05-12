import { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, Platform
} from 'react-native';
import { useTheme } from '../theme';
import { getTransactions, getAssets, getLiabilities, getNetWorthSummary } from '../database';

export default function ExportScreen() {
  const { colors } = useTheme();
  const [exporting, setExporting] = useState(false);
  const s = makeStyles(colors);

  function generateCSV(data, headers) {
    const headerRow = headers.join(',');
    const rows = data.map(row =>
      headers.map(h => {
        const val = row[h.toLowerCase().replace(/ /g, '_')] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(',')
    );
    return [headerRow, ...rows].join('\n');
  }

  function downloadCSV(content, filename) {
    if (Platform.OS === 'web') {
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url  = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href     = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return true;
    }
    return false;
  }

  function exportTransactions() {
    setExporting(true);
    try {
      const txs = getTransactions(10000);
      const rows = txs.map(t => ({
        date:          t.date,
        type:          t.type,
        amount:        t.amount.toFixed(2),
        category_name: t.category_name || 'Other',
        note:          t.note || '',
      }));

      const csv      = generateCSV(rows, ['Date', 'Type', 'Amount', 'Category_Name', 'Note']);
      const filename = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
      const success  = downloadCSV(csv, filename);

      if (success) {
        Alert.alert('Exported! ✅', `${txs.length} transactions saved as ${filename}`);
      } else {
        Alert.alert('Not supported', 'File download is only available on web for now.');
      }
    } catch (err) {
      Alert.alert('Error', 'Could not export transactions.');
    }
    setExporting(false);
  }

  function exportNetWorth() {
    setExporting(true);
    try {
      const assets      = getAssets();
      const liabilities = getLiabilities();
      const summary     = getNetWorthSummary();

      const assetRows = assets.map(a => ({
        type:     'Asset',
        name:     a.name,
        category: a.category,
        value:    a.value.toFixed(2),
        date:     a.date,
        note:     a.note || '',
      }));

      const liabRows = liabilities.map(l => ({
        type:     'Liability',
        name:     l.name,
        category: l.type,
        value:    (-l.balance).toFixed(2),
        date:     l.date,
        note:     l.note || '',
      }));

      const summaryRows = [{
        type:     'SUMMARY',
        name:     'Net Worth',
        category: '',
        value:    summary.netWorth.toFixed(2),
        date:     new Date().toISOString().slice(0, 10),
        note:     `Assets: $${summary.totalAssets.toFixed(2)} | Debts: $${summary.totalDebts.toFixed(2)}`,
      }];

      const all      = [...assetRows, ...liabRows, ...summaryRows];
      const csv      = generateCSV(all, ['Type', 'Name', 'Category', 'Value', 'Date', 'Note']);
      const filename = `networth_${new Date().toISOString().slice(0, 10)}.csv`;
      const success  = downloadCSV(csv, filename);

      if (success) {
        Alert.alert('Exported! ✅', `Net worth data saved as ${filename}`);
      } else {
        Alert.alert('Not supported', 'File download is only available on web for now.');
      }
    } catch (err) {
      Alert.alert('Error', 'Could not export net worth data.');
    }
    setExporting(false);
  }

  function exportFullReport() {
    setExporting(true);
    try {
      const txs         = getTransactions(10000);
      const assets      = getAssets();
      const liabilities = getLiabilities();
      const summary     = getNetWorthSummary();

      const totalIncome   = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const totalExpenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

      const reportRows = [
        { section: '=== FINANCIAL SUMMARY ===', key: '', value: '' },
        { section: 'Total Income',    key: '', value: `$${totalIncome.toFixed(2)}` },
        { section: 'Total Expenses',  key: '', value: `$${totalExpenses.toFixed(2)}` },
        { section: 'Net Balance',     key: '', value: `$${(totalIncome - totalExpenses).toFixed(2)}` },
        { section: 'Total Assets',    key: '', value: `$${summary.totalAssets.toFixed(2)}` },
        { section: 'Total Debts',     key: '', value: `$${summary.totalDebts.toFixed(2)}` },
        { section: 'Net Worth',       key: '', value: `$${summary.netWorth.toFixed(2)}` },
        { section: '=== TRANSACTIONS ===', key: '', value: '' },
        ...txs.map(t => ({
          section: t.date,
          key:     `${t.type.toUpperCase()} - ${t.category_name || 'Other'}`,
          value:   `$${t.amount.toFixed(2)}`,
        })),
        { section: '=== ASSETS ===', key: '', value: '' },
        ...assets.map(a => ({
          section: a.category,
          key:     a.name,
          value:   `$${a.value.toFixed(2)}`,
        })),
        { section: '=== LIABILITIES ===', key: '', value: '' },
        ...liabilities.map(l => ({
          section: l.type,
          key:     l.name,
          value:   `-$${l.balance.toFixed(2)}`,
        })),
      ];

      const csv      = generateCSV(reportRows, ['Section', 'Key', 'Value']);
      const filename = `full_report_${new Date().toISOString().slice(0, 10)}.csv`;
      const success  = downloadCSV(csv, filename);

      if (success) {
        Alert.alert('Exported! ✅', `Full financial report saved as ${filename}`);
      } else {
        Alert.alert('Not supported', 'File download is only available on web for now.');
      }
    } catch (err) {
      Alert.alert('Error', 'Could not export full report.');
    }
    setExporting(false);
  }

  const txs     = getTransactions(10000);
  const assets  = getAssets();
  const liabs   = getLiabilities();
  const summary = getNetWorthSummary();

  const EXPORTS = [
    {
      icon:     '📊',
      title:    'Transactions',
      subtitle: `Export all ${txs.length} transactions`,
      detail:   'Date, type, amount, category, note',
      color:    colors.primary,
      onPress:  exportTransactions,
    },
    {
      icon:     '💎',
      title:    'Net Worth',
      subtitle: `${assets.length} assets + ${liabs.length} liabilities`,
      detail:   'All assets, liabilities and net worth summary',
      color:    colors.income,
      onPress:  exportNetWorth,
    },
    {
      icon:     '📋',
      title:    'Full Report',
      subtitle: 'Complete financial snapshot',
      detail:   'Transactions + net worth + summary in one file',
      color:    colors.warning,
      onPress:  exportFullReport,
    },
  ];

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>

      {/* Header */}
      <View style={s.headerCard}>
        <Text style={s.headerIcon}>📤</Text>
        <Text style={s.headerTitle}>Export Your Data</Text>
        <Text style={s.headerSubtitle}>
          Download your financial data as CSV files — open in Excel, Google Sheets or Numbers
        </Text>
      </View>

      {/* Stats */}
      <View style={s.statsRow}>
        <View style={s.statCard}>
          <Text style={s.statValue}>{txs.length}</Text>
          <Text style={s.statLabel}>Transactions</Text>
        </View>
        <View style={s.statCard}>
          <Text style={s.statValue}>{assets.length}</Text>
          <Text style={s.statLabel}>Assets</Text>
        </View>
        <View style={s.statCard}>
          <Text style={[s.statValue, { color: summary.netWorth >= 0 ? colors.income : colors.expense }]}>
            ${Math.abs(summary.netWorth) >= 1000
              ? (summary.netWorth / 1000).toFixed(1) + 'k'
              : summary.netWorth.toFixed(0)}
          </Text>
          <Text style={s.statLabel}>Net Worth</Text>
        </View>
      </View>

      {/* Export options */}
      <Text style={s.sectionTitle}>Choose what to export</Text>
      {EXPORTS.map((exp, i) => (
        <TouchableOpacity
          key={i}
          style={s.exportCard}
          onPress={exp.onPress}
          disabled={exporting}
          activeOpacity={0.8}
        >
          <View style={[s.exportIconBox, { backgroundColor: exp.color + '22' }]}>
            <Text style={s.exportIcon}>{exp.icon}</Text>
          </View>
          <View style={s.exportInfo}>
            <Text style={s.exportTitle}>{exp.title}</Text>
            <Text style={s.exportSubtitle}>{exp.subtitle}</Text>
            <Text style={s.exportDetail}>{exp.detail}</Text>
          </View>
          <Text style={[s.exportArrow, { color: exp.color }]}>↓</Text>
        </TouchableOpacity>
      ))}

      {/* Tips */}
      <Text style={s.sectionTitle}>What to do with your export</Text>
      <View style={s.tipsCard}>
        {[
          { icon: '📊', tip: 'Open in Excel or Google Sheets for custom analysis' },
          { icon: '🏦', tip: 'Share with your accountant or financial advisor' },
          { icon: '💾', tip: 'Keep as a backup of all your financial data' },
          { icon: '📈', tip: 'Use with other finance tools or apps' },
        ].map((t, i) => (
          <View key={i} style={s.tipRow}>
            <Text style={s.tipIcon}>{t.icon}</Text>
            <Text style={s.tipText}>{t.tip}</Text>
          </View>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: colors.bg },
    headerCard:     { backgroundColor: colors.primary, margin: 16, borderRadius: 16, padding: 24, alignItems: 'center' },
    headerIcon:     { fontSize: 40, marginBottom: 10 },
    headerTitle:    { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 8 },
    headerSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, textAlign: 'center', lineHeight: 20 },
    statsRow:       { flexDirection: 'row', paddingHorizontal: 16, gap: 12, marginBottom: 20 },
    statCard:       { flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    statValue:      { fontSize: 22, fontWeight: '800', color: colors.primary, marginBottom: 4 },
    statLabel:      { fontSize: 11, color: colors.muted, textTransform: 'uppercase' },
    sectionTitle:   { fontSize: 15, fontWeight: '700', color: colors.text, paddingHorizontal: 16, marginBottom: 12 },
    exportCard:     { backgroundColor: colors.card, marginHorizontal: 16, marginBottom: 12, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 14 },
    exportIconBox:  { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    exportIcon:     { fontSize: 26 },
    exportInfo:     { flex: 1 },
    exportTitle:    { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 2 },
    exportSubtitle: { fontSize: 13, color: colors.muted, marginBottom: 2 },
    exportDetail:   { fontSize: 11, color: colors.muted },
    exportArrow:    { fontSize: 24, fontWeight: '700' },
    tipsCard:       { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border },
    tipRow:         { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    tipIcon:        { fontSize: 20, width: 28, textAlign: 'center' },
    tipText:        { fontSize: 14, color: colors.text, flex: 1, lineHeight: 20 },
  });
}