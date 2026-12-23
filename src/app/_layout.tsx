import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { I18nManager, Platform, Pressable, Text, useColorScheme } from 'react-native';

import { AccountSync } from '@/lib/account-sync';
import { AuthProvider } from '@/lib/auth';
import { PrefsProvider } from '@/lib/prefs';

/** Back when there is somewhere to go back to; a page opened straight from a link (e.g. the sign-in email) gets a home button. */
// canGoBack comes from the header's props: calling router.canGoBack() while rendering crashed every page
// opened directly by its link (/product/…, /basket): "router is unavailable before the first render".
const HomeButton = ({ canGoBack }: { canGoBack?: boolean }) => {
  const back = !!canGoBack;
  return (
    <Pressable onPress={() => (back ? router.back() : router.replace('/'))} accessibilityRole="link" accessibilityLabel={back ? 'رجوع' : 'الرئيسية'} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
      <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{back ? '→ رجوع' : '🏠 الرئيسية'}</Text>
    </Pressable>
  );
};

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
        <Stack screenOptions={{ headerTitleAlign: 'center', headerStyle: { backgroundColor: '#0B2545' }, headerTintColor: '#ffffff', headerTitleStyle: { fontWeight: '700' }, headerLeft: HomeButton }}>
          <Stack.Screen name="index" options={{ title: 'أوفر لكم', headerLeft: () => null }} />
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
