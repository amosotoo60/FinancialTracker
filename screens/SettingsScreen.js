import { View, Text, TouchableOpacity, Switch, ScrollView, StyleSheet } from 'react-native';
import { useTheme } from '../theme';

export default function SettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();

  const s = makeStyles(colors);

  return (
    <ScrollView style={s.container}>

      {/* Profile section */}
      <View style={s.profileCard}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>💰</Text>
        </View>
        <Text style={s.profileName}>FinancialTracker</Text>
        <Text style={s.profileSub}>Your personal finance companion</Text>
      </View>

      {/* Appearance */}
      <Text style={s.sectionTitle}>Appearance</Text>
      <View style={s.card}>
        <View style={s.row}>
          <View style={s.rowLeft}>
            <Text style={s.rowIcon}>🌙</Text>
            <View>
              <Text style={s.rowLabel}>Dark Mode</Text>
              <Text style={s.rowSub}>Switch between light and dark theme</Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={isDark ? '#fff' : '#fff'}
          />
        </View>
      </View>

      {/* About */}
      <Text style={s.sectionTitle}>About</Text>
      <View style={s.card}>
        {[
          { icon: '📱', label: 'Version',     value: '1.0.0' },
          { icon: '👨‍💻', label: 'Built with',  value: 'React Native + Expo' },
          { icon: '🗄️', label: 'Storage',     value: 'SQLite (local)' },
          { icon: '🔒', label: 'Privacy',     value: 'All data stays on device' },
        ].map((item, i) => (
          <View key={i} style={[s.row, i < 3 && s.rowBorder]}>
            <View style={s.rowLeft}>
              <Text style={s.rowIcon}>{item.icon}</Text>
              <Text style={s.rowLabel}>{item.label}</Text>
            </View>
            <Text style={s.rowValue}>{item.value}</Text>
          </View>
        ))}
      </View>

      {/* Features */}
      <Text style={s.sectionTitle}>Features</Text>
      <View style={s.card}>
        {[
          { icon: '📊', label: 'Track income & expenses' },
          { icon: '🎯', label: 'Budget goals & alerts' },
          { icon: '📈', label: 'Spending analytics' },
          { icon: '💎', label: 'Net worth tracker' },
          { icon: '🏦', label: 'CSV bank import' },
          { icon: '🌙', label: 'Dark mode support' },
        ].map((item, i, arr) => (
          <View key={i} style={[s.row, i < arr.length - 1 && s.rowBorder]}>
            <Text style={s.rowIcon}>{item.icon}</Text>
            <Text style={s.rowLabel}>{item.label}</Text>
            <Text style={s.checkmark}>✓</Text>
          </View>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    profileCard: {
      backgroundColor: colors.primary,
      margin: 16,
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
    },
    avatar: {
      width: 70,
      height: 70,
      borderRadius: 35,
      backgroundColor: 'rgba(255,255,255,0.2)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    avatarText: { fontSize: 36 },
    profileName: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 4 },
    profileSub:  { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      paddingHorizontal: 16,
      marginBottom: 8,
      marginTop: 8,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 14,
      marginHorizontal: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      gap: 12,
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    rowLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    rowIcon:  { fontSize: 20, width: 28, textAlign: 'center' },
    rowLabel: { fontSize: 15, color: colors.text, fontWeight: '500' },
    rowSub:   { fontSize: 12, color: colors.muted, marginTop: 2 },
    rowValue: { fontSize: 13, color: colors.muted },
    checkmark:{ fontSize: 16, color: colors.income, marginLeft: 'auto' },
  });
}