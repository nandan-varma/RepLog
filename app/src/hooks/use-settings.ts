import { DEFAULT_SETTINGS, getSettings } from '@/db/queries';
import { useLive } from '@/db/use-live';

export const useSettings = () => useLive(getSettings, []) ?? DEFAULT_SETTINGS;