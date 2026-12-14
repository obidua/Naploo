import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, FlatList, Dimensions, StyleSheet, StatusBar } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Touch } from '@/components/ui/Touch';
import { fastImageSource } from '@/utils/images';

const { width: W, height: H } = Dimensions.get('window');
const MAX_SCALE = 4;

/** One photo you can pinch, drag and double tap. Paging stays free while the photo is not zoomed. */
function ZoomPhoto({ uri, onZoom }: { uri: string; onZoom: (zoomed: boolean) => void }) {
  const scale = useSharedValue(1);
  const saved = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);

  const clamp = () => {
    'worklet';
    const maxX = (W * (scale.value - 1)) / 2;
    const maxY = (H * (scale.value - 1)) / 2;
    tx.value = withTiming(Math.max(-maxX, Math.min(maxX, tx.value)));
    ty.value = withTiming(Math.max(-maxY, Math.min(maxY, ty.value)));
  };
  const reset = () => {
    'worklet';
    scale.value = withTiming(1); saved.value = 1;
    tx.value = withTiming(0); ty.value = withTiming(0);
    runOnJS(onZoom)(false);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => { scale.value = Math.max(1, Math.min(MAX_SCALE, saved.value * e.scale)); })
    .onEnd(() => {
      if (scale.value <= 1.02) reset(); else { saved.value = scale.value; runOnJS(onZoom)(true); clamp(); }
    });
  const pan = Gesture.Pan()
    .minPointers(1).maxPointers(2)
    .manualActivation(true)
    .onTouchesMove((_e, state) => { if (scale.value > 1.02) state.activate(); else state.fail(); })
    .onStart(() => { sx.value = tx.value; sy.value = ty.value; })
    .onUpdate((e) => { tx.value = sx.value + e.translationX; ty.value = sy.value + e.translationY; })
    .onEnd(() => { clamp(); });
  const double = Gesture.Tap().numberOfTaps(2).onEnd(() => {
    if (scale.value > 1.02) reset();
    else { scale.value = withTiming(2.5); saved.value = 2.5; runOnJS(onZoom)(true); }
  });
  const gesture = Gesture.Simultaneous(pinch, pan, double);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <View style={{ width: W, height: H, justifyContent: 'center' }}>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[{ width: W, height: H * 0.8 }, style]}>
          <Image source={fastImageSource(uri)} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={120} />
        </Animated.View>
      </GestureDetector>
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
      <GestureHandlerRootView style={styles.root}>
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
      </GestureHandlerRootView>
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
