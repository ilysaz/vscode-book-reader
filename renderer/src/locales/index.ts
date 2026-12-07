import { computed, ref, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import elementEn from 'element-plus/es/locale/lang/en'
import elementZhCn from 'element-plus/es/locale/lang/zh-cn'
import elementRu from 'element-plus/es/locale/lang/ru'
import en from './en'
import ru from './ru'
import zhCn from './zh-CN'

export type SupportedLocale = 'en' | 'zh-CN' | 'ru'

const SUPPORTED_LOCALES: SupportedLocale[] = ['en', 'zh-CN', 'ru']

const STORAGE_KEY = 'book-reader.locale'
const detectLocale = (): SupportedLocale => {
  const stored = localStorage.getItem(STORAGE_KEY) as SupportedLocale | null
  if (stored && SUPPORTED_LOCALES.includes(stored)) return stored
  const language = navigator.language.toLowerCase()
  if (language.startsWith('zh')) return 'zh-CN'
  if (language.startsWith('ru')) return 'ru'
  return 'en'
}

export const appLocale = ref<SupportedLocale>(detectLocale())

export const i18n = createI18n({
  legacy: false,
  locale: appLocale.value,
  fallbackLocale: 'en',
  messages: {
    en,
    'zh-CN': zhCn,
    ru,
  },
})

const elementPlusLocales = {
  en: elementEn,
  'zh-CN': elementZhCn,
  ru: elementRu,
} as const

export const elementPlusLocale = computed(() => elementPlusLocales[appLocale.value])

watch(appLocale, (locale) => {
  localStorage.setItem(STORAGE_KEY, locale)
  i18n.global.locale.value = locale
})
