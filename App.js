import { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { initDatabase } from './database';
import { ThemeProvider, useTheme } from './theme';
import ExportScreen from './screens/ExportScreen';

// ── Screen imports ───────────────────────────────────────────────
import DashboardScreen      from './screens/DashboardScreen';
import AddTransactionScreen from './screens/AddTransactionScreen';
import TransactionsScreen   from './screens/TransactionsScreen';
import BudgetsScreen        from './screens/BudgetsScreen';
import AnalyticsScreen      from './screens/AnalyticsScreen';
import NetWorthScreen       from './screens/NetWorthScreen';
import CSVImportScreen      from './screens/CSVImportScreen';
import SettingsScreen       from './screens/SettingsScreen';
import RecurringScreen from './screens/RecurringScreen';
import NotificationsScreen from './screens/NotificationsScreen';

const Tab = createBottomTabNavigator();

const SCREENS = [
  { name: 'Dashboard',    component: DashboardScreen,      label: 'Home',      icon: 'home' },
  { name: 'Add',          component: AddTransactionScreen, label: 'Add',       icon: 'add-circle',   title: 'Add Transaction' },
  { name: 'Transactions', component: TransactionsScreen,   label: 'History',   icon: 'list' },
  { name: 'Budgets',      component: BudgetsScreen,        label: 'Budgets',   icon: 'wallet' },
  { name: 'Analytics',    component: AnalyticsScreen,      label: 'Analytics', icon: 'bar-chart' },
  { name: 'NetWorth',     component: NetWorthScreen,       label: 'Net Worth', icon: 'trending-up',  title: 'Net Worth' },
  { name: 'Import',       component: CSVImportScreen,      label: 'Import',    icon: 'cloud-upload', title: 'Import CSV' },
  { name: 'Settings',     component: SettingsScreen,       label: 'Settings',  icon: 'settings' },
  { name: 'Recurring', component: RecurringScreen, label: 'Recurring', icon: 'repeat', title: 'Recurring' },
  { name: 'Export', component: ExportScreen, label: 'Export', icon: 'download', title: 'Export Data' },
  { name: 'Alerts', component: NotificationsScreen, label: 'Alerts', icon: 'notifications', title: 'Budget Alerts' },
];

function AppNavigator() {
  const { colors, isDark } = useTheme();

  useEffect(() => {
    initDatabase();
  }, []);

  return (
    <>
      <StatusBar style={colors.statusBar} />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => {
              const screen = SCREENS.find(s => s.name === route.name);
              return (
                <Ionicons
                  name={focused ? screen.icon : `${screen.icon}-outline`}
                  size={size}
                  color={color}
                />
              );
            },
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.muted,
            tabBarStyle: {
              backgroundColor: colors.tabBar,
              borderTopColor: colors.border,
              borderTopWidth: 1,
              height: 64,
              paddingBottom: 8,
              paddingTop: 4,
            },
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: '600',
            },
            headerStyle: {
              backgroundColor: colors.header,
            },
            headerTintColor: '#fff',
            headerTitleStyle: {
              fontWeight: 'bold',
              fontSize: 18,
            },
          })}
        >
          {SCREENS.map(screen => (
            <Tab.Screen
              key={screen.name}
              name={screen.name}
              component={screen.component}
              options={{
                tabBarLabel: screen.label,
                title: screen.title || screen.name,
              }}
            />
          ))}
        </Tab.Navigator>
      </NavigationContainer>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppNavigator />
    </ThemeProvider>
  );
}