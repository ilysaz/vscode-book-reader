import { watch, toRaw } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { rendition, onReady } from './useRendition'
import { isSidebar } from './useSidebar'
import { saveConfig } from './useVscode'

// ============ Utility functions ============
const hexToRgba = (hex: string, opacity: number) => {
  if (hex.startsWith('rgba')) {
    return hex
  }
  const [r, g, b] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((x) => parseInt(x, 16))
  return `rgba(${r}, ${g}, ${b}, ${opacity / 100})`
}

const parseRgba = (rgbaStr: string): { r: number; g: number; b: number; a: number } | null => {
  const match = rgbaStr.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/)
  return match
    ? {
        r: parseInt(match[1]),
        g: parseInt(match[2]),
        b: parseInt(match[3]),
        a: match[4] ? parseFloat(match[4]) : 1,
      }
    : null
}

const updateRgbaOpacity = (rgbaStr: string, opacity: number, decimals: number = 2): string => {
  const parsed = parseRgba(rgbaStr)
  if (!parsed) {
    return rgbaStr
  }
  const alpha = opacity / 100
  const roundedAlpha = Math.round(alpha * Math.pow(10, decimals)) / Math.pow(10, decimals)
  const finalAlpha = Number.isInteger(roundedAlpha) ? roundedAlpha : roundedAlpha.toFixed(decimals)

  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${finalAlpha})`
}

// ============ Config constants ============
const styles = getComputedStyle(document?.documentElement)

const vscodeBackgroundColor = styles.getPropertyValue('--vscode-editor-background')
const vscodeTextColor = styles.getPropertyValue('--vscode-editor-foreground')
const vscodeFontFamily = styles.getPropertyValue('--vscode-font-family').trim()
const vscodeFontSize = parseFloat(styles.getPropertyValue('--vscode-font-size')) || 13

// Read VS Code theme variables (injected into :root by the webview). They are read lazily
// so the current values are used even after the theme has been switched.
const readVscodeVar = (name: string) =>
  getComputedStyle(document?.documentElement)
    .getPropertyValue(name)
    .trim()

const vscodeSidebarTextColor = () =>
  readVscodeVar('--vscode-sideBar-foreground') ||
  readVscodeVar('--vscode-foreground') ||
  readVscodeVar('--vscode-editor-foreground')

const vscodeSidebarBackgroundColor = () =>
  readVscodeVar('--vscode-sideBar-background') || readVscodeVar('--vscode-editor-background')

const parseColor = (value: string): { r: number; g: number; b: number } | null => {
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(value)
  if (rgb) {
    return { r: parseInt(rgb[1]), g: parseInt(rgb[2]), b: parseInt(rgb[3]) }
  }
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (!hex) return null
  const digits = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1]
  const num = parseInt(digits, 16)
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

// Dark theme detection: prefer vscodeThemeKind injected by VS Code and fall back
// to estimating from the sidebar background brightness (browser preview has no vscodeThemeKind).
const isDarkTheme = () => {
  const kind = document?.body?.dataset?.vscodeThemeKind ?? ''
  if (kind) return kind.includes('dark')

  const color = parseColor(vscodeSidebarBackgroundColor())
  if (!color) return false
  const [r, g, b] = [color.r, color.g, color.b].map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5
}

const defaultBackgroundColor = vscodeBackgroundColor ? hexToRgba(vscodeBackgroundColor, 100) : 'rgba(255,255,255,1)'
const defaultTextColor = vscodeTextColor ? hexToRgba(vscodeTextColor, 100) : 'rgba(0,0,0,1)'

const backgroundList = [defaultBackgroundColor, 'rgba(44,47,49,1)', 'rgba(233, 216, 188,1)', 'rgba(197, 231, 207,1)']
const textList = [defaultTextColor, 'rgba(255,255,255,1)', 'rgba(89, 68, 41,1)', 'rgba(54, 80, 62,1)']
const fontFamilyList = [
  { label: 'default', value: 'invalid-hack' },
  { label: 'Arial', value: "'Arial', Arimo, Liberation Sans, sans-serif" },
  { label: 'Lato', value: "'Lato', sans-serif" },
  { label: 'Georgia', value: "'Georgia', Liberation Serif, serif" },
  { label: 'Times New Roman', value: "Times New Roman', Tinos, Liberation Serif, Times, serif" },
  { label: 'Arbutus Slab', value: "'Arbutus Slab', serif" },
]
const textAlignList = ['left', 'center', 'right', 'justify']

const defaultTheme = {
  fontSize: 100,
  fontFamily: 'invalid-hack',
  lineHeight: 1.5,
  textColor: '',
  backgroundColor: '',
  writingMode: 'horizontal-tb',
  textAlign: '',
  opacity: 100, // Opacity
  grayscale: false, // Grayscale mode
}
type Theme = typeof defaultTheme

const theme = useLocalStorage<Theme>('theme', defaultTheme)

const getCSS = ({
  fontFamily,
  fontSize,
  textColor,
  backgroundColor,
  writingMode,
  textAlign,
  lineHeight,
  grayscale,
}: Theme) => {
  const themeFontFamily =
    isSidebar.value && fontFamily === 'invalid-hack' && vscodeFontFamily
      ? vscodeFontFamily
      : fontFamily
  const themeFontSize = isSidebar.value
    ? `${(vscodeFontSize * fontSize) / 100}px`
    : `${fontSize}%`

  // Book content has no background of its own in the sidebar, so the default black text is
  // invisible on a dark theme. Fall back to the VS Code sidebar foreground unless a custom color is set.
  const effectiveTextColor = textColor || (isSidebar.value ? vscodeSidebarTextColor() : '')
  const colorScheme = isDarkTheme() ? 'dark' : 'light'
  // `color-scheme: dark` makes the iframe canvas paint the UA default background (black),
  // which would cover the transparent sidebar behind it, so the sidebar background color is
  // inlined explicitly. The editor tab keeps its own page background from --book-background-color.
  const canvasBackground =
    backgroundColor || (isSidebar.value ? vscodeSidebarBackgroundColor() : '')

  return `
  @namespace epub "http://www.idpf.org/2007/ops";
  html {
    color-scheme: ${colorScheme};
    ${canvasBackground ? `background-color: ${canvasBackground} !important;` : ''}
    filter: ${grayscale ? 'grayscale(100%)' : 'none'};
    --theme-text-color: ${effectiveTextColor};
    --theme-bg-color: ${backgroundColor};
    --theme-font-family: ${themeFontFamily};
    --theme-font-size: ${themeFontSize};
    --theme-writing-mode: ${writingMode || ''};
    --theme-text-align: ${textAlign};
    --theme-line-height: ${lineHeight};
  }
  body {
    background: none !important;
    background-color: transparent;
    ${effectiveTextColor ? 'color: var(--theme-text-color, transparent) !important;' : ''}
  }
  @media (prefers-color-scheme: dark) {
    a:link {
       color: lightblue;
    }
  }
  * {
    line-height: ${lineHeight}em !important;
    font-family: ${themeFontFamily} !important;
  }
  h1, h2, h3, h4, h5, p, li, blockquote, dd, dt, div, font, span, td, th, strong, em, b, i, small, code, figcaption {
    ${effectiveTextColor ? 'color: var(--theme-text-color, transparent) !important;' : ''}
    ${backgroundColor ? 'background: var(--theme-bg-color, transparent) !important;' : ''}
    ${themeFontFamily ? 'font-family: var(--theme-font-family) !important;' : ''}
    ${themeFontSize ? 'font-size: var(--theme-font-size) !important;' : ''}
    ${writingMode ? 'writing-mode: var(--theme-writing-mode) !important;' : ''}
    ${lineHeight ? 'line-height: var(--theme-line-height) !important;' : ''}
    ${textAlign ? 'text-align: var(--theme-text-align) !important;' : ''}
  }
  svg,img,image {
    background-color: transparent !important;
    mix-blend-mode: multiply;
    cursor: zoom-in;
  }
  /* prevent the above from overriding the align attribute */
  [align="left"] { text-align: left; }
  [align="right"] { text-align: right; }
  [align="center"] { text-align: center; }
  [align="justify"] { text-align: justify; }

  pre {
    white-space: pre-wrap !important;
  }
  aside[epub|type~="endnote"],
  aside[epub|type~="footnote"],
  aside[epub|type~="note"],
  aside[epub|type~="rearnote"] {
    display: none;
  }
`
}

const updatedTheme = (newTheme: Theme) => {
  if (!rendition.value) {
    return
  }
  rendition.value.renderer?.setStyles?.(getCSS(newTheme))

  if (!isSidebar.value) {
    void saveConfig('style', JSON.stringify(newTheme))
  }
}
const restore = () => {
  theme.value = defaultTheme
}

const updateThemeOpacity = (opacity: number) => {
  theme.value.textColor = updateRgbaOpacity(theme.value.textColor, opacity, 3)
}

// The theme is shared state, so the watcher and the ready callback are registered once on module load.
watch(theme, updatedTheme, {
  immediate: true,
  deep: true,
})

watch(() => theme.value.opacity, updateThemeOpacity)

watch(isSidebar, () => {
  if (!rendition.value) return
  rendition.value.renderer?.setStyles?.(getCSS(toRaw(theme.value)))
})

onReady(() => {
  const rawTheme = toRaw(theme.value)
  rendition.value.renderer?.setStyles?.(getCSS(rawTheme))
})

export default function useTheme() {
  return {
    theme,
    restore,
    textList,
    backgroundList,
    fontFamilyList,
    textAlignList,
    defaultBackgroundColor,
    defaultTextColor,
  }
}
