import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/store/auth';
import { formatCurrency } from '@/utils';
import { bookingsApi, paymentsApi, hallApi } from '@/services/api';

export default function BookingConfirmScreen() {
  const params = useLocalSearchParams<{
    propertyId: string;
    propertyName: string;
    type: string; // 'pod' | 'room'
    itemId: string;
    itemName: string;
    rate: string;
    duration: string;
    guests: string;
    roomQty?: string;
    city: string;
    checkIn?: string;
    checkOut?: string;
    podLabel?: string;
    podIds?: string;
    podPosition?: string;
  }>();

  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuthStore();

  const [guestName, setGuestName] = useState(
    user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : ''
  );
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [appliedCode, setAppliedCode] = useState('');
  const [quote, setQuote] = useState<any | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [loading, setLoading] = useState(false);

  const groupIds: string[] = (() => {
    try { return params.podIds ? JSON.parse(params.podIds) : []; } catch { return []; }
  })();
  const duration = Number(params.duration) || 1;
  const roomQty = Number(params.roomQty) || 1;
  // Prices come from the server quote so they always match what is charged.
  const subtotal = Number(quote?.subtotal) || 0;
  const discount = Number(quote?.discount) || 0;
  const gst = Number(quote?.gst) || 0;
  const total = Number(quote?.total) || 0;

  const fetchQuote = async (code: string): Promise<any | null> => {
    try {
      if (groupIds.length > 1) {
        // Several pods: price each one (coupon applies to the first) and add them up.
        const parts: any[] = await Promise.all(groupIds.map((pid, i) => bookingsApi.quote({
          kind: 'pod', itemId: pid, checkInISO: params.checkIn || new Date().toISOString(),
          hours: duration, guests: Number(params.guests) || 1, couponCode: i === 0 ? code || undefined : undefined,
        })));
        if (parts.some((x) => !x?.success)) return null;
        const sum = (k: string) => Math.round(parts.reduce((a, x) => a + Number(x[k] || 0), 0) * 100) / 100;
        return { success: true, subtotal: sum('subtotal'), discount: sum('discount'), gst: sum('gst'), total: sum('total') };
      }
      const q: any = await bookingsApi.quote({
        kind: params.type as 'pod' | 'room',
        itemId: params.itemId,
        checkInISO: params.checkIn || new Date().toISOString(),
        hours: params.type === 'pod' ? duration : undefined,
        nights: params.type === 'room' ? duration : undefined,
        guests: Number(params.guests) || 1,
        couponCode: code || undefined,
      });
      return q?.success ? q : null;
    } catch (e: any) {
      setQuoteError(e?.message || 'Could not get the price');
      return null;
    }
  };

  useEffect(() => {
    let live = true;
    setQuoteError('');
    fetchQuote(appliedCode).then((q) => { if (live && q) setQuote(q); });
    return () => { live = false; };
  }, [params.itemId, params.podIds, params.checkIn, duration, appliedCode]);

  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    const q = await fetchQuote(code);
    if (q && Number(q.discount) > 0) {
      setQuote(q);
      setAppliedCode(code);
      setCouponApplied(true);
      Alert.alert('Coupon applied', `You save ${formatCurrency(Number(q.discount))}`);
    } else {
      Alert.alert('Invalid coupon', 'This code is not valid for this booking.');
    }
  };

  const handleProceedToPayment = async () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    if (!guestName.trim()) {
      Alert.alert('Required', 'Please enter guest name');
      return;
    }
    setLoading(true);
    try {
      // 1) Create the booking on the server. If it fails (slot just taken, pod
      //    under maintenance, network), tell the guest and stay here.
      let realBooking: any = null;
      try {
        if (groupIds.length > 1) {
          const g: any = await hallApi.bookGroup({
            podIds: groupIds, checkInISO: params.checkIn || new Date().toISOString(),
            hours: duration, guests: Number(params.guests) || 1, couponCode: appliedCode || undefined,
          });
          realBooking = g?.success ? { id: g.primaryBookingId, bookingNumber: g.bookings?.[0]?.bookingNumber } : null;
        } else {
          const bookRes: any = await bookingsApi.create({
            kind: params.type as 'pod' | 'room',
            itemId: params.itemId,
            checkInISO: params.checkIn || new Date().toISOString(),
            hours: params.type === 'pod' ? duration : undefined,
            nights: params.type === 'room' ? duration : undefined,
            guests: Number(params.guests) || 1,
            couponCode: appliedCode || undefined,
          });
          realBooking = bookRes?.success ? bookRes.booking : null;
        }
      } catch (e: any) {
        setLoading(false);
        Alert.alert('Could not book', e?.message || 'Please check your connection and try again.');
        return;
      }
      if (!realBooking?.id) {
        setLoading(false);
        Alert.alert('Could not book', 'The booking was not created. Please try again.');
        return;
      }

      // 2) Start payment. The booking stays pending until payment completes.
      const orderRes: any = await paymentsApi.createOrder(realBooking.id).catch(() => null);
      if (!orderRes?.success) {
        setLoading(false);
        Alert.alert('Payment could not start', 'Your booking is held as pending. Open My Bookings to pay or cancel it.');
        router.replace('/(tabs)/bookings');
        return;
      }

      setLoading(false);
      // 3) Open the in-app native checkout (WebView around Cashfree PG SDK).
      //    No external browser is opened — the WebView intercepts
      //    `naploo://payment-success` and routes to /booking/success.
      router.push({
        pathname: '/booking/checkout',
        params: {
          bookingId: realBooking.id,
          bookingNumber: realBooking.bookingNumber,
          propertyName: params.propertyName,
          propertyId: params.propertyId,
          itemName: params.itemName,
          type: params.type,
          total: String(total),
          city: params.city,
          duration: params.duration,
        },
      });
    } catch {
      setLoading(false);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm, borderBottomColor: colors.divider }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Confirm Booking</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 140, gap: Spacing.lg }}
      >
        {/* Booking Summary */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Booking Summary</Text>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <View style={styles.summaryRow}>
            <Ionicons name="business-outline" size={18} color={colors.textSecondary} />
            <View style={styles.summaryContent}>
              <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>Property</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{params.propertyName}</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <Ionicons
              name={params.type === 'pod' ? 'bed-outline' : 'key-outline'}
              size={18}
              color={colors.textSecondary}
            />
            <View style={styles.summaryContent}>
              <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>
                {params.type === 'pod' ? 'Pod' : 'Room'}
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{params.itemName}</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
            <View style={styles.summaryContent}>
              <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>Location</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{params.city}</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
            <View style={styles.summaryContent}>
              <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>Duration</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {duration} {params.type === 'pod' ? `hour${duration > 1 ? 's' : ''}` : `night${duration > 1 ? 's' : ''}`}
              </Text>
            </View>
          </View>

          {params.type === 'room' && roomQty > 1 && (
            <View style={styles.summaryRow}>
              <Ionicons name="key-outline" size={18} color={colors.textSecondary} />
              <View style={styles.summaryContent}>
                <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>Rooms</Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>{roomQty} rooms</Text>
              </View>
            </View>
          )}

          {params.checkIn && (
            <View style={styles.summaryRow}>
              <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
              <View style={styles.summaryContent}>
                <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>
                  {params.type === 'pod' ? 'Check-in' : 'Check-in → Check-out'}
                </Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {new Date(params.checkIn).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {params.checkOut ? ` → ${new Date(params.checkOut).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.summaryRow}>
            <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
            <View style={styles.summaryContent}>
              <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>Guests</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {params.guests} guest{Number(params.guests) > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        </View>

        {/* Guest Details */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Guest Details</Text>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <Input
            label="Full Name *"
            value={guestName}
            onChangeText={setGuestName}
            placeholder="Enter guest name"
            containerStyle={{ marginBottom: 0 }}
          />
          <Input
            label="Phone"
            value={guestPhone}
            onChangeText={setGuestPhone}
            placeholder="Mobile number"
            keyboardType="phone-pad"
            containerStyle={{ marginBottom: 0 }}
          />
          <Input
            label="Email"
            value={guestEmail}
            onChangeText={setGuestEmail}
            placeholder="Email address"
            keyboardType="email-address"
            autoCapitalize="none"
            containerStyle={{ marginBottom: 0 }}
          />
        </View>

        {/* Special Requests */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Special Requests</Text>
          <TextInput
            value={specialRequests}
            onChangeText={setSpecialRequests}
            placeholder="Any special requirements? (optional)"
            placeholderTextColor={colors.textTertiary}
            multiline
            numberOfLines={3}
            style={[
              styles.textArea,
              { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text },
            ]}
          />
        </View>

        {/* Coupon */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Apply Coupon</Text>
          <View style={styles.couponRow}>
            <TextInput
              value={couponCode}
              onChangeText={(t) => {
                setCouponCode(t);
                setCouponApplied(false);
              }}
              placeholder="Enter coupon code"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="characters"
              style={[
                styles.couponInput,
                { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text },
              ]}
            />
            <Button
              title={couponApplied ? '✓ Applied' : 'Apply'}
              onPress={handleApplyCoupon}
              variant={couponApplied ? 'ghost' : 'outline'}
              size="sm"
              disabled={couponApplied}
            />
          </View>
          {couponApplied && (
            <Text style={[styles.couponSaved, { color: colors.success }]}>
              You saved {formatCurrency(discount)}!
            </Text>
          )}
        </View>

        {/* Price Breakdown */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Price Breakdown</Text>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {quoteError ? <Text style={{ color: colors.error || '#b42318', marginBottom: Spacing.sm }}>{quoteError}</Text> : null}
          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>
              {duration} {params.type === 'pod' ? (duration > 1 ? 'hours' : 'hour') : (duration > 1 ? 'nights' : 'night')}
            </Text>
            <Text style={[styles.priceValue, { color: colors.text }]}>{formatCurrency(subtotal)}</Text>
          </View>

          {discount > 0 && (
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: colors.success }]}>Coupon Discount</Text>
              <Text style={[styles.priceValue, { color: colors.success }]}>-{formatCurrency(discount)}</Text>
            </View>
          )}

          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>GST (12%)</Text>
            <Text style={[styles.priceValue, { color: colors.text }]}>{formatCurrency(gst)}</Text>
          </View>

          <View style={[styles.totalDivider, { backgroundColor: colors.divider }]} />

          <View style={styles.priceRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Total Amount</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(total)}</Text>
          </View>
        </View>

        {/* Cancellation Policy */}
        <View style={[styles.policyBanner, { backgroundColor: colors.infoLight }]}>
          <Ionicons name="information-circle" size={18} color={colors.info} />
          <Text style={[styles.policyText, { color: colors.info }]}>
            Free cancellation up to 2 hours before check-in. Within 2 hours you get 50% back, and after check-in time there is no refund.
          </Text>
        </View>
      </ScrollView>

      {/* Bottom Payment Bar */}
      <View style={[styles.paymentBar, Shadow.xl, { backgroundColor: colors.card, paddingBottom: insets.bottom + Spacing.md, borderTopColor: colors.divider }]}>
        <View>
          <Text style={[styles.payTotal, { color: colors.primary }]}>{formatCurrency(total)}</Text>
          <Text style={[styles.payTaxNote, { color: colors.textTertiary }]}>incl. taxes</Text>
        </View>
        <Button
          title="Proceed to Pay"
          onPress={handleProceedToPayment}
          loading={loading}
          disabled={!quote || loading}
          size="lg"
          icon={<Ionicons name="lock-closed" size={16} color="#fff" />}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: { padding: Spacing.sm },
  headerTitle: { fontFamily: Typography.heading, fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  card: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold },
  divider: { height: 1 },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  summaryContent: { flex: 1 },
  summaryLabel: { fontSize: FontSize.xs },
  summaryValue: { fontSize: FontSize.md, fontWeight: FontWeight.medium },
  textArea: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    fontSize: FontSize.md,
    textAlignVertical: 'top',
    minHeight: 80,
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  couponInput: {
    flex: 1,
    height: 44,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.md,
  },
  couponSaved: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: { fontSize: FontSize.md },
  priceValue: { fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  totalDivider: { height: 1, marginVertical: Spacing.xs },
  totalLabel: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  totalValue: { fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  policyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  policyText: { flex: 1, fontSize: FontSize.sm, lineHeight: 20 },
  paymentBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderTopWidth: 1,
  },
  payTotal: { fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  payTaxNote: { fontSize: FontSize.xs },
});
