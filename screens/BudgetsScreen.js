import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Alert, Modal
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getCategories, getBudgetsWithSpending, setBudget } from '../database';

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

export default function BudgetsScreen() {
  const [budgets, setBudgets]       = useState([]);
  const [categories, setCategories] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCat, setSelectedCat]   = useState(null);
  const [limitInput, setLimitInput]     = useState('');

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  function loadData() {
    setBudgets(getBudgetsWithSpending());
    setCategories(getCategories('expense'));
  }

  function openAddBudget() {
    setSelectedCat(null);
    setLimitInput('');
    setModalVisible(true);
  }

  function handleSaveBudget() {
    if (!selectedCat) {
      Alert.alert('Select a category', 'Please choose a category for this budget.');
      return;
    }
    if (!limitInput || isNaN(parseFloat(limitInput))) {
      Alert.alert('Invalid amount', 'Please enter a valid budget limit.');
      return;
    }
    setBudget(selectedCat, parseFloat(limitInput));
    setModalVisible(false);
    loadData();
  }

  function getBudgetStatus(spent, limit) {
    const pct = spent / limit;
    if (pct >= 1)   return { color: COLORS.expense, label: 'Over budget!', pct: 1 };
    if (pct >= 0.8) return { color: COLORS.warning, label: 'Almost there', pct };
    return { color: COLORS.income, label: 'On track', pct };
  }

  const totalBudgeted = budgets.reduce((s, b) => s + b.monthly_limit, 0);
  const totalSpent    = budgets.reduce((s, b) => s + b.spent, 0);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Summary card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>This Month</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>Budgeted</Text>
              <Text style={styles.summaryAmount}>${totalBudgeted.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>Spent</Text>
              <Text style={[styles.summaryAmount, { color: COLORS.expense }]}>
                ${totalSpent.toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>Remaining</Text>
              <Text style={[styles.summaryAmount, { color: COLORS.income }]}>
                ${Math.max(0, totalBudgeted - totalSpent).toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* Budget list */}
        {budgets.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🎯</Text>
            <Text style={styles.emptyTitle}>No budgets yet</Text>
            <Text style={styles.emptySubtext}>
              Set spending limits for your categories to stay on track
            </Text>
          </View>
        ) : (
          budgets.map(b => {
            const status = getBudgetStatus(b.spent, b.monthly_limit);
            const pctDisplay = Math.round(status.pct * 100);
            return (
              <View key={b.id} style={styles.budgetCard}>
                <View style={styles.budgetHeader}>
                  <View style={styles.budgetLeft}>
                    <View style={[styles.iconCircle, { backgroundColor: b.color + '22' }]}>
                      <Text style={styles.budgetIcon}>{b.icon}</Text>
                    </View>
                    <View>
                      <Text style={styles.budgetName}>{b.name}</Text>
                      <Text style={[styles.budgetStatus, { color: status.color }]}>
                        {status.label}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.budgetRight}>
                    <Text style={styles.budgetSpent}>${b.spent.toFixed(2)}</Text>
                    <Text style={styles.budgetOf}>of ${b.monthly_limit.toFixed(2)}</Text>
                  </View>
                </View>

                {/* Progress bar */}
                <View style={styles.barBg}>
                  <View style={[
                    styles.barFill,
                    { width: `${pctDisplay}%`, backgroundColor: status.color }
                  ]} />
                </View>
                <Text style={styles.barPct}>{pctDisplay}% used</Text>
              </View>
            );
          })
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Add budget button */}
      <TouchableOpacity style={styles.fab} onPress={openAddBudget}>
        <Text style={styles.fabText}>+ Set Budget</Text>
      </TouchableOpacity>

      {/* Add budget modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Budget</Text>

            <Text style={styles.modalLabel}>Category</Text>
            <ScrollView style={styles.catScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.categoryGrid}>
                {categories.map(cat => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      selectedCat === cat.id && { backgroundColor: cat.color, borderColor: cat.color }
                    ]}
                    onPress={() => setSelectedCat(cat.id)}
                  >
                    <Text style={styles.catIcon}>{cat.icon}</Text>
                    <Text style={[
                      styles.catName,
                      selectedCat === cat.id && { color: '#fff' }
                    ]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={styles.modalLabel}>Monthly Limit ($)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 500.00"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
              value={limitInput}
              onChangeText={setLimitInput}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveBudget}>
                <Text style={styles.saveText}>Save Budget</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  summaryCard: {
    backgroundColor: COLORS.primary,
    margin: 16,
    borderRadius: 16,
    padding: 20,
  },
  summaryTitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginBottom: 14,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  summaryAmount: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  emptyCard: {
    margin: 16,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  emptySubtext: { fontSize: 14, color: COLORS.muted, textAlign: 'center', lineHeight: 20 },
  budgetCard: {
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  budgetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetIcon: { fontSize: 20 },
  budgetName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  budgetStatus: { fontSize: 12, marginTop: 2, fontWeight: '500' },
  budgetRight: { alignItems: 'flex-end' },
  budgetSpent: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  budgetOf: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  barBg: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    marginBottom: 6,
  },
  barFill: {
    height: 8,
    borderRadius: 4,
    maxWidth: '100%',
  },
  barPct: { fontSize: 11, color: COLORS.muted, textAlign: 'right' },
  fab: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  modalLabel: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  catScroll: { maxHeight: 160, marginBottom: 16 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 4,
  },
  catIcon: { fontSize: 14 },
  catName: { fontSize: 13, color: COLORS.text, fontWeight: '500' },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 20,
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  cancelText: { fontSize: 15, color: COLORS.muted, fontWeight: '600' },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  saveText: { fontSize: 15, color: '#fff', fontWeight: '700' },
});