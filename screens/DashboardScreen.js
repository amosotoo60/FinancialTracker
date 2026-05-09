import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, RefreshControl
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getTotalsByType, getTransactions, getSpendingByCategory } from '../database';

const COLORS = {
  primary: '#6C63FF',
  income:  '#4CAF50',
  expense: '#F44336',
  bg:      '#f9f9f9',
  card:    '#ffffff',
  border:  '#eeeeee',
  text:    '#1a1a2e',
  muted:   '#888888',
};

export default function DashboardScreen({ navigation }) {
  const [totals, setTotals]               = useState({ total_income: 0, total_expenses: 0 });
  const [recent, setRecent]               = useState([]);
  const [topCategories, setTopCategories] = useState([]);
  const [refreshing, setRefreshing]       = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  function loadData() {
    const t = getTotalsByType();
    setTotals({
      total_income:   t?.total_income   ?? 0,
      total_expenses: t?.total_expenses ?? 0,
    });
    setRecent(getTransactions(5));
    setTopCategories(getSpendingByCategory().slice(0, 4));
  }

  function onRefresh() {
    setRefreshing(true);
    loadData();
    setRefreshing(false);
  }

  const balance = (totals.total_income ?? 0) - (totals.total_expenses ?? 0);

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Balance card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Current Balance</Text>
        <Text style={[styles.balanceAmount, { color: balance >= 0 ? '#fff' : '#FFD700' }]}>
          ${balance.toFixed(2)}
        </Text>
        <Text style={styles.balanceSub}>This month</Text>

        <View style={styles.balanceRow}>
          <View style={styles.balanceStat}>
            <Text style={styles.balanceStatLabel}>↑ Income</Text>
            <Text style={styles.balanceStatAmount}>
              ${(totals.total_income ?? 0).toFixed(2)}
            </Text>
          </View>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceStat}>
            <Text style={styles.balanceStatLabel}>↓ Expenses</Text>
            <Text style={styles.balanceStatAmount}>
              ${(totals.total_expenses ?? 0).toFixed(2)}
            </Text>
          </View>
        </View>
      </View>

      {/* Quick actions */}
      <View style={styles.quickRow}>
        <TouchableOpacity
          style={[styles.quickBtn, { backgroundColor: COLORS.income }]}
          onPress={() => navigation.navigate('Add')}
        >
          <Text style={styles.quickIcon}>+</Text>
          <Text style={styles.quickText}>Add Income</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickBtn, { backgroundColor: COLORS.expense }]}
          onPress={() => navigation.navigate('Add')}
        >
          <Text style={styles.quickIcon}>−</Text>
          <Text style={styles.quickText}>Add Expense</Text>
        </TouchableOpacity>
      </View>

      {/* Top spending categories */}
      {topCategories.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top Spending This Month</Text>
          <View style={styles.card}>
            {topCategories.map((cat, i) => {
              const maxVal = topCategories[0]?.total ?? 1;
              const pct    = (cat.total / maxVal) * 100;
              return (
                <View key={i} style={styles.catRow}>
                  <Text style={styles.catIcon}>{cat.icon}</Text>
                  <View style={styles.catInfo}>
                    <View style={styles.catLabelRow}>
                      <Text style={styles.catName}>{cat.name}</Text>
                      <Text style={[styles.catAmount, { color: COLORS.expense }]}>
                        ${cat.total.toFixed(2)}
                      </Text>
                    </View>
                    <View style={styles.barBg}>
                      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: cat.color }]} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Recent transactions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {recent.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>💸</Text>
            <Text style={styles.emptyText}>No transactions yet</Text>
            <TouchableOpacity
              style={styles.addFirstBtn}
              onPress={() => navigation.navigate('Add')}
            >
              <Text style={styles.addFirstText}>Add your first transaction</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            {recent.map((item, i) => (
              <View key={item.id}>
                <View style={styles.txRow}>
                  <View style={[styles.txIcon, { backgroundColor: (item.color || '#6C63FF') + '22' }]}>
                    <Text style={styles.txEmoji}>{item.icon || '📦'}</Text>
                  </View>
                  <View style={styles.txInfo}>
                    <Text style={styles.txCategory}>{item.category_name || 'Uncategorized'}</Text>
                    <Text style={styles.txDate}>{formatDate(item.date)}</Text>
                  </View>
                  <Text style={[
                    styles.txAmount,
                    { color: item.type === 'income' ? COLORS.income : COLORS.expense }
                  ]}>
                    {item.type === 'income' ? '+' : '-'}${item.amount.toFixed(2)}
                  </Text>
                </View>
                {i < recent.length - 1 && <View style={styles.divider} />}
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  balanceCard: {
    backgroundColor: COLORS.primary,
    margin: 16,
    borderRadius: 20,
    padding: 24,
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginBottom: 6,
  },
  balanceAmount: {
    fontSize: 42,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 2,
  },
  balanceSub: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginBottom: 20,
  },
  balanceRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    padding: 14,
  },
  balanceStat: {
    flex: 1,
    alignItems: 'center',
  },
  balanceDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  balanceStatLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    marginBottom: 4,
  },
  balanceStatAmount: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
  },
  quickBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  quickIcon: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  quickText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  seeAll: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    marginBottom: 10,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  catIcon: {
    fontSize: 22,
    width: 30,
    textAlign: 'center',
  },
  catInfo: {
    flex: 1,
  },
  catLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  catName: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
  },
  barBg: {
    height: 5,
    backgroundColor: COLORS.border,
    borderRadius: 4,
  },
  barFill: {
    height: 5,
    borderRadius: 4,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txEmoji: {
    fontSize: 18,
  },
  txInfo: {
    flex: 1,
  },
  txCategory: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  txDate: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.muted,
    marginBottom: 14,
  },
  addFirstBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  addFirstText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
});