import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, FlatList, Dimensions, StyleSheet, StatusBar, Animated, PanResponder, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Touch } from '@/components/ui/Touch';
import { fastImageSource } from '@/utils/images';

const { width: W, height: H } = Dimensions.get('window');
const MAX_SCALE = 4;

type Touches = ReadonlyArray<{ pageX: number; pageY: number }>;
const dist = (t: Touches) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);

/**
 * One photo you can pinch, drag and double tap. Plain React Native (no native gesture module), so it works the
 * same on every phone. Paging stays free while the photo is not zoomed.
 */
function ZoomPhoto({ uri, onZoom }: { uri: string; onZoom: (zoomed: boolean) => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const st = useRef({ scale: 1, x: 0, y: 0, startDist: 0, startScale: 1, startX: 0, startY: 0, lastTap: 0 }).current;

  const apply = (animated: boolean) => {
    const cfg = { duration: 160, useNativeDriver: false };
    const maxX = (W * (st.scale - 1)) / 2;
    const maxY = (H * 0.8 * (st.scale - 1)) / 2;
    st.x = Math.max(-maxX, Math.min(maxX, st.x));
    st.y = Math.max(-maxY, Math.min(maxY, st.y));
    if (animated) {
      Animated.parallel([Animated.timing(scale, { toValue: st.scale, ...cfg }), Animated.timing(tx, { toValue: st.x, ...cfg }), Animated.timing(ty, { toValue: st.y, ...cfg })]).start();
    } else { scale.setValue(st.scale); tx.setValue(st.x); ty.setValue(st.y); }
    onZoom(st.scale > 1.02);
  };

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length >= 2 || st.scale > 1.02,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      st.startX = st.x; st.startY = st.y; st.startScale = st.scale;
      st.startDist = e.nativeEvent.touches.length >= 2 ? dist(e.nativeEvent.touches) : 0;
    },
    onPanResponderMove: (e, g) => {
      const t = e.nativeEvent.touches;
      if (t.length >= 2) {
        if (!st.startDist) { st.startDist = dist(t); st.startScale = st.scale; }
        st.scale = Math.max(1, Math.min(MAX_SCALE, st.startScale * (dist(t) / st.startDist)));
        scale.setValue(st.scale);
      } else if (st.scale > 1.02) {
        st.x = st.startX + g.dx; st.y = st.startY + g.dy;
        tx.setValue(st.x); ty.setValue(st.y);
      }
    },
    onPanResponderRelease: () => {
      st.startDist = 0;
      if (st.scale <= 1.02) { st.scale = 1; st.x = 0; st.y = 0; }
      apply(true);
    },
  }), []);

  const onTap = () => {
    const now = Date.now();
    if (now - st.lastTap < 300) {
      if (st.scale > 1.02) { st.scale = 1; st.x = 0; st.y = 0; } else { st.scale = 2.5; st.x = 0; st.y = 0; }
      apply(true);
      st.lastTap = 0;
    } else st.lastTap = now;
  };

  return (
    <View style={{ width: W, height: H, justifyContent: 'center' }} {...pan.panHandlers}>
      <Pressable onPress={onTap} accessibilityLabel="Photo. Double tap to zoom.">
        <Animated.View style={{ width: W, height: H * 0.8, transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
          <Image source={fastImageSource(uri)} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={120} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Full screen photo viewer: swipe between photos, pinch or double tap to zoom. */
export function ImageViewer({ images, startIndex = 0, visible, onClose }: { images: string[]; startIndex?: number; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  const [zoomed, setZoomed] = useState(false);
  const list = useRef<FlatList<string>>(null);

  useEffect(() => { if (visible) { setIndex(startIndex); setZoomed(false); } }, [visible, startIndex]);

  return (
    <Modal visible={visible} transparent={false} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar hidden />
        <FlatList
          ref={list}
          data={images}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          initialScrollIndex={Math.min(startIndex, Math.max(0, images.length - 1))}
          getItemLayout={(_, i) => ({ length: W, offset: W * i, index: i })}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={(e) => { setIndex(Math.round(e.nativeEvent.contentOffset.x / W)); setZoomed(false); }}
          renderItem={({ item }) => <ZoomPhoto uri={item} onZoom={setZoomed} />}
        />
        <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
          <Text style={styles.count}>{index + 1} / {images.length}</Text>
          <Touch accessibilityRole="button" accessibilityLabel="Close photos" onPress={onClose} style={styles.close}>
            <Ionicons name="close" size={26} color="#fff" />
          </Touch>
        </View>
        {!zoomed && <Text style={[styles.hint, { bottom: insets.bottom + 24 }]}>Pinch or double tap to zoom</Text>}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  count: { color: '#fff', fontSize: 15, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: 'hidden' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  hint: { position: 'absolute', alignSelf: 'center', color: 'rgba(255,255,255,0.75)', fontSize: 13 },
});
