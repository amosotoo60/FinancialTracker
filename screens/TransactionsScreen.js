import { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert, TextInput
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getTransactions, deleteTransaction } from '../database';
import { useTheme } from '../theme';

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const [transactions, setTransactions] = useState([]);
  const [filter, setFilter]             = useState('all');
  const [search, setSearch]             = useState('');

  useFocusEffect(
    useCallback(() => {
      loadTransactions();
    }, [])
  );

  function loadTransactions() {
    setTransactions(getTransactions(200));
  }

  function handleDelete(id) {
    Alert.alert('Delete transaction', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteTransaction(id); loadTransactions(); } },
    ]);
  }

  const filtered = transactions.filter(t => {
    const matchType   = filter === 'all' || t.type === filter;
    const matchSearch = search.trim() === '' ||
      (t.category_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (t.note || '').toLowerCase().includes(search.toLowerCase()) ||
      t.amount.toString().includes(search) ||
      (t.date || '').includes(search);
    return matchType && matchSearch;
  });

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  const totalIncome   = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalBalance  = filtered.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);

  const s = makeStyles(colors);

  function renderItem({ item }) {
    const isIncome = item.type === 'income';
    return (
      <TouchableOpacity
        style={s.card}
        onLongPress={() => handleDelete(item.id)}
        activeOpacity={0.8}
      >
        <View style={s.cardLeft}>
          <View style={[s.iconCircle, { backgroundColor: (item.color || colors.primary) + '22' }]}>
            <Text style={s.icon}>{item.icon || '📦'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.categoryName}>{item.category_name || 'Uncategorized'}</Text>
            <Text style={s.dateText}>{formatDate(item.date)}</Text>
            {item.note ? <Text style={s.noteText} numberOfLines={1}>{item.note}</Text> : null}
          </View>
        </View>
        <Text style={[s.amount, { color: isIncome ? colors.income : colors.expense }]}>
          {isIncome ? '+' : '-'}${item.amount.toFixed(2)}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={s.container}>

      {/* Search bar */}
      <View style={s.searchBar}>
        <Text style={s.searchIcon}>🔍</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Search by category, note, amount or date..."
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={s.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter tabs */}
      <View style={s.filterRow}>
        {['all', 'income', 'expense'].map(f => (
          <TouchableOpacity
            key={f}
            style={[s.filterBtn, filter === f && { backgroundColor: colors.primary }]}
            onPress={() => setFilter(f)}
          >
            <Text style={[s.filterText, filter === f && s.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Summary row */}
      <View style={s.summaryRow}>
        <View style={s.summaryBox}>
          <Text style={s.summaryLabel}>Income</Text>
          <Text style={[s.summaryAmount, { color: colors.income }]}>
            +${totalIncome.toFixed(2)}
          </Text>
        </View>
        <View style={s.summaryDivider} />
        <View style={s.summaryBox}>
          <Text style={s.summaryLabel}>Expenses</Text>
          <Text style={[s.summaryAmount, { color: colors.expense }]}>
            -${totalExpenses.toFixed(2)}
          </Text>
        </View>
        <View style={s.summaryDivider} />
        <View style={s.summaryBox}>
          <Text style={s.summaryLabel}>Balance</Text>
          <Text style={[s.summaryAmount, { color: colors.primary }]}>
            ${totalBalance.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* Results count */}
      {search.length > 0 && (
        <Text style={s.resultsText}>
          {filtered.length} result{filtered.length !== 1 ? 's' : ''} for "{search}"
        </Text>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyIcon}>{search ? '🔍' : '📭'}</Text>
          <Text style={s.emptyText}>
            {search ? `No results for "${search}"` : 'No transactions yet'}
          </Text>
          <Text style={s.emptySubtext}>
            {search ? 'Try a different search term' : 'Add your first one using the Add tab'}
          </Text>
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

      <Text style={s.hint}>Long press any transaction to delete it</Text>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
      padding: 16,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    searchIcon: { fontSize: 16 },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
    },
    clearBtn: {
      fontSize: 14,
      color: colors.muted,
      paddingHorizontal: 4,
    },
    filterRow: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 4,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterBtn: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      alignItems: 'center',
    },
    filterText: {
      fontSize: 14,
      color: colors.muted,
      fontWeight: '600',
    },
    filterTextActive: { color: '#fff' },
    summaryRow: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    summaryBox:     { flex: 1, alignItems: 'center' },
    summaryDivider: { width: 1, height: 36, backgroundColor: colors.border },
    summaryLabel:   { fontSize: 11, color: colors.muted, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
    summaryAmount:  { fontSize: 14, fontWeight: '700' },
    resultsText: {
      fontSize: 13,
      color: colors.muted,
      marginBottom: 10,
      paddingLeft: 4,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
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
    icon:         { fontSize: 20 },
    categoryName: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 2 },
    dateText:     { fontSize: 12, color: colors.muted },
    noteText:     { fontSize: 12, color: colors.muted, fontStyle: 'italic', marginTop: 2 },
    amount:       { fontSize: 16, fontWeight: '700' },
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: 60,
    },
    emptyIcon:    { fontSize: 48, marginBottom: 12 },
    emptyText:    { fontSize: 18, fontWeight: '600', color: colors.text, marginBottom: 6 },
    emptySubtext: { fontSize: 14, color: colors.muted },
    hint: {
      textAlign: 'center',
      fontSize: 11,
      color: colors.muted,
      paddingVertical: 8,
    },
  });
}