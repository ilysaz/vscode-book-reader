const BLOCKED_TAGS =
  'script, style, iframe, object, embed, link, meta, base, form, input, button, textarea, select, option'

const isUnsafeUrl = (value: string) => /^\s*(javascript|vbscript|data):/i.test(value)

export default function sanitizeHtml(html: string): string {
  if (!html) return ''

  const doc = new DOMParser().parseFromString(html, 'text/html')

  doc.querySelectorAll(BLOCKED_TAGS).forEach((element) => element.remove())

  doc.querySelectorAll('*').forEach((element) => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase()

      if (name.startsWith('on') || name === 'srcdoc' || name === 'style') {
        element.removeAttribute(attribute.name)
      } else if ((name === 'href' || name === 'src') && isUnsafeUrl(attribute.value)) {
        element.removeAttribute(attribute.name)
      }
    }
  })

  doc.querySelectorAll('a').forEach((anchor) => {
    anchor.setAttribute('target', '_blank')
    anchor.setAttribute('rel', 'noopener noreferrer')
  })

  return doc.body.innerHTML
}
