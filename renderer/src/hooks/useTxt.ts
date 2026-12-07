import JSZip from 'jszip'

/** Chapter info */
interface Chapter {
  title: string
  content: string
}

/** EPUB metadata */
interface EpubMetadata {
  author: string
  title: string
  language: string
}

/**
 * XML/HTML escaping so special characters cannot break the EPUB structure
 */
const escapeXml = (text: string): string => {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/**
 * Detect the text language: 'zh' for mostly Chinese text, 'en' otherwise
 */
const detectLanguage = (text: string): string => {
  // Sample the first 10000 characters
  const sample = text.slice(0, 10000)
  let cjkCount = 0
  let latinCount = 0
  for (const ch of sample) {
    const code = ch.charCodeAt(0)
    if ((code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf) || (code >= 0xf900 && code <= 0xfaff)) {
      cjkCount++
    } else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) {
      latinCount++
    }
  }
  return cjkCount > latinCount ? 'zh' : 'en'
}

/**
 * Detect whether the text contains mojibake
 * Detect common mojibake patterns: the replacement character U+FFFD or runs of unprintable characters
 */
const hasGarbledText = (text: string): boolean => {
  if (!text || text.length === 0) return false

  // Detect the Unicode replacement character (U+FFFD): TextDecoder emits it for bytes it cannot decode
  const replacementCharCount = (text.match(/\uFFFD/g) || []).length
  if (replacementCharCount > 3) return true

  // Detect long runs of C1 control characters (unprintable bytes in the 0x80-0x9F range)
  // These characters normally do not appear in real text
  let c1Count = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0x80 && code <= 0x9f) {
      c1Count++
    }
  }
  if (c1Count > 10) return true

  return false
}

/**
 * Detect the text encoding and decode it to a string
 * Try UTF-8 first and fall back to GBK when mojibake is detected
 * @param buffer - raw file bytes
 */
const decodeBuffer = (buffer: ArrayBuffer | Uint8Array): string => {
  const uint8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)

  // Detect a BOM
  if (uint8.length >= 3 && uint8[0] === 0xef && uint8[1] === 0xbb && uint8[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(uint8)
  }
  if (uint8.length >= 2 && uint8[0] === 0xff && uint8[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(uint8)
  }
  if (uint8.length >= 2 && uint8[0] === 0xfe && uint8[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(uint8)
  }

  // Try UTF-8 decoding
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(uint8)
  if (!hasGarbledText(utf8Text)) {
    return utf8Text
  }

  // Mojibake with UTF-8, try GBK
  try {
    const gbkText = new TextDecoder('gbk', { fatal: false }).decode(uint8)
    if (!hasGarbledText(gbkText)) {
      return gbkText
    }
  } catch {
    // GBK decoding failed, ignore it
  }

  // If everything fails, return the UTF-8 result
  return utf8Text
}

/**
 * Extract the author and title from the file name
 * Supported formats: "Author Title", "Author - Title", "<Title>", "Title - Author"
 * It also handles common patterns such as an explicit author marker suffix
 * @param fileName - file name, with or without the .txt suffix
 */
const parseEpubInfo = (fileName: string): EpubMetadata => {
  // Strip the .txt suffix
  const baseName = fileName.replace(/\.txt$/i, '').trim()
  let author = 'Unknown'
  let title = baseName

  // 1. Try "Author - Title" or "Title - Author"
  const dashParts = baseName.split(/\s*[-–—]\s*/)
  if (dashParts.length === 2) {
    // If the first part ends with the author marker character, it is the author
    if (/[著作]$/.test(dashParts[0])) {
      author = dashParts[0].replace(/[著作]$/, '').trim()
      title = dashParts[1].trim()
    } else if (/[著作]$/.test(dashParts[1])) {
      title = dashParts[0].trim()
      author = dashParts[1].replace(/[著作]$/, '').trim()
    } else {
      // Default: the first part is the author and the second is the title
      author = dashParts[0].trim()
      title = dashParts[1].trim()
    }
    return { author, title, language: 'zh' }
  }

  // 2. Try "Author Title"
  const spaceIdx = baseName.indexOf(' ')
  if (spaceIdx > 0) {
    author = baseName.slice(0, spaceIdx).trim()
    title = baseName.slice(spaceIdx + 1).trim()
    // Drop the trailing author marker from the author part
    author = author.replace(/[著作]$/, '').trim()
    return { author, title, language: 'zh' }
  }

  // 3. A single segment: use it as the title
  return { author, title, language: 'zh' }
}

/**
 * Format the text, wrapping every non-empty line in a <p> tag
 */
const formatText = (text: string): string => {
  const lines = text.split('\n')
  const paragraphs: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed !== '') {
      paragraphs.push(`<p>${escapeXml(trimmed)}</p>`)
    }
  }

  return paragraphs.join('\n')
}

/**
 * Split the text into chapters
 * @param content - the full text
 * @param title   - fallback title used when the text cannot be split
 */
const getChapters = (content: string, title: string): Chapter[] => {
  const normalize = (s: string) => s.replace(/\r\n/g, '\n')
  let text = normalize(content)

  // Strip the Project Gutenberg header and footer when present
  text = text.replace(/^[\s\S]*?\*\*\*\s*START OF( THE )?PROJECT GUTENBERG[\s\S]*?\*\*\*\s*/i, '')
  text = text.replace(/\*\*\*\s*END OF( THE )?PROJECT GUTENBERG[\s\S]*$/i, '')

  // If a "Contents" section exists, drop it up to the first real chapter so the TOC is not treated as a chapter
  text = text.replace(
    /^\s*contents[\s\S]{0,2000}?(?=^\s*(?:第[零一二三四五六七八九十百千万两0-9]+[回章卷节辑话篇部册]|楔子|前言|序[章言]|后记|尾声|(?:CHAPTER|Chapter|BOOK|Book|Part|Volume)\b|\d+\b[ \t]*[\.:\)]))/im,
    '',
  )

  // Chapter heading regex: supports CJK, English and numeric chapter formats
  const chapterRegex =
    /^\s*(?:第[零一二三四五六七八九十百千万两0-9]+[回章卷节辑话篇部册]|楔子|前言|序[章言]|后记|尾声|引子|(?:CHAPTER|Chapter|BOOK|Book|Part|Volume)\s+(?:[IVXLCDM]+|\d+|[A-Za-z]+)|\d+\s*[\.:\)、．][ \t]*\S)[^\n]*$/gim

  const chapters: Chapter[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = chapterRegex.exec(text)) !== null) {
    const headingLine = match[0].trim()

    // Handle the previous chapter body
    if (chapters.length > 0) {
      const prevEnd = match.index
      const chapterContent = text.slice(lastIndex, prevEnd).trim()
      if (chapterContent !== '') {
        // Has content: append it to the previous chapter
        chapters[chapters.length - 1].content += formatText(chapterContent)
      }
      // No content (consecutive headings): keep the previous chapter instead of popping it
    }

    chapters.push({ title: headingLine, content: '' })
    lastIndex = match.index + match[0].length
  }

  // Handle the last chapter body
  if (chapters.length > 0) {
    const lastChapterContent = text.slice(lastIndex).trim()
    if (lastChapterContent !== '') {
      chapters[chapters.length - 1].content += formatText(lastChapterContent)
    }
  } else {
    // No chapter headings: split into chunks of about 80 paragraphs
    const lines = text.split('\n').filter((l) => l.trim() !== '')
    if (lines.length === 0) {
      chapters.push({ title, content: '' })
    } else if (lines.length <= 80) {
      chapters.push({ title, content: formatText(lines.join('\n')) })
    } else {
      const chunkSize = Math.ceil(lines.length / Math.ceil(lines.length / 80))
      for (let i = 0; i < lines.length; i += chunkSize) {
        const chunk = lines.slice(i, i + chunkSize).join('\n')
        const chunkTitle = `${title} (${Math.floor(i / chunkSize) + 1}/${Math.ceil(lines.length / chunkSize)})`
        chapters.push({ title: chunkTitle, content: formatText(chunk) })
      }
    }
  }

  return chapters
}

/**
 * Build an EPUB file as an ArrayBuffer with JSZip
 * @param chapters - chapter list
 * @param metadata - book metadata
 */
const buildEpub = async (chapters: Chapter[], metadata: EpubMetadata): Promise<ArrayBuffer> => {
  const { author, title, language } = metadata

  const zip = new JSZip()

  // mimetype must be the first entry and must not be compressed
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

  // META-INF/container.xml
  zip.folder('META-INF')!.file(
    'container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles>
    <rootfile full-path="content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  )

  // toc.ncx
  const navPoints = chapters
    .map((chapter, index) => {
      const id = `chapter${index + 1}`
      const playOrder = index + 1
      return `<navPoint id="navPoint-${id}" playOrder="${playOrder}">
  <navLabel>
    <text>${escapeXml(chapter.title)}</text>
  </navLabel>
  <content src="./OEBPS/${id}.xhtml" />
</navPoint>`
    })
    .join('\n')

  zip.file(
    'toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="book-id" />
    <meta name="dtb:depth" content="1" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle>
    <text>${escapeXml(title)}</text>
  </docTitle>
  <docAuthor>
    <text>${escapeXml(author)}</text>
  </docAuthor>
  <navMap>
${navPoints}
  </navMap>
</ncx>`,
  )

  // content.opf
  const manifestItems: string[] = []
  manifestItems.push(`<item id="style" href="OEBPS/style.css" media-type="text/css"/>`)

  chapters.forEach((_, index) => {
    manifestItems.push(
      `<item id="chap${index + 1}" href="OEBPS/chapter${index + 1}.xhtml" media-type="application/xhtml+xml"/>`,
    )
  })
  const manifest = manifestItems.join('\n')

  const spine = chapters.map((_, index) => `<itemref idref="chap${index + 1}"/>`).join('\n')

  const tocManifest = `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`

  const bookId = `urn:uuid:${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`

  zip.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="book-id" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:language>${language}</dc:language>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:identifier id="book-id">${bookId}</dc:identifier>
  </metadata>
  <manifest>
${manifest}
${tocManifest}
  </manifest>
  <spine toc="ncx">
${spine}
  </spine>
</package>`,
  )

  // style.css
  zip.folder('OEBPS')!.file(
    'style.css',
    `body { margin: 0; padding: 0; }
h1 { text-align: left; font-size: 1.5em; margin: 1em 0; }
h2 { text-align: left; font-size: 1.3em; margin: 0.8em 0; }
p { text-indent: 2em; margin: 0.5em 0; line-height: 1.6; }`,
  )

  // Chapter content xhtml files
  const oebps = zip.folder('OEBPS')!
  chapters.forEach((chapter, index) => {
    oebps.file(
      `chapter${index + 1}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="${language}">
  <head>
    <title>${escapeXml(chapter.title)}</title>
    <link rel="stylesheet" type="text/css" href="../style.css"/>
  </head>
  <body>
    <h1>${escapeXml(chapter.title)}</h1>
${chapter.content}
  </body>
</html>`,
    )
  })

  // Generate an ArrayBuffer (the arraybuffer type is used in the browser)
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** Convert an already-read TXT buffer to EPUB without reading the source again. */
export async function convertTxtBufferToEpub(
  txtBuffer: ArrayBuffer,
  resolvedFileName: string,
): Promise<File> {
  const metadata = parseEpubInfo(resolvedFileName)
  const txtContent = decodeBuffer(txtBuffer)

  // Detect the language from the content, overriding the default from the file name
  metadata.language = detectLanguage(txtContent)

  const chapters = getChapters(txtContent, metadata.title)

  // Build the EPUB and wrap it into a File object
  const epubData = await buildEpub(chapters, metadata)
  const epubFile = new File([epubData], resolvedFileName.replace(/\.[^/.]+$/, '.epub'), {
    type: 'application/epub+zip',
  })

  return epubFile
}
