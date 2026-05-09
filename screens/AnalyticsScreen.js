import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Dimensions
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getTransactions, getSpendingByCategory, getTotalsByType } from '../database';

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

const SCREEN_WIDTH = Dimensions.get('window').width;
const BAR_WIDTH    = SCREEN_WIDTH - 64;

export default function AnalyticsScreen() {
  const [period, setPeriod]           = useState('month');
  const [transactions, setTransactions] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [totals, setTotals]           = useState({ total_income: 0, total_expenses: 0 });
  const [monthlyData, setMonthlyData] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  function loadData() {
    const txs = getTransactions(200);
    setTransactions(txs);
    setCategoryData(getSpendingByCategory());
    const t = getTotalsByType();
    setTotals({ total_income: t?.total_income ?? 0, total_expenses: t?.total_expenses ?? 0 });
    setMonthlyData(buildMonthlyData(txs));
  }

  function buildMonthlyData(txs) {
    const map = {};
    txs.forEach(t => {
      const month = t.date.slice(0, 7);
      if (!map[month]) map[month] = { month, income: 0, expense: 0 };
      if (t.type === 'income')  map[month].income  += t.amount;
      if (t.type === 'expense') map[month].expense += t.amount;
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }

  function formatMonth(m) {
    const [year, month] = m.split('-');
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return names[parseInt(month) - 1];
  }

  const savingsRate = totals.total_income > 0
    ? Math.round(((totals.total_income - totals.total_expenses) / totals.total_income) * 100)
    : 0;

  const maxMonthly = Math.max(...monthlyData.map(m => Math.max(m.income, m.expense)), 1);
  const totalSpending = categoryData.reduce((s, c) => s + c.total, 0);

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

      {/* Key metrics */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { backgroundColor: COLORS.primary }]}>
          <Text style={styles.metricLabel}>Savings Rate</Text>
          <Text style={styles.metricValue}>{savingsRate}%</Text>
          <Text style={styles.metricSub}>this month</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: COLORS.income }]}>
          <Text style={styles.metricLabel}>Income</Text>
          <Text style={styles.metricValue}>${(totals.total_income ?? 0).toFixed(0)}</Text>
          <Text style={styles.metricSub}>this month</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: COLORS.expense }]}>
          <Text style={styles.metricLabel}>Expenses</Text>
          <Text style={styles.metricValue}>${(totals.total_expenses ?? 0).toFixed(0)}</Text>
          <Text style={styles.metricSub}>this month</Text>
        </View>
      </View>

      {/* Monthly bar chart */}
      {monthlyData.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Monthly Overview</Text>
          <View style={styles.card}>
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: COLORS.income }]} />
                <Text style={styles.legendText}>Income</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: COLORS.expense }]} />
                <Text style={styles.legendText}>Expenses</Text>
              </View>
            </View>

            <View style={styles.chartArea}>
              {monthlyData.map((m, i) => {
                const incomeH  = Math.max((m.income  / maxMonthly) * 120, 2);
                const expenseH = Math.max((m.expense / maxMonthly) * 120, 2);
                return (
                  <View key={i} style={styles.barGroup}>
                    <View style={styles.bars}>
                      <View style={[styles.bar, { height: incomeH,  backgroundColor: COLORS.income }]} />
                      <View style={[styles.bar, { height: expenseH, backgroundColor: COLORS.expense }]} />
                    </View>
                    <Text style={styles.barLabel}>{formatMonth(m.month)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* Spending by category */}
      {categoryData.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spending Breakdown</Text>
          <View style={styles.card}>
            {categoryData.map((cat, i) => {
              const pct = totalSpending > 0 ? (cat.total / totalSpending) * 100 : 0;
              return (
                <View key={i} style={styles.catRow}>
                  <Text style={styles.catIcon}>{cat.icon}</Text>
                  <View style={styles.catInfo}>
                    <View style={styles.catHeader}>
                      <Text style={styles.catName}>{cat.name}</Text>
                      <View style={styles.catAmounts}>
                        <Text style={styles.catPct}>{pct.toFixed(1)}%</Text>
                        <Text style={styles.catAmount}>${cat.total.toFixed(2)}</Text>
                      </View>
                    </View>
                    <View style={styles.barBg}>
                      <View style={[
                        styles.barFill,
                        { width: `${pct}%`, backgroundColor: cat.color || COLORS.primary }
                      ]} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Spending insights */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Insights</Text>
        <View style={styles.card}>

          {savingsRate >= 20 && (
            <View style={styles.insightRow}>
              <Text style={styles.insightIcon}>🌟</Text>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>Great savings rate!</Text>
                <Text style={styles.insightDesc}>
                  You're saving {savingsRate}% of your income. Keep it up!
                </Text>
              </View>
            </View>
          )}

          {savingsRate < 20 && savingsRate >= 0 && totals.total_income > 0 && (
            <View style={styles.insightRow}>
              <Text style={styles.insightIcon}>💡</Text>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>Savings tip</Text>
                <Text style={styles.insightDesc}>
                  Try to save at least 20% of income. You're at {savingsRate}% this month.
                </Text>
              </View>
            </View>
          )}

          {categoryData[0] && (
            <View style={styles.insightRow}>
              <Text style={styles.insightIcon}>📊</Text>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>Top spending category</Text>
                <Text style={styles.insightDesc}>
                  {categoryData[0].icon} {categoryData[0].name} takes up{' '}
                  {totalSpending > 0
                    ? ((categoryData[0].total / totalSpending) * 100).toFixed(1)
                    : 0}% of your spending (${categoryData[0].total.toFixed(2)})
                </Text>
              </View>
            </View>
          )}

          {totals.total_expenses > totals.total_income && totals.total_income > 0 && (
            <View style={styles.insightRow}>
              <Text style={styles.insightIcon}>⚠️</Text>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>Spending exceeds income</Text>
                <Text style={styles.insightDesc}>
                  You're spending ${(totals.total_expenses - totals.total_income).toFixed(2)} more than you earn this month.
                </Text>
              </View>
            </View>
          )}

          {transactions.length === 0 && (
            <View style={styles.insightRow}>
              <Text style={styles.insightIcon}>📝</Text>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>No data yet</Text>
                <Text style={styles.insightDesc}>
                  Add some transactions to see your spending insights here.
                </Text>
              </View>
            </View>
          )}
        </View>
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
  metricsRow: {
    flexDirection: 'row',
    padding: 16,
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  metricLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  metricValue: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 2,
  },
  metricSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  legend: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 140,
    paddingTop: 10,
  },
  barGroup: {
    alignItems: 'center',
    gap: 6,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  bar: {
    width: 14,
    borderRadius: 4,
    minHeight: 2,
  },
  barLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  catIcon: { fontSize: 22, width: 28, textAlign: 'center' },
  catInfo: { flex: 1 },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  catName: { fontSize: 14, fontWeight: '500', color: COLORS.text },
  catAmounts: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  catPct: { fontSize: 12, color: COLORS.muted },
  catAmount: { fontSize: 13, fontWeight: '700', color: COLORS.expense },
  barBg: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 4,
  },
  barFill: {
    height: 6,
    borderRadius: 4,
  },
  insightRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  insightIcon: { fontSize: 24, marginTop: 2 },
  insightInfo: { flex: 1 },
  insightTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 3,
  },
  insightDesc: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 18,
  },
});