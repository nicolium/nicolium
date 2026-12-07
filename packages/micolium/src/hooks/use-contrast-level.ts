import { useSetting } from '@/stores/settings';

const useContrastLevel = () => {
  const contrast = useSetting('appearance.contrast');

  return contrast === 'standard' ? 0 : contrast === 'medium' ? 0.5 : 1;
};

export { useContrastLevel };
