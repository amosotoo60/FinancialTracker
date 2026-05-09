import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Alert, Modal
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  getAssets, addAsset, updateAsset, deleteAsset,
  getLiabilities, addLiability, deleteLiability,
  getNetWorthSummary, saveNetWorthSnapshot, getNetWorthHistory
} from '../database';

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

const ASSET_CATEGORIES = [
  { key: 'cash',        label: 'Cash & Bank',      icon: '💵' },
  { key: 'investment',  label: 'Investments',       icon: '📈' },
  { key: 'real_estate', label: 'Real Estate',       icon: '🏠' },
  { key: 'vehicle',     label: 'Vehicle',           icon: '🚗' },
  { key: 'land',        label: 'Land',              icon: '🌍' },
  { key: 'building',    label: 'Building Project',  icon: '🏗️' },
  { key: 'business',    label: 'Business',          icon: '💼' },
];

export default function NetWorthScreen() {
  const [summary, setSummary]         = useState({ netWorth: 0, totalAssets: 0, totalDebts: 0 });
  const [assets, setAssets]           = useState([]);
  const [liabilities, setLiabilities] = useState([]);
  const [history, setHistory]         = useState([]);
  const [activeTab, setActiveTab]     = useState('overview');
  const [modalType, setModalType]     = useState(null); // 'asset' | 'liability'
  const [form, setForm]               = useState({ name: '', category: 'cash', value: '', note: '' });

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  function loadData() {
    setSummary(getNetWorthSummary());
    setAssets(getAssets());
    setLiabilities(getLiabilities());
    setHistory(getNetWorthHistory());
  }

  function openModal(type) {
    setForm({ name: '', category: 'cash', value: '', note: '' });
    setModalType(type);
  }

  function handleSave() {
    if (!form.name.trim()) {
      Alert.alert('Missing name', 'Please enter a name.');
      return;
    }
    if (!form.value || isNaN(parseFloat(form.value))) {
      Alert.alert('Invalid amount', 'Please enter a valid amount.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    if (modalType === 'asset') {
      addAsset(form.name.trim(), form.category, parseFloat(form.value), today, form.note);
    } else {
      addLiability(form.name.trim(), 'credit_card', parseFloat(form.value), today, form.note);
    }
    saveNetWorthSnapshot();
    setModalType(null);
    loadData();
  }

  function handleDeleteAsset(id) {
    Alert.alert('Delete asset', 'Remove this asset?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteAsset(id); saveNetWorthSnapshot(); loadData(); } },
    ]);
  }

  function handleDeleteLiability(id) {
    Alert.alert('Delete liability', 'Remove this liability?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteLiability(id); saveNetWorthSnapshot(); loadData(); } },
    ]);
  }

  function getCategoryInfo(key) {
    return ASSET_CATEGORIES.find(c => c.key === key) || { icon: '📦', label: key };
  }

  // Group assets by category
  const assetsByCategory = ASSET_CATEGORIES.map(cat => ({
    ...cat,
    items: assets.filter(a => a.category === cat.key),
    total: assets.filter(a => a.category === cat.key).reduce((s, a) => s + a.value, 0),
  })).filter(c => c.items.length > 0);

  const maxHistory = Math.max(...history.map(h => Math.abs(h.total)), 1);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Net worth hero card */}
        <View style={[
          styles.heroCard,
          { backgroundColor: summary.netWorth >= 0 ? COLORS.primary : COLORS.expense }
        ]}>
          <Text style={styles.heroLabel}>Total Net Worth</Text>
          <Text style={styles.heroAmount}>
            ${summary.netWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </Text>
          <View style={styles.heroRow}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Assets</Text>
              <Text style={styles.heroStatValue}>
                ${summary.totalAssets.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Debts</Text>
              <Text style={styles.heroStatValue}>
                ${summary.totalDebts.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabRow}>
          {['overview', 'assets', 'debts', 'history'].map(tab => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Asset Breakdown</Text>
            {assetsByCategory.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>💰</Text>
                <Text style={styles.emptyText}>No assets added yet</Text>
                <Text style={styles.emptySubtext}>Tap "Assets" tab to add your first asset</Text>
              </View>
            ) : (
              <View style={styles.card}>
                {assetsByCategory.map((cat, i) => {
                  const pct = summary.totalAssets > 0 ? (cat.total / summary.totalAssets) * 100 : 0;
                  return (
                    <View key={i} style={styles.overviewRow}>
                      <Text style={styles.overviewIcon}>{cat.icon}</Text>
                      <View style={styles.overviewInfo}>
                        <View style={styles.overviewHeader}>
                          <Text style={styles.overviewLabel}>{cat.label}</Text>
                          <Text style={styles.overviewAmount}>
                            ${cat.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </Text>
                        </View>
                        <View style={styles.barBg}>
                          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: COLORS.primary }]} />
                        </View>
                        <Text style={styles.barPct}>{pct.toFixed(1)}% of assets</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {liabilities.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Liabilities</Text>
                <View style={styles.card}>
                  {liabilities.map((l, i) => (
                    <View key={i} style={styles.overviewRow}>
                      <Text style={styles.overviewIcon}>💳</Text>
                      <View style={styles.overviewInfo}>
                        <View style={styles.overviewHeader}>
                          <Text style={styles.overviewLabel}>{l.name}</Text>
                          <Text style={[styles.overviewAmount, { color: COLORS.expense }]}>
                            -${l.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {/* ASSETS TAB */}
        {activeTab === 'assets' && (
          <View style={styles.tabContent}>
            <TouchableOpacity style={styles.addBtn} onPress={() => openModal('asset')}>
              <Text style={styles.addBtnText}>+ Add Asset</Text>
            </TouchableOpacity>
            {assets.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>🏦</Text>
                <Text style={styles.emptyText}>No assets yet</Text>
                <Text style={styles.emptySubtext}>Add cash, investments, property and more</Text>
              </View>
            ) : (
              assets.map(asset => {
                const cat = getCategoryInfo(asset.category);
                return (
                  <TouchableOpacity
                    key={asset.id}
                    style={styles.itemCard}
                    onLongPress={() => handleDeleteAsset(asset.id)}
                  >
                    <View style={styles.itemLeft}>
                      <View style={[styles.itemIcon, { backgroundColor: COLORS.primary + '22' }]}>
                        <Text style={styles.itemEmoji}>{cat.icon}</Text>
                      </View>
                      <View>
                        <Text style={styles.itemName}>{asset.name}</Text>
                        <Text style={styles.itemCat}>{cat.label}</Text>
                        {asset.note ? <Text style={styles.itemNote}>{asset.note}</Text> : null}
                      </View>
                    </View>
                    <Text style={[styles.itemAmount, { color: COLORS.income }]}>
                      ${asset.value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        {/* DEBTS TAB */}
        {activeTab === 'debts' && (
          <View style={styles.tabContent}>
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: COLORS.expense }]}
              onPress={() => openModal('liability')}
            >
              <Text style={styles.addBtnText}>+ Add Liability</Text>
            </TouchableOpacity>
            {liabilities.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>💳</Text>
                <Text style={styles.emptyText}>No liabilities yet</Text>
                <Text style={styles.emptySubtext}>Add credit card balances and other debts</Text>
              </View>
            ) : (
              liabilities.map(l => (
                <TouchableOpacity
                  key={l.id}
                  style={styles.itemCard}
                  onLongPress={() => handleDeleteLiability(l.id)}
                >
                  <View style={styles.itemLeft}>
                    <View style={[styles.itemIcon, { backgroundColor: COLORS.expense + '22' }]}>
                      <Text style={styles.itemEmoji}>💳</Text>
                    </View>
                    <View>
                      <Text style={styles.itemName}>{l.name}</Text>
                      <Text style={styles.itemCat}>Credit Card</Text>
                      {l.note ? <Text style={styles.itemNote}>{l.note}</Text> : null}
                    </View>
                  </View>
                  <Text style={[styles.itemAmount, { color: COLORS.expense }]}>
                    -${l.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <View style={styles.tabContent}>
            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyIcon}>📅</Text>
                <Text style={styles.emptyText}>No history yet</Text>
                <Text style={styles.emptySubtext}>Snapshots are saved automatically when you add or remove assets</Text>
              </View>
            ) : (
              <>
                {/* Simple history chart */}
                <View style={styles.card}>
                  <Text style={styles.chartTitle}>Net Worth Over Time</Text>
                  <View style={styles.historyChart}>
                    {history.map((h, i) => {
                      const barH = Math.max((Math.abs(h.total) / maxHistory) * 100, 4);
                      const isPositive = h.total >= 0;
                      return (
                        <View key={i} style={styles.historyBarGroup}>
                          <Text style={[styles.historyVal, { color: isPositive ? COLORS.income : COLORS.expense }]}>
                            ${Math.abs(h.total) >= 1000
                              ? (h.total / 1000).toFixed(1) + 'k'
                              : h.total.toFixed(0)}
                          </Text>
                          <View style={[
                            styles.historyBar,
                            { height: barH, backgroundColor: isPositive ? COLORS.primary : COLORS.expense }
                          ]} />
                          <Text style={styles.historyMonth}>
                            {h.month.slice(5)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                {/* History list */}
                <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Monthly Snapshots</Text>
                {[...history].reverse().map((h, i) => (
                  <View key={i} style={styles.historyItem}>
                    <Text style={styles.historyItemMonth}>{h.month}</Text>
                    <View style={styles.historyItemRight}>
                      <Text style={[styles.historyItemTotal, { color: h.total >= 0 ? COLORS.income : COLORS.expense }]}>
                        ${h.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </Text>
                      <Text style={styles.historyItemSub}>
                        Assets ${h.total_assets.toFixed(0)} · Debts ${h.total_debts.toFixed(0)}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Add Asset / Liability Modal */}
      <Modal visible={modalType !== null} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalType === 'asset' ? 'Add Asset' : 'Add Liability'}
            </Text>

            <Text style={styles.modalLabel}>Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder={modalType === 'asset' ? 'e.g. Chase Savings Account' : 'e.g. Visa Credit Card'}
              placeholderTextColor={COLORS.muted}
              value={form.name}
              onChangeText={v => setForm({ ...form, name: v })}
            />

            {modalType === 'asset' && (
              <>
                <Text style={styles.modalLabel}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
                  {ASSET_CATEGORIES.map(cat => (
                    <TouchableOpacity
                      key={cat.key}
                      style={[
                        styles.categoryChip,
                        form.category === cat.key && styles.categoryChipActive
                      ]}
                      onPress={() => setForm({ ...form, category: cat.key })}
                    >
                      <Text style={styles.chipIcon}>{cat.icon}</Text>
                      <Text style={[
                        styles.chipLabel,
                        form.category === cat.key && styles.chipLabelActive
                      ]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <Text style={styles.modalLabel}>
              {modalType === 'asset' ? 'Current Value ($)' : 'Balance Owed ($)'}
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0.00"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
              value={form.value}
              onChangeText={v => setForm({ ...form, value: v })}
            />

            <Text style={styles.modalLabel}>Note (optional)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Add a note..."
              placeholderTextColor={COLORS.muted}
              value={form.note}
              onChangeText={v => setForm({ ...form, note: v })}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalType(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: modalType === 'asset' ? COLORS.primary : COLORS.expense }]}
                onPress={handleSave}
              >
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  heroCard: {
    margin: 16,
    borderRadius: 20,
    padding: 24,
  },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginBottom: 6 },
  heroAmount: { color: '#fff', fontSize: 38, fontWeight: '800', marginBottom: 4 },
  heroRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  heroStat: { flex: 1, alignItems: 'center' },
  heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.3)' },
  heroStatLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginBottom: 4 },
  heroStatValue: { color: '#fff', fontSize: 15, fontWeight: '700' },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 13, color: COLORS.muted, fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  tabContent: { paddingHorizontal: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  overviewIcon: { fontSize: 24, width: 30, textAlign: 'center' },
  overviewInfo: { flex: 1 },
  overviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  overviewLabel: { fontSize: 14, fontWeight: '500', color: COLORS.text },
  overviewAmount: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  barBg: { height: 6, backgroundColor: COLORS.border, borderRadius: 4 },
  barFill: { height: 6, borderRadius: 4 },
  barPct: { fontSize: 11, color: COLORS.muted, marginTop: 3 },
  addBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 14,
  },
  addBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 36,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: { fontSize: 44, marginBottom: 10 },
  emptyText: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  emptySubtext: { fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  itemCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  itemIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  itemEmoji: { fontSize: 20 },
  itemName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  itemCat: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  itemNote: { fontSize: 11, color: COLORS.muted, fontStyle: 'italic', marginTop: 2 },
  itemAmount: { fontSize: 16, fontWeight: '700' },
  chartTitle: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 16 },
  historyChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 140,
  },
  historyBarGroup: { alignItems: 'center', gap: 4, flex: 1 },
  historyVal: { fontSize: 9, fontWeight: '600' },
  historyBar: { width: 24, borderRadius: 4, minHeight: 4 },
  historyMonth: { fontSize: 10, color: COLORS.muted },
  historyItem: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyItemMonth: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  historyItemRight: { alignItems: 'flex-end' },
  historyItemTotal: { fontSize: 16, fontWeight: '700' },
  historyItemSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 20, textAlign: 'center' },
  modalLabel: { fontSize: 13, color: COLORS.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  modalInput: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
    padding: 12, fontSize: 15, color: COLORS.text, marginBottom: 16,
  },
  catScroll: { marginBottom: 16 },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1,
    borderColor: COLORS.border, borderRadius: 20, paddingVertical: 6,
    paddingHorizontal: 12, marginRight: 8, gap: 4,
  },
  categoryChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipIcon: { fontSize: 14 },
  chipLabel: { fontSize: 12, color: COLORS.text, fontWeight: '500' },
  chipLabelActive: { color: '#fff' },
  modalButtons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  cancelBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center',
  },
  cancelText: { fontSize: 15, color: COLORS.muted, fontWeight: '600' },
  saveBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  saveText: { fontSize: 15, color: '#fff', fontWeight: '700' },
});