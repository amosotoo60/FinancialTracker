import { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';

export const LIGHT = {
  primary:    '#6C63FF',
  income:     '#4CAF50',
  expense:    '#F44336',
  warning:    '#FF9800',
  bg:         '#f9f9f9',
  card:       '#ffffff',
  border:     '#eeeeee',
  text:       '#1a1a2e',
  muted:      '#888888',
  tabBar:     '#ffffff',
  header:     '#6C63FF',
  statusBar:  'light',
};

export const DARK = {
  primary:    '#7C73FF',
  income:     '#66BB6A',
  expense:    '#EF5350',
  warning:    '#FFA726',
  bg:         '#0f0f1a',
  card:       '#1a1a2e',
  border:     '#2a2a3e',
  text:       '#ffffff',
  muted:      '#aaaaaa',
  tabBar:     '#1a1a2e',
  header:     '#1a1a2e',
  statusBar:  'light',
};

const ThemeContext = createContext({
  colors: LIGHT,
  isDark: false,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [isDark, setIsDark] = useState(systemScheme === 'dark');

  useEffect(() => {
    setIsDark(systemScheme === 'dark');
  }, [systemScheme]);

  function toggleTheme() {
    setIsDark(prev => !prev);
  }

  const colors = isDark ? DARK : LIGHT;

  return (
    <ThemeContext.Provider value={{ colors, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}