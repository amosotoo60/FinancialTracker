import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Switch, Alert, Platform
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme';
import { getBudgetsWithSpending, getTotalsByType } from '../database';

// ── Notification helper (web-safe) ───────────────────────────────
async function requestPermissions() {
  if (Platform.OS === 'web') {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    const result = await Notification.requestPermission();
    return result === 'granted';
  }
  try {
    const { default: Notifications } = await import('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch { return false; }
}

function sendWebNotification(title, body) {
  if (Platform.OS === 'web' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body, icon: '💰' });
    return true;
  }
  return false;
}

async function scheduleNativeNotification(title, body, seconds = 5) {
  try {
    const { default: Notifications } = await import('expo-notifications');
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: { seconds },
    });
    return true;
  } catch { return false; }
}

async function sendNotification(title, body) {
  if (Platform.OS === 'web') return sendWebNotification(title, body);
  return scheduleNativeNotification(title, body);
}

const STORAGE_KEY = 'notification_settings';

function loadSettings() {
  try {
    if (Platform.OS === 'web') {
      const data = window.sessionStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    }
  } catch {}
  return null;
}

function saveSettings(settings) {
  try {
    if (Platform.OS === 'web') {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {}
}

const DEFAULT_SETTINGS = {
  enabled:          true,
  budgetAlerts:     true,
  budgetThreshold:  80,
  weeklyReport:     true,
  monthlyReport:    true,
  overspendAlert:   true,
  savingsGoalAlert: true,
  savingsTarget:    20,
};

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const [settings, setSettings]     = useState(DEFAULT_SETTINGS);
  const [hasPermission, setHasPermission] = useState(false);
  const [budgets, setBudgets]       = useState([]);
  const [totals, setTotals]         = useState({ total_income: 0, total_expenses: 0 });
  const [alerts, setAlerts]         = useState([]);

  useFocusEffect(useCallback(() => {
    const saved = loadSettings();
    if (saved) setSettings(saved);
    checkPermissions();
    loadData();
  }, []));

  async function checkPermissions() {
    if (Platform.OS === 'web') {
      setHasPermission('Notification' in window && Notification.permission === 'granted');
    } else {
      try {
        const { default: Notifications } = await import('expo-notifications');
        const { status } = await Notifications.getPermissionsAsync();
        setHasPermission(status === 'granted');
      } catch { setHasPermission(false); }
    }
  }

  function loadData() {
    const b = getBudgetsWithSpending();
    setBudgets(b);
    const t = getTotalsByType();
    setTotals({ total_income: t?.total_income ?? 0, total_expenses: t?.total_expenses ?? 0 });
    generateAlerts(b, t);
  }

  function generateAlerts(b, t) {
    const newAlerts = [];
    const income   = t?.total_income   ?? 0;
    const expenses = t?.total_expenses ?? 0;

    b.forEach(budget => {
      const pct = budget.monthly_limit > 0 ? (budget.spent / budget.monthly_limit) * 100 : 0;
      if (pct >= 100) {
        newAlerts.push({ type: 'danger', icon: '🚨', title: `Over budget: ${budget.name}`, body: `You've exceeded your $${budget.monthly_limit.toFixed(0)} limit by $${(budget.spent - budget.monthly_limit).toFixed(2)}` });
      } else if (pct >= 80) {
        newAlerts.push({ type: 'warning', icon: '⚠️', title: `Budget alert: ${budget.name}`, body: `${pct.toFixed(0)}% of $${budget.monthly_limit.toFixed(0)} budget used ($${budget.spent.toFixed(2)})` });
      }
    });

    if (income > 0 && expenses > income) {
      newAlerts.push({ type: 'danger', icon: '📉', title: 'Spending exceeds income', body: `You're spending $${(expenses - income).toFixed(2)} more than you earn this month` });
    }

    const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
    if (income > 0 && savingsRate < 20 && savingsRate >= 0) {
      newAlerts.push({ type: 'info', icon: '💡', title: 'Low savings rate', body: `You're saving ${savingsRate.toFixed(0)}% this month. Try to reach 20%` });
    }

    if (newAlerts.length === 0) {
      newAlerts.push({ type: 'success', icon: '✅', title: 'All good!', body: 'No budget alerts right now. Keep up the great work!' });
    }

    setAlerts(newAlerts);
  }

  async function handleEnableNotifications() {
    const granted = await requestPermissions();
    setHasPermission(granted);
    if (granted) {
      Alert.alert('Notifications enabled! 🎉', 'You will now receive budget alerts and financial insights.');
      updateSetting('enabled', true);
    } else {
      Alert.alert('Permission denied', 'Please enable notifications in your browser or device settings.');
    }
  }

  function updateSetting(key, value) {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    saveSettings(updated);
  }

  async function testNotification() {
    const granted = await requestPermissions();
    if (!granted) {
      Alert.alert('No permission', 'Please enable notifications first.');
      return;
    }
    const sent = await sendNotification('FinancialTracker 💰', 'Test notification — your budget alerts are working!');
    if (!sent) Alert.alert('Sent!', 'Check your notifications.');
  }

  async function checkAndNotify() {
    if (!hasPermission || !settings.enabled) return;
    for (const alert of alerts) {
      if (alert.type !== 'success') {
        await sendNotification(alert.title, alert.body);
      }
    }
    Alert.alert('Done!', `Sent ${alerts.filter(a => a.type !== 'success').length} notification(s).`);
  }

  const s = makeStyles(colors);

  const ALERT_COLORS = {
    danger:  colors.expense,
    warning: colors.warning,
    info:    colors.primary,
    success: colors.income,
  };

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>

      {/* Permission banner */}
      {!hasPermission && (
        <TouchableOpacity style={s.permissionBanner} onPress={handleEnableNotifications}>
          <Text style={s.permissionIcon}>🔔</Text>
          <View style={s.permissionInfo}>
            <Text style={s.permissionTitle}>Enable Notifications</Text>
            <Text style={s.permissionSubtitle}>Tap to allow budget alerts and financial insights</Text>
          </View>
          <Text style={s.permissionArrow}>→</Text>
        </TouchableOpacity>
      )}

      {hasPermission && (
        <View style={s.permissionGranted}>
          <Text style={s.permissionGrantedText}>🔔 Notifications enabled</Text>
        </View>
      )}

      {/* Current alerts */}
      <Text style={s.sectionTitle}>Current Alerts</Text>
      {alerts.map((alert, i) => (
        <View key={i} style={[s.alertCard, { borderLeftColor: ALERT_COLORS[alert.type] }]}>
          <Text style={s.alertIcon}>{alert.icon}</Text>
          <View style={s.alertInfo}>
            <Text style={[s.alertTitle, { color: ALERT_COLORS[alert.type] }]}>{alert.title}</Text>
            <Text style={s.alertBody}>{alert.body}</Text>
          </View>
        </View>
      ))}

      {/* Send alerts button */}
      {alerts.some(a => a.type !== 'success') && (
        <TouchableOpacity style={[s.sendBtn, { backgroundColor: colors.warning }]} onPress={checkAndNotify}>
          <Text style={s.sendBtnText}>🔔 Send All Alerts Now</Text>
        </TouchableOpacity>
      )}

      {/* Notification settings */}
      <Text style={s.sectionTitle}>Notification Settings</Text>
      <View style={s.card}>
        {[
          { key: 'budgetAlerts',     icon: '🎯', label: 'Budget alerts',       sub: `Alert when spending reaches ${settings.budgetThreshold}% of budget` },
          { key: 'overspendAlert',   icon: '📉', label: 'Overspend alert',     sub: 'Alert when expenses exceed income' },
          { key: 'weeklyReport',     icon: '📅', label: 'Weekly summary',      sub: 'Weekly spending recap every Sunday' },
          { key: 'monthlyReport',    icon: '📊', label: 'Monthly report',      sub: 'Monthly financial summary' },
          { key: 'savingsGoalAlert', icon: '💰', label: 'Savings goal alert',  sub: `Alert when savings rate drops below ${settings.savingsTarget}%` },
        ].map((item, i, arr) => (
          <View key={item.key} style={[s.settingRow, i < arr.length - 1 && s.settingBorder]}>
            <View style={s.settingLeft}>
              <Text style={s.settingIcon}>{item.icon}</Text>
              <View>
                <Text style={s.settingLabel}>{item.label}</Text>
                <Text style={s.settingSub}>{item.sub}</Text>
              </View>
            </View>
            <Switch
              value={settings[item.key]}
              onValueChange={v => updateSetting(item.key, v)}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor='#fff'
              disabled={!settings.enabled}
            />
          </View>
        ))}
      </View>

      {/* Test button */}
      <TouchableOpacity style={[s.testBtn, { borderColor: colors.primary }]} onPress={testNotification}>
        <Text style={[s.testBtnText, { color: colors.primary }]}>🧪 Send Test Notification</Text>
      </TouchableOpacity>

      {/* Budget status */}
      {budgets.length > 0 && (
        <>
          <Text style={s.sectionTitle}>Budget Status</Text>
          <View style={s.card}>
            {budgets.map((b, i) => {
              const pct    = b.monthly_limit > 0 ? (b.spent / b.monthly_limit) * 100 : 0;
              const status = pct >= 100 ? colors.expense : pct >= 80 ? colors.warning : colors.income;
              return (
                <View key={i} style={[s.budgetRow, i < budgets.length - 1 && s.settingBorder]}>
                  <Text style={s.budgetIcon}>{b.icon}</Text>
                  <View style={s.budgetInfo}>
                    <View style={s.budgetHeader}>
                      <Text style={s.budgetName}>{b.name}</Text>
                      <Text style={[s.budgetPct, { color: status }]}>{pct.toFixed(0)}%</Text>
                    </View>
                    <View style={s.barBg}>
                      <View style={[s.barFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: status }]} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container:          { flex: 1, backgroundColor: colors.bg },
    permissionBanner:   { backgroundColor: colors.primary, margin: 16, borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
    permissionIcon:     { fontSize: 28 },
    permissionInfo:     { flex: 1 },
    permissionTitle:    { color: '#fff', fontSize: 16, fontWeight: '700' },
    permissionSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
    permissionArrow:    { color: '#fff', fontSize: 20, fontWeight: '700' },
    permissionGranted:  { backgroundColor: colors.income + '22', marginHorizontal: 16, marginTop: 16, borderRadius: 10, padding: 12, alignItems: 'center' },
    permissionGrantedText: { color: colors.income, fontWeight: '700', fontSize: 14 },
    sectionTitle:       { fontSize: 15, fontWeight: '700', color: colors.text, paddingHorizontal: 16, marginTop: 20, marginBottom: 10 },
    alertCard:          { backgroundColor: colors.card, marginHorizontal: 16, marginBottom: 10, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, flexDirection: 'row', gap: 12 },
    alertIcon:          { fontSize: 24, marginTop: 2 },
    alertInfo:          { flex: 1 },
    alertTitle:         { fontSize: 14, fontWeight: '700', marginBottom: 4 },
    alertBody:          { fontSize: 13, color: colors.muted, lineHeight: 18 },
    sendBtn:            { marginHorizontal: 16, marginBottom: 16, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
    sendBtnText:        { color: '#fff', fontSize: 15, fontWeight: '700' },
    card:               { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
    settingRow:         { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
    settingBorder:      { borderBottomWidth: 1, borderBottomColor: colors.border },
    settingLeft:        { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    settingIcon:        { fontSize: 20, width: 28, textAlign: 'center' },
    settingLabel:       { fontSize: 15, color: colors.text, fontWeight: '500' },
    settingSub:         { fontSize: 12, color: colors.muted, marginTop: 2 },
    testBtn:            { marginHorizontal: 16, marginBottom: 16, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5 },
    testBtnText:        { fontSize: 15, fontWeight: '700' },
    budgetRow:          { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
    budgetIcon:         { fontSize: 22, width: 28, textAlign: 'center' },
    budgetInfo:         { flex: 1 },
    budgetHeader:       { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    budgetName:         { fontSize: 14, fontWeight: '500', color: colors.text },
    budgetPct:          { fontSize: 13, fontWeight: '700' },
    barBg:              { height: 6, backgroundColor: colors.border, borderRadius: 4 },
    barFill:            { height: 6, borderRadius: 4 },
  });
}