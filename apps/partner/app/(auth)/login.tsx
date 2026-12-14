import { useEffect, useState } from 'react';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StyleSheet,
  ScrollView,
  Keyboard,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontSize, FontWeight, Spacing } from '@/theme';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/components/ui/Button';
import { Touch } from '@/components/ui/Touch';
import { Input } from '@/components/ui/Input';
import { authApi, setTokens } from '@/services/api';
import { useAuthStore } from '@/store/auth';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors: c } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const setUser = useAuthStore((s) => s.setUser);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  async function handleLogin() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Invalid', 'Enter your partner email and password');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.login(cleanEmail, password);
      await setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
      setUser(res.user);
      router.replace('/(tabs)/dashboard');
    } catch (e: any) {
      Alert.alert('Login failed', e.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  const fullPhone = () => '+91' + phone.replace(/\D/g, '').slice(-10);

  async function handleSendOtp() {
    if (phone.replace(/\D/g, '').length < 10) { Alert.alert('Invalid', 'Enter your 10 digit mobile number'); return; }
    setLoading(true);
    try {
      const res = await authApi.sendOtp(fullPhone());
      setDevOtp(res.otp ?? null);
      setOtpSent(true);
    } catch (e: any) {
      Alert.alert('Could not send the code', e.message || 'Try again in a moment.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    if (otp.trim().length < 4) { Alert.alert('Invalid', 'Enter the code you received'); return; }
    setLoading(true);
    try {
      const res = await authApi.verifyOtp(fullPhone(), otp.trim());
      if (res.user?.role !== 'partner') {
        Alert.alert('Not a partner number', 'This number is not registered as a Naploo partner. Use the partner email and password, or contact Naploo.');
        return;
      }
      await setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
      setUser(res.user);
      router.replace('/(tabs)/dashboard');
    } catch (e: any) {
      Alert.alert('Login failed', e.message || 'Wrong or expired code');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            justifyContent: keyboardVisible ? 'flex-start' : 'center',
            paddingTop: insets.top + (keyboardVisible ? Spacing.md : Spacing['4xl']),
            paddingBottom: insets.bottom + (keyboardVisible ? 170 : 320),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={[styles.header, keyboardVisible && styles.headerCompact]}> 
          {!keyboardVisible && (
            <View style={[styles.iconCircle, { backgroundColor: c.primary + '15' }]}> 
              <Ionicons name="business" size={48} color={c.primary} />
            </View>
          )}
          <Text style={[styles.title, keyboardVisible && styles.titleCompact, { color: c.text }]}>Naploo Partner</Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>Manage your property, bookings & earnings</Text>
        </View>

        <View style={styles.form}>
          {mode === 'password' ? (
            <>
              <Input
                label="Email"
                placeholder="partner@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                icon={<Ionicons name="mail-outline" size={20} color={c.textTertiary} />}
              />
              <Input
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                textContentType="password"
                icon={<Ionicons name="lock-closed-outline" size={20} color={c.textTertiary} />}
              />
              <Button title="Login" onPress={handleLogin} loading={loading} />
            </>
          ) : (
            <>
              <Input
                label="Mobile number"
                placeholder="10 digit number"
                value={phone}
                onChangeText={(v) => { setPhone(v); setOtpSent(false); setOtp(''); }}
                keyboardType="phone-pad"
                maxLength={13}
                icon={<Ionicons name="call-outline" size={20} color={c.textTertiary} />}
              />
              {otpSent && (
                <Input
                  label="Code"
                  placeholder="Enter the code"
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  icon={<Ionicons name="keypad-outline" size={20} color={c.textTertiary} />}
                />
              )}
              {otpSent && devOtp && <Text style={{ color: c.textSecondary, fontSize: FontSize.sm }}>Test mode code: {devOtp}</Text>}
              <Button title={otpSent ? 'Verify and login' : 'Send code'} onPress={otpSent ? handleVerifyOtp : handleSendOtp} loading={loading} />
            </>
          )}
          <Touch onPress={() => setMode(mode === 'password' ? 'otp' : 'password')} style={{ alignItems: 'center', padding: Spacing.sm }}>
            <Text style={{ color: c.primary, fontWeight: FontWeight.semibold }}>
              {mode === 'password' ? 'Login with mobile number instead' : 'Login with email and password'}
            </Text>
          </Touch>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    padding: Spacing['3xl'],
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing['4xl'],
  },
  headerCompact: {
    marginBottom: Spacing.md,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
  },
  titleCompact: {
    fontSize: FontSize.xl,
  },
  subtitle: {
    fontSize: FontSize.md,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  form: {
    gap: Spacing.lg,
  },
});
