import { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getTransactions, deleteTransaction } from '../database';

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

export default function TransactionsScreen() {
  const [transactions, setTransactions] = useState([]);
  const [filter, setFilter] = useState('all');

  useFocusEffect(
    useCallback(() => {
      loadTransactions();
    }, [])
  );

  function loadTransactions() {
    const data = getTransactions(100);
    setTransactions(data);
  }

  function handleDelete(id) {
    Alert.alert(
      'Delete transaction',
      'Are you sure you want to delete this?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteTransaction(id);
            loadTransactions();
          },
        },
      ]
    );
  }

  const filtered = transactions.filter(t => {
    if (filter === 'all') return true;
    return t.type === filter;
  });

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function renderItem({ item }) {
    const isIncome = item.type === 'income';
    return (
      <TouchableOpacity
        style={styles.card}
        onLongPress={() => handleDelete(item.id)}
        activeOpacity={0.8}
      >
        <View style={styles.cardLeft}>
          <View style={[styles.iconCircle, { backgroundColor: item.color + '22' }]}>
            <Text style={styles.icon}>{item.icon || '📦'}</Text>
          </View>
          <View>
            <Text style={styles.categoryName}>{item.category_name || 'Uncategorized'}</Text>
            <Text style={styles.dateText}>{formatDate(item.date)}</Text>
            {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}
          </View>
        </View>
        <Text style={[styles.amount, { color: isIncome ? COLORS.income : COLORS.expense }]}>
          {isIncome ? '+' : '-'}${item.amount.toFixed(2)}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {['all', 'income', 'expense'].map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Summary row */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Income</Text>
          <Text style={[styles.summaryAmount, { color: COLORS.income }]}>
            +${filtered
              .filter(t => t.type === 'income')
              .reduce((s, t) => s + t.amount, 0)
              .toFixed(2)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Expenses</Text>
          <Text style={[styles.summaryAmount, { color: COLORS.expense }]}>
            -${filtered
              .filter(t => t.type === 'expense')
              .reduce((s, t) => s + t.amount, 0)
              .toFixed(2)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={[styles.summaryAmount, { color: COLORS.primary }]}>
            ${filtered
              .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
              .toFixed(2)}
          </Text>
        </View>
      </View>

      {/* List */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyText}>No transactions yet</Text>
          <Text style={styles.emptySubtext}>Add your first one using the Add tab</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      <Text style={styles.hint}>Long press any transaction to delete it</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    padding: 16,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterBtnActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 14,
    color: COLORS.muted,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#fff',
  },
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  summaryBox: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: COLORS.border,
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  card: {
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
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 2,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  noteText: {
    fontSize: 12,
    color: COLORS.muted,
    fontStyle: 'italic',
    marginTop: 2,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.muted,
  },
  hint: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.muted,
    paddingVertical: 8,
  },
});