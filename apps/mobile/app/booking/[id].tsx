import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Linking, RefreshControl, ActivityIndicator, Modal } from 'react-native';
import { Touch } from '@/components/ui/Touch';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/useTheme';
import { Typography, BorderRadius, FontSize, FontWeight, Shadow, Spacing } from '@/theme';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScreenHeader } from '@/components/portal/ScreenHeader';
import { bookingsApi } from '@/services/api';
import { useBookingsStore } from '@/store/app';
import { formatDate } from '@/utils';

type Tone = 'success' | 'warning' | 'error' | 'info';
const STATUS_CONFIG: Record<string, { label: string; tone: Tone; icon: string; hint: string }> = {
  confirmed: { label: 'Confirmed', tone: 'success', icon: 'checkmark-circle', hint: 'Show this booking number at the property.' },
  pending: { label: 'Awaiting payment', tone: 'warning', icon: 'time', hint: 'Complete the payment to confirm your booking.' },
  cancelled: { label: 'Cancelled', tone: 'error', icon: 'close-circle', hint: 'This booking was cancelled.' },
  checked_out: { label: 'Completed', tone: 'info', icon: 'flag', hint: 'Thanks for staying with Naploo.' },
  checked_in: { label: 'Checked in', tone: 'success', icon: 'log-in', hint: 'Enjoy your stay.' },
  no_show: { label: 'No show', tone: 'error', icon: 'alert-circle', hint: 'You did not check in for this booking.' },
};

const CANCEL_POLICY =
  'Full refund if you cancel at least 2 hours before check-in. 50% refund if you cancel within 2 hours of check-in. No refund once check-in time has passed.';

const money = (v: any) =>
  `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reloadList = useBookingsStore((s) => s.reload);

  const [booking, setBooking] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceHtml, setInvoiceHtml] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'first' | 'refresh' = 'first') => {
      if (!id) return;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      try {
        const res = await bookingsApi.getRaw(id);
        setBooking(res.booking);
        setError(null);
      } catch (e: any) {
        setError(e?.message || 'Could not load this booking.');
      }
      setLoading(false);
      setRefreshing(false);
    },
    [id]
  );

  useEffect(() => {
    load('first');
  }, [load]);

  if (loading && !booking) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Booking details" back />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>Loading your booking</Text>
        </View>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Booking details" back />
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={[styles.centerTitle, { color: colors.text }]}>Could not open this booking</Text>
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>
            {error || 'Booking not found.'} Check your connection and try again.
          </Text>
          <Button title="Try again" onPress={() => load('first')} style={{ marginTop: 16 }} />
        </View>
      </View>
    );
  }

  const status = STATUS_CONFIG[booking.status] || STATUS_CONFIG.confirmed;
  const toneColor = colors[status.tone];
  const toneBg = colors[`${status.tone}Light` as 'successLight'];
  const isPod = booking.bookingType === 'pod';
  const hotel = booking.hotel || {};
  const unit = booking.unit || {};
  const unitLabel = isPod
    ? [
        unit.podType ? `${String(unit.podType).charAt(0).toUpperCase()}${String(unit.podType).slice(1)} pod` : 'Pod',
        unit.position ? `${unit.position} bunk` : '',
        // the long internal code is trimmed to its short part, e.g. ZZK-HC02-42494-L -> HC02-42494
        String(unit.podNumber || '').replace(/^[A-Z]{2,4}-(?=[A-Z0-9]+-)/, '').replace(/-[UL]$/, ''),
      ].filter(Boolean).join(' · ')
    : `${unit.roomNumber || ''}`.trim();
  const durationLabel = isPod
    ? `${booking.hours || 1} ${Number(booking.hours || 1) === 1 ? 'hour' : 'hours'}`
    : `${booking.nights || 1} ${Number(booking.nights || 1) === 1 ? 'night' : 'nights'}`;
  const discount = Number(booking.couponDiscount || 0) + Number(booking.discount || 0);
  const extra = Number(booking.extraCharges || 0);
  const isPaid = ['confirmed', 'checked_in', 'checked_out'].includes(booking.status);
  const canCancel = booking.status === 'confirmed' || booking.status === 'pending';

  const handleCancel = () => {
    Alert.alert('Cancel this booking?', CANCEL_POLICY, [
      { text: 'Keep booking', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const r = await bookingsApi.cancel(booking.id, 'Cancelled by guest in the app');
            if (!r.success) throw new Error('The booking could not be cancelled.');
            const rf = r.refund;
            let msg = 'Your booking is cancelled.';
            if (rf?.attempted && rf.ok) msg = `Your booking is cancelled. A refund of ${money(rf.amount)} has been started to your original payment method.`;
            else if (rf?.attempted && rf.response?.queued) msg = `Your booking is cancelled. Your refund of ${money(rf.amount)} is delayed, and we will retry it automatically. You do not need to do anything.`;
            Alert.alert('Booking cancelled', msg);
            reloadList().catch(() => {});
            await load('refresh');
          } catch (e: any) {
            Alert.alert('Could not cancel', e?.message || 'Please check your connection and try again.');
          }
          setCancelling(false);
        },
      },
    ]);
  };

  const handleDirections = () => {
    const query = encodeURIComponent([hotel.name, hotel.address, hotel.city].filter(Boolean).join(', '));
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() =>
      Alert.alert('Could not open maps', 'Please open your maps app and search for the property.')
    );
  };

  const handleInvoice = async () => {
    setInvoiceBusy(true);
    try {
      const r = await bookingsApi.invoice(booking.id);
      if (!r.success || !r.html) throw new Error('The invoice is not available yet.');
      setInvoiceHtml(r.html);
    } catch (e: any) {
      Alert.alert('Invoice not available', e?.message || 'Please try again in a moment.');
    }
    setInvoiceBusy(false);
  };

  const handlePayNow = () =>
    router.push({ pathname: '/booking/checkout', params: { bookingId: booking.id, bookingNumber: booking.bookingNumber } });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Booking details" subtitle={booking.bookingNumber} back />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.primary} />}
        contentContainerStyle={{ padding: Spacing.md, gap: Spacing.md, paddingBottom: insets.bottom + Spacing.xl }}
      >
        {/* Status Banner */}
        <View style={[styles.statusBanner, { backgroundColor: toneBg }]}>
          <Ionicons name={status.icon as any} size={26} color={toneColor} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusTitle, { color: toneColor }]}>{status.label}</Text>
            <Text style={[styles.statusSub, { color: colors.textSecondary }]}>{status.hint}</Text>
          </View>
        </View>

        {booking.status === 'pending' && (
          <Button title="Pay now" onPress={handlePayNow} fullWidth icon={<Ionicons name="lock-closed" size={18} color="#fff" />} />
        )}

        {/* Property Card */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <View style={styles.propertyHeader}>
            <View style={[styles.propertyIcon, { backgroundColor: colors.surface }]}>
              <Ionicons name="business" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.propertyName, { color: colors.text }]}>{hotel.name || 'Naploo stay'}</Text>
              <Text style={[styles.propertyAddress, { color: colors.textSecondary }]}>
                {[hotel.address, hotel.city].filter(Boolean).join(', ')}
              </Text>
            </View>
          </View>
          <View style={styles.propertyActions}>
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Get directions"
              style={[styles.actionChip, { backgroundColor: colors.surface }]}
              onPress={handleDirections}
            >
              <Ionicons name="navigate-outline" size={16} color={colors.primary} />
              <Text style={[styles.actionChipText, { color: colors.primary }]}>Directions</Text>
            </Touch>
          </View>
        </View>

        {/* Booking Timeline */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Your stay</Text>
          <View style={styles.timeline}>
            <TimelineItem icon="log-in-outline" label="Check in" value={formatDate(booking.checkIn)} time={timeOf(booking.checkIn)} colors={colors} isActive />
            <View style={[styles.timelineLine, { borderLeftColor: colors.primary }]} />
            <TimelineItem icon="time-outline" label="Duration" value={durationLabel} colors={colors} />
            <View style={[styles.timelineLine, { borderLeftColor: colors.borderLight }]} />
            <TimelineItem icon="log-out-outline" label="Check out" value={formatDate(booking.checkOut)} time={timeOf(booking.checkOut)} colors={colors} />
          </View>
        </View>

        {/* Booking Info */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Booking info</Text>
          <InfoRow label="Type" colors={colors}>
            <Badge text={isPod ? 'Pod' : 'Room'} variant="primary" />
          </InfoRow>
          <InfoRow label={isPod ? 'Pod' : 'Room'} value={unitLabel || '-'} colors={colors} />
          <InfoRow label="Guests" value={`${booking.guestCount || 1}`} colors={colors} />
          <InfoRow label="Booked on" value={formatDate(booking.createdAt)} colors={colors} />
          {booking.status === 'cancelled' && booking.cancelledAt ? (
            <InfoRow label="Cancelled on" value={formatDate(booking.cancelledAt)} colors={colors} />
          ) : null}
        </View>

        {/* Payment Details */}
        <View style={[styles.card, Shadow.sm, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Payment</Text>
          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Stay charge ({durationLabel})</Text>
            <Text style={[styles.priceValue, { color: colors.text }]}>{money(booking.subtotal)}</Text>
          </View>
          {extra > 0 && (
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Extra charges</Text>
              <Text style={[styles.priceValue, { color: colors.text }]}>{money(extra)}</Text>
            </View>
          )}
          {discount > 0 && (
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: colors.success }]}>Discount{booking.couponCode ? ` (${booking.couponCode})` : ''}</Text>
              <Text style={[styles.priceValue, { color: colors.success }]}>-{money(discount)}</Text>
            </View>
          )}
          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>GST</Text>
            <Text style={[styles.priceValue, { color: colors.text }]}>{money(booking.gst)}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
          <View style={styles.priceRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>{isPaid ? 'Total paid' : 'Total'}</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>{money(booking.total)}</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={{ gap: Spacing.sm }}>
          {isPaid && (
            <Button
              title="View invoice"
              onPress={handleInvoice}
              variant="outline"
              fullWidth
              loading={invoiceBusy}
              icon={<Ionicons name="receipt-outline" size={18} color={colors.primary} />}
            />
          )}
          {canCancel && (
            <>
              <Button
                title={cancelling ? 'Cancelling...' : 'Cancel booking'}
                onPress={handleCancel}
                variant="ghost"
                fullWidth
                loading={cancelling}
                icon={!cancelling ? <Ionicons name="close-circle-outline" size={18} color={colors.error} /> : undefined}
                style={{ borderColor: colors.error }}
                textStyle={{ color: colors.error }}
              />
              <Text style={[styles.policy, { color: colors.textTertiary }]}>{CANCEL_POLICY}</Text>
            </>
          )}
        </View>

        {/* Support */}
        <Touch
          accessibilityRole="link"
          style={[styles.supportRow, { backgroundColor: colors.surface }]}
          onPress={() => Linking.openURL('https://naploo.com/contact').catch(() => {})}
        >
          <Ionicons name="headset-outline" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.supportTitle, { color: colors.text }]}>Need help with this booking?</Text>
            <Text style={[styles.supportSub, { color: colors.textSecondary }]}>
              Send us a message and quote {booking.bookingNumber}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
        </Touch>
      </ScrollView>

      <Modal visible={!!invoiceHtml} animationType="slide" onRequestClose={() => setInvoiceHtml(null)}>
        <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
          <View style={[styles.invoiceBar, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.sectionTitle, { color: colors.text, flex: 1 }]}>Tax invoice</Text>
            <Touch accessibilityRole="button" accessibilityLabel="Close invoice" onPress={() => setInvoiceHtml(null)} style={styles.invoiceClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Touch>
          </View>
          {invoiceHtml ? <WebView originWhitelist={['*']} source={{ html: invoiceHtml }} style={{ flex: 1 }} /> : null}
        </View>
      </Modal>
    </View>
  );
}

function TimelineItem({
  icon,
  label,
  value,
  time,
  colors,
  isActive,
}: {
  icon: string;
  label: string;
  value: string;
  time?: string;
  colors: any;
  isActive?: boolean;
}) {
  return (
    <View style={styles.timelineItem}>
      <View
        style={[
          styles.timelineDot,
          { backgroundColor: isActive ? colors.primary : colors.borderLight },
        ]}
      >
        <Ionicons name={icon as any} size={14} color={isActive ? '#fff' : colors.textTertiary} />
      </View>
      <View style={styles.timelineContent}>
        <Text style={[styles.timelineLabel, { color: colors.textTertiary }]}>{label}</Text>
        <Text style={[styles.timelineValue, { color: colors.text }]}>{value}</Text>
      </View>
      {time && (
        <Text style={[styles.timelineTime, { color: colors.primary }]}>{time}</Text>
      )}
    </View>
  );
}

function InfoRow({
  label,
  value,
  children,
  colors,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
  colors: any;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textTertiary }]}>{label}</Text>
      {children || <Text style={[styles.infoValue, { color: colors.text, flex: 1, textAlign: 'right', marginLeft: 12 }]}>{value}</Text>}
    </View>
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
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
  },
  statusTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold },
  statusSub: { fontSize: FontSize.sm },
  card: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  sectionTitle: { fontFamily: Typography.heading, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  propertyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  propertyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  propertyName: { fontFamily: Typography.heading, fontSize: FontSize.md, fontWeight: FontWeight.bold },
  propertyAddress: { fontSize: FontSize.sm },
  propertyActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  actionChipText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  timeline: { paddingLeft: Spacing.xs },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineLine: {
    height: 20,
    borderLeftWidth: 2,
    borderStyle: 'dashed',
    marginLeft: 13,
  },
  timelineContent: { flex: 1 },
  timelineLabel: { fontSize: FontSize.xs },
  timelineValue: { fontSize: FontSize.md, fontWeight: FontWeight.medium },
  timelineTime: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: { fontSize: FontSize.sm },
  infoValue: { fontSize: FontSize.md, fontWeight: FontWeight.medium },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: { fontSize: FontSize.md },
  priceValue: { fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  divider: { height: 1 },
  totalLabel: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  totalValue: { fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  paymentMethodText: { fontSize: FontSize.sm, fontWeight: FontWeight.medium },
  paymentIdText: { fontSize: FontSize.xs, marginLeft: 'auto' },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
  },
  supportTitle: { fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  supportSub: { fontSize: FontSize.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.sm },
  centerTitle: { fontFamily: Typography.heading, fontSize: FontSize.lg, fontWeight: FontWeight.bold, textAlign: 'center' },
  centerText: { fontSize: FontSize.md, textAlign: 'center' },
  policy: { fontSize: FontSize.xs, lineHeight: 18, textAlign: 'center' },
  invoiceBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderBottomWidth: 1 },
  invoiceClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
