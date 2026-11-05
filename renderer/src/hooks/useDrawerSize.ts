import { computed } from 'vue'
import { isSidebar } from './useSidebar'

export default function useDrawerSize(desktopSize: number | string) {
  return computed(() => (isSidebar.value ? '100%' : desktopSize))
}
