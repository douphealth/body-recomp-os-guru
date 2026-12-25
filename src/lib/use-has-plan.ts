import { useSyncExternalStore } from 'react';
import { loadProfile } from './plan-storage';

const never = () => () => {};

/**
 * Is there a plan on this device? The ready-made HTML is the same for everyone and says no.
 * React takes that page over first and only then shows "My plan" and "Resume my plan", without an error.
 */
export const useHasPlan = () => useSyncExternalStore(never, () => !!loadProfile(), () => false);
