import { useSetting } from "@/stores/settings";

const useContrastLevel = () => {
  const contrast = useSetting('appearance.contrast');

  return contrast === 'standard' ? -1 : contrast === 'high' ? 1 : 0
}

export { useContrastLevel };