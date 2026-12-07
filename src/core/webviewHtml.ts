import * as vscode from 'vscode'
import { readFileSync } from 'fs'
import { join } from 'path'

// A webview only accepts an HTML string, so relative asset paths from the build output
// must be rewritten to webview-accessible URLs.
export function getWebviewHtml(webview: vscode.Webview, extensionPath: string): string {
  const distPath = join(extensionPath, 'renderer', 'dist')
  const baseUri = webview.asWebviewUri(vscode.Uri.file(distPath)).toString().replace(/\/$/, '')
  const html = readFileSync(join(distPath, 'index.html'), 'utf8')
  return html.replace(
    /(src|href)="\.?\/?(assets\/[^"]+)"/g,
    (_match, attr: string, file: string) => `${attr}="${baseUri}/${file}"`,
  )
}
