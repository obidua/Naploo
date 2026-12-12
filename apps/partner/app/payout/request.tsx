import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { FontSize, FontWeight, Spacing } from '@/theme';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

// Payout requests are not wired to the server yet. This screen says so instead of
// pretending to submit one.
export default function RequestPayoutScreen() {
  const { colors: c } = useTheme();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, padding: Spacing.lg }}>
      <Card>
        <Text style={[styles.title, { color: c.text }]}>Payout requests are not available in the app yet</Text>
        <Text style={[styles.body, { color: c.textSecondary }]}>
          Your completed stays and your share are on the Earnings tab. Naploo settles payouts with you directly for now. Contact the Naploo team for a settlement.
        </Text>
      </Card>
      <Button title="Back to earnings" variant="outline" onPress={() => router.back()} style={{ marginTop: Spacing.lg }} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.md, fontWeight: FontWeight.bold, marginBottom: Spacing.sm },
  body: { fontSize: FontSize.sm, lineHeight: 20 },
});
