import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { I18nManager, Platform, useColorScheme } from 'react-native';

import { AccountSync } from '@/lib/account-sync';
import { AuthProvider } from '@/lib/auth';
import { PrefsProvider } from '@/lib/prefs';

// Arabic first: right-to-left everywhere. On iOS/Android this takes effect after the first reload.
if (Platform.OS !== 'web' && !I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
      <PrefsProvider>
        <AccountSync />
        <Stack screenOptions={{ headerTitleAlign: 'center', headerStyle: { backgroundColor: '#0B2545' }, headerTintColor: '#ffffff', headerTitleStyle: { fontWeight: '700' } }}>
          <Stack.Screen name="index" options={{ title: 'أوفر لكم' }} />
          <Stack.Screen name="product/[id]" options={{ title: 'المقارنة' }} />
          <Stack.Screen name="settings" options={{ title: 'الإعدادات' }} />
          <Stack.Screen name="price-index" options={{ title: 'مؤشر غلاء الكويت' }} />
          <Stack.Screen name="scan" options={{ title: 'امسح الباركود' }} />
          <Stack.Screen name="basket" options={{ title: 'سلة المقاضي' }} />
          <Stack.Screen name="add" options={{ title: 'أضف سعر' }} />
        </Stack>
      </PrefsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
