import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Property } from '@/types';

/**
 * "Where is the pod" categories shown on the home screen and in search.
 *
 * Properties do not carry a location-category field yet, so a category matches
 * when its keywords appear (as whole words) in the property's name, address,
 * description or amenities. Once the backend stores a placeCategory per
 * property, replace matchesPlaceCategory with an exact comparison.
 */
export type PlaceCategoryKey =
  | 'airport'
  | 'railway'
  | 'bus'
  | 'highway'
  | 'hospital'
  | 'tourist';

export interface PlaceCategory {
  key: PlaceCategoryKey;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Whole-word, case-insensitive patterns. */
  patterns: RegExp[];
}

export const PLACE_CATEGORIES: PlaceCategory[] = [
  {
    key: 'airport',
    label: 'Airports',
    icon: 'airplane',
    patterns: [/\bairports?\b/i, /\bterminal\s?[0-9a-z]\b/i, /\bintl\b/i],
  },
  {
    key: 'railway',
    label: 'Railway',
    icon: 'train',
    patterns: [/\brailways?\b/i, /\brail\b/i, /\bjunction\b/i, /\bstation\b/i, /\bjn\b/i],
  },
  {
    key: 'bus',
    label: 'Bus stand',
    icon: 'bus',
    patterns: [/\bbus\s?(stand|stop|terminal|station|depot)\b/i, /\bisbt\b/i],
  },
  {
    key: 'highway',
    label: 'Highway',
    icon: 'trail-sign',
    patterns: [/\bhighway\b/i, /\bexpressway\b/i, /\bnh[\s-]?\d+\b/i, /\btoll\b/i, /\bdhaba\b/i],
  },
  {
    key: 'hospital',
    label: 'Near hospital',
    icon: 'medkit',
    patterns: [/\bhospitals?\b/i, /\bmedical\b/i, /\bclinic\b/i, /\baiims\b/i],
  },
  {
    key: 'tourist',
    label: 'Tourist places',
    icon: 'camera',
    patterns: [
      /\btourist\b/i,
      /\bbeach\b/i,
      /\bfort\b/i,
      /\btemple\b/i,
      /\bheritage\b/i,
      /\bsightseeing\b/i,
      /\bmuseum\b/i,
      /\bhill\s?station\b/i,
    ],
  },
];

export function getPlaceCategory(key: string | null | undefined): PlaceCategory | undefined {
  return PLACE_CATEGORIES.find((c) => c.key === key);
}

export function matchesPlaceCategory(
  property: Pick<Property, 'name' | 'address' | 'description' | 'amenities'>,
  key: string | null | undefined
): boolean {
  const category = getPlaceCategory(key);
  if (!category) return true;
  const haystack = [property.name, property.address, property.description, ...(property.amenities || [])]
    .filter(Boolean)
    .join(' ');
  return category.patterns.some((re) => re.test(haystack));
}
