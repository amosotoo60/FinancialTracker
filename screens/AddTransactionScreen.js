import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Alert, Platform
} from 'react-native';
import { getCategories, addTransaction } from '../database';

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

export default function AddTransactionScreen({ navigation }) {
  const [type, setType]           = useState('expense');
  const [amount, setAmount]       = useState('');
  const [note, setNote]           = useState('');
  const [date, setDate]           = useState(today());
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState(null);

  useEffect(() => {
    loadCategories();
  }, [type]);

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadCategories() {
    const cats = getCategories(type);
    setCategories(cats);
    setSelectedCat(cats[0]?.id ?? null);
  }

  function handleSave() {
    if (!amount || isNaN(parseFloat(amount))) {
      Alert.alert('Invalid amount', 'Please enter a valid number.');
      return;
    }
    if (!selectedCat) {
      Alert.alert('No category', 'Please select a category.');
      return;
    }
    addTransaction(
      parseFloat(amount),
      type,
      selectedCat,
      note,
      date
    );
    Alert.alert('Saved!', `${type === 'income' ? 'Income' : 'Expense'} of $${parseFloat(amount).toFixed(2)} added.`, [
      { text: 'Add another', onPress: () => { setAmount(''); setNote(''); } },
      { text: 'Go to history', onPress: () => navigation.navigate('Transactions') },
    ]);
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">

      {/* Type toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, type === 'expense' && styles.toggleExpense]}
          onPress={() => setType('expense')}
        >
          <Text style={[styles.toggleText, type === 'expense' && styles.toggleTextActive]}>
            Expense
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, type === 'income' && styles.toggleIncome]}
          onPress={() => setType('income')}
        >
          <Text style={[styles.toggleText, type === 'income' && styles.toggleTextActive]}>
            Income
          </Text>
        </TouchableOpacity>
      </View>

      {/* Amount */}
      <View style={styles.card}>
        <Text style={styles.label}>Amount</Text>
        <View style={styles.amountRow}>
          <Text style={[styles.currency, { color: type === 'income' ? COLORS.income : COLORS.expense }]}>
            $
          </Text>
          <TextInput
            style={[styles.amountInput, { color: type === 'income' ? COLORS.income : COLORS.expense }]}
            placeholder="0.00"
            placeholderTextColor={COLORS.muted}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
      </View>

      {/* Category */}
      <View style={styles.card}>
        <Text style={styles.label}>Category</Text>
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
              <Text style={styles.categoryIcon}>{cat.icon}</Text>
              <Text style={[
                styles.categoryName,
                selectedCat === cat.id && { color: '#fff' }
              ]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Date */}
      <View style={styles.card}>
        <Text style={styles.label}>Date</Text>
        <TextInput
          style={styles.input}
          value={date}
          onChangeText={setDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={COLORS.muted}
        />
      </View>

      {/* Note */}
      <View style={styles.card}>
        <Text style={styles.label}>Note (optional)</Text>
        <TextInput
          style={[styles.input, styles.noteInput]}
          value={note}
          onChangeText={setNote}
          placeholder="Add a note..."
          placeholderTextColor={COLORS.muted}
          multiline
        />
      </View>

      {/* Save button */}
      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: type === 'income' ? COLORS.income : COLORS.expense }]}
        onPress={handleSave}
      >
        <Text style={styles.saveBtnText}>
          Save {type === 'income' ? 'Income' : 'Expense'}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    padding: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  toggleExpense: {
    backgroundColor: COLORS.expense,
  },
  toggleIncome: {
    backgroundColor: COLORS.income,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.muted,
  },
  toggleTextActive: {
    color: '#fff',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currency: {
    fontSize: 32,
    fontWeight: '700',
    marginRight: 4,
  },
  amountInput: {
    fontSize: 40,
    fontWeight: '700',
    flex: 1,
  },
  input: {
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
  },
  noteInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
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
  categoryIcon: {
    fontSize: 14,
  },
  categoryName: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  saveBtn: {
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
});