import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Alert, Modal, Platform
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme';
import { getCategories, addTransaction } from '../database';

const FREQUENCIES = [
  { key: 'daily',     label: 'Daily',     days: 1   },
  { key: 'weekly',    label: 'Weekly',    days: 7   },
  { key: 'biweekly',  label: 'Bi-weekly', days: 14  },
  { key: 'monthly',   label: 'Monthly',   days: 30  },
  { key: 'quarterly', label: 'Quarterly', days: 90  },
  { key: 'yearly',    label: 'Yearly',    days: 365 },
];

const STORAGE_KEY = 'recurring_transactions';

function loadRecurring() {
  try {
    if (Platform.OS === 'web') {
      const data = window.sessionStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    }
    return [];
  } catch { return []; }
}

function saveRecurring(items) {
  try {
    if (Platform.OS === 'web') {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  } catch {}
}

function checkAndProcess(items) {
  const today = new Date().toISOString().slice(0, 10);
  const updated = items.map(item => {
    if (!item.active) return item;
    const lastRun  = item.lastRun || '';
    const nextRun  = item.nextRun || today;
    if (nextRun <= today && nextRun !== lastRun) {
      addTransaction(item.amount, item.type, item.categoryId, `Auto: ${item.name}`, today);
      const next = new Date();
      const freq = FREQUENCIES.find(f => f.key === item.frequency);
      next.setDate(next.getDate() + (freq?.days || 30));
      return { ...item, lastRun: today, nextRun: next.toISOString().slice(0, 10), runCount: (item.runCount || 0) + 1 };
    }
    return item;
  });
  saveRecurring(updated);
  return updated;
}

export default function RecurringScreen() {
  const { colors } = useTheme();
  const [items, setItems]           = useState([]);
  const [modalVisible, setModal]    = useState(false);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    name: '', amount: '', type: 'expense',
    frequency: 'monthly', categoryId: null, nextRun: new Date().toISOString().slice(0, 10),
  });

  useFocusEffect(useCallback(() => {
    const loaded = loadRecurring();
    const processed = checkAndProcess(loaded);
    setItems(processed);
    setCategories(getCategories());
  }, []));

  function openModal() {
    const cats = getCategories('expense');
    setForm({
      name: '', amount: '', type: 'expense',
      frequency: 'monthly', categoryId: cats[0]?.id || null,
      nextRun: new Date().toISOString().slice(0, 10),
    });
    setModal(true);
  }

  function handleSave() {
    if (!form.name.trim()) { Alert.alert('Missing name', 'Please enter a name.'); return; }
    if (!form.amount || isNaN(parseFloat(form.amount))) { Alert.alert('Invalid amount', 'Please enter a valid amount.'); return; }
    if (!form.categoryId) { Alert.alert('No category', 'Please select a category.'); return; }
    const newItem = {
      id:         Date.now(),
      name:       form.name.trim(),
      amount:     parseFloat(form.amount),
      type:       form.type,
      frequency:  form.frequency,
      categoryId: form.categoryId,
      nextRun:    form.nextRun,
      lastRun:    '',
      active:     true,
      runCount:   0,
      createdAt:  new Date().toISOString().slice(0, 10),
    };
    const updated = [...items, newItem];
    saveRecurring(updated);
    setItems(updated);
    setModal(false);
    Alert.alert('Saved!', `"${newItem.name}" will be added ${form.frequency} starting ${form.nextRun}.`);
  }

  function toggleActive(id) {
    const updated = items.map(i => i.id === id ? { ...i, active: !i.active } : i);
    saveRecurring(updated);
    setItems(updated);
  }

  function handleDelete(id) {
    Alert.alert('Delete recurring', 'Remove this recurring transaction?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        const updated = items.filter(i => i.id !== id);
        saveRecurring(updated);
        setItems(updated);
      }},
    ]);
  }

  function runNow(item) {
    const today = new Date().toISOString().slice(0, 10);
    addTransaction(item.amount, item.type, item.categoryId, `Manual: ${item.name}`, today);
    const freq = FREQUENCIES.find(f => f.key === item.frequency);
    const next = new Date();
    next.setDate(next.getDate() + (freq?.days || 30));
    const updated = items.map(i => i.id === item.id
      ? { ...i, lastRun: today, nextRun: next.toISOString().slice(0, 10), runCount: (i.runCount || 0) + 1 }
      : i
    );
    saveRecurring(updated);
    setItems(updated);
    Alert.alert('Done!', `$${item.amount.toFixed(2)} added to your transactions.`);
  }

  function getCatInfo(categoryId) {
    return categories.find(c => c.id === categoryId) || { icon: '📦', name: 'Other', color: '#999' };
  }

  const s = makeStyles(colors);
  const activeItems   = items.filter(i => i.active);
  const inactiveItems = items.filter(i => !i.active);

  return (
    <View style={s.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Summary */}
        <View style={s.summaryCard}>
          <View style={s.summaryRow}>
            <View style={s.summaryStat}>
              <Text style={s.summaryValue}>{activeItems.length}</Text>
              <Text style={s.summaryLabel}>Active</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryStat}>
              <Text style={s.summaryValue}>
                ${activeItems.filter(i => i.type === 'income').reduce((s, i) => s + i.amount, 0).toFixed(0)}
              </Text>
              <Text style={s.summaryLabel}>Monthly income</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryStat}>
              <Text style={s.summaryValue}>
                ${activeItems.filter(i => i.type === 'expense').reduce((s, i) => s + i.amount, 0).toFixed(0)}
              </Text>
              <Text style={s.summaryLabel}>Monthly bills</Text>
            </View>
          </View>
        </View>

        {/* Active items */}
        {items.length === 0 ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyIcon}>🔄</Text>
            <Text style={s.emptyTitle}>No recurring transactions</Text>
            <Text style={s.emptySubtext}>Add salary, rent, subscriptions and more</Text>
          </View>
        ) : (
          <>
            {activeItems.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Active</Text>
                {activeItems.map(item => {
                  const cat  = getCatInfo(item.categoryId);
                  const freq = FREQUENCIES.find(f => f.key === item.frequency);
                  return (
                    <View key={item.id} style={s.itemCard}>
                      <View style={s.itemHeader}>
                        <View style={s.itemLeft}>
                          <View style={[s.itemIcon, { backgroundColor: (cat.color || colors.primary) + '22' }]}>
                            <Text style={s.itemEmoji}>{cat.icon}</Text>
                          </View>
                          <View>
                            <Text style={s.itemName}>{item.name}</Text>
                            <Text style={s.itemMeta}>{freq?.label} · {cat.name}</Text>
                            <Text style={s.itemNext}>Next: {item.nextRun}</Text>
                          </View>
                        </View>
                        <Text style={[s.itemAmount, { color: item.type === 'income' ? colors.income : colors.expense }]}>
                          {item.type === 'income' ? '+' : '-'}${item.amount.toFixed(2)}
                        </Text>
                      </View>
                      <View style={s.itemActions}>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.primary + '22' }]} onPress={() => runNow(item)}>
                          <Text style={[s.actionText, { color: colors.primary }]}>▶ Run now</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.warning + '22' }]} onPress={() => toggleActive(item.id)}>
                          <Text style={[s.actionText, { color: colors.warning }]}>⏸ Pause</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.expense + '22' }]} onPress={() => handleDelete(item.id)}>
                          <Text style={[s.actionText, { color: colors.expense }]}>🗑 Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </>
            )}

            {inactiveItems.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Paused</Text>
                {inactiveItems.map(item => {
                  const cat  = getCatInfo(item.categoryId);
                  const freq = FREQUENCIES.find(f => f.key === item.frequency);
                  return (
                    <View key={item.id} style={[s.itemCard, { opacity: 0.6 }]}>
                      <View style={s.itemHeader}>
                        <View style={s.itemLeft}>
                          <View style={[s.itemIcon, { backgroundColor: colors.muted + '22' }]}>
                            <Text style={s.itemEmoji}>{cat.icon}</Text>
                          </View>
                          <View>
                            <Text style={s.itemName}>{item.name}</Text>
                            <Text style={s.itemMeta}>{freq?.label} · Paused</Text>
                          </View>
                        </View>
                        <Text style={[s.itemAmount, { color: colors.muted }]}>
                          ${item.amount.toFixed(2)}
                        </Text>
                      </View>
                      <View style={s.itemActions}>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.income + '22' }]} onPress={() => toggleActive(item.id)}>
                          <Text style={[s.actionText, { color: colors.income }]}>▶ Resume</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.expense + '22' }]} onPress={() => handleDelete(item.id)}>
                          <Text style={[s.actionText, { color: colors.expense }]}>🗑 Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={openModal}>
        <Text style={s.fabText}>+ Add Recurring</Text>
      </TouchableOpacity>

      {/* Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView>
            <View style={s.modalCard}>
              <Text style={s.modalTitle}>Add Recurring Transaction</Text>

              {/* Type toggle */}
              <View style={s.typeRow}>
                {['expense', 'income'].map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[s.typeBtn, form.type === t && {
                      backgroundColor: t === 'income' ? colors.income : colors.expense
                    }]}
                    onPress={() => {
                      const cats = getCategories(t);
                      setForm({ ...form, type: t, categoryId: cats[0]?.id || null });
                    }}
                  >
                    <Text style={[s.typeBtnText, form.type === t && { color: '#fff' }]}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.modalLabel}>Name</Text>
              <TextInput
                style={s.modalInput}
                placeholder="e.g. Monthly Salary, Netflix, Rent"
                placeholderTextColor={colors.muted}
                value={form.name}
                onChangeText={v => setForm({ ...form, name: v })}
              />

              <Text style={s.modalLabel}>Amount ($)</Text>
              <TextInput
                style={s.modalInput}
                placeholder="0.00"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                value={form.amount}
                onChangeText={v => setForm({ ...form, amount: v })}
              />

              <Text style={s.modalLabel}>Frequency</Text>
              <View style={s.freqGrid}>
                {FREQUENCIES.map(f => (
                  <TouchableOpacity
                    key={f.key}
                    style={[s.freqChip, form.frequency === f.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    onPress={() => setForm({ ...form, frequency: f.key })}
                  >
                    <Text style={[s.freqText, form.frequency === f.key && { color: '#fff' }]}>{f.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.modalLabel}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.catScroll}>
                {getCategories(form.type).map(cat => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[s.catChip, form.categoryId === cat.id && { backgroundColor: cat.color, borderColor: cat.color }]}
                    onPress={() => setForm({ ...form, categoryId: cat.id })}
                  >
                    <Text>{cat.icon}</Text>
                    <Text style={[s.catText, form.categoryId === cat.id && { color: '#fff' }]}>{cat.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={s.modalLabel}>Start Date</Text>
              <TextInput
                style={s.modalInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.muted}
                value={form.nextRun}
                onChangeText={v => setForm({ ...form, nextRun: v })}
              />

              <View style={s.modalButtons}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModal(false)}>
                  <Text style={s.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSave}>
                  <Text style={s.saveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: colors.bg },
    summaryCard:    { backgroundColor: colors.primary, margin: 16, borderRadius: 16, padding: 20 },
    summaryRow:     { flexDirection: 'row', alignItems: 'center' },
    summaryStat:    { flex: 1, alignItems: 'center' },
    summaryDivider: { width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.3)' },
    summaryValue:   { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 4 },
    summaryLabel:   { color: 'rgba(255,255,255,0.75)', fontSize: 11, textAlign: 'center' },
    emptyCard:      { margin: 16, backgroundColor: colors.card, borderRadius: 16, padding: 40, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    emptyIcon:      { fontSize: 48, marginBottom: 12 },
    emptyTitle:     { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 8 },
    emptySubtext:   { fontSize: 14, color: colors.muted, textAlign: 'center' },
    sectionTitle:   { fontSize: 15, fontWeight: '700', color: colors.text, paddingHorizontal: 16, marginBottom: 8, marginTop: 4 },
    itemCard:       { backgroundColor: colors.card, marginHorizontal: 16, marginBottom: 12, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
    itemHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    itemLeft:       { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    itemIcon:       { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    itemEmoji:      { fontSize: 20 },
    itemName:       { fontSize: 15, fontWeight: '600', color: colors.text },
    itemMeta:       { fontSize: 12, color: colors.muted, marginTop: 2 },
    itemNext:       { fontSize: 11, color: colors.primary, marginTop: 2 },
    itemAmount:     { fontSize: 16, fontWeight: '700' },
    itemActions:    { flexDirection: 'row', gap: 8 },
    actionBtn:      { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
    actionText:     { fontSize: 12, fontWeight: '600' },
    fab:            { position: 'absolute', bottom: 24, alignSelf: 'center', backgroundColor: colors.primary, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 30 },
    fabText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
    modalOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalCard:      { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
    modalTitle:     { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 20, textAlign: 'center' },
    modalLabel:     { fontSize: 13, color: colors.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
    modalInput:     { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 15, color: colors.text, marginBottom: 12 },
    typeRow:        { flexDirection: 'row', gap: 10, marginBottom: 16 },
    typeBtn:        { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
    typeBtnText:    { fontSize: 14, fontWeight: '600', color: colors.muted },
    freqGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    freqChip:       { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
    freqText:       { fontSize: 13, color: colors.text, fontWeight: '500' },
    catScroll:      { marginBottom: 16 },
    catChip:        { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, marginRight: 8 },
    catText:        { fontSize: 12, color: colors.text },
    modalButtons:   { flexDirection: 'row', gap: 12, marginTop: 8 },
    cancelBtn:      { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
    cancelText:     { fontSize: 15, color: colors.muted, fontWeight: '600' },
    saveBtn:        { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    saveText:       { fontSize: 15, color: '#fff', fontWeight: '700' },
  });
}