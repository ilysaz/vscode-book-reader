import * as vscode from 'vscode'

type ContentStore = {
  webviewMap: Map<string, vscode.WebviewPanel>
  sliderWebview: null | vscode.WebviewView
  configQueue: Promise<void>
}

export const Store: ContentStore = {
  webviewMap: new Map(),
  sliderWebview: null,
  // The main view and the sidebar share one save queue so an older config cannot overwrite a newer one.
  configQueue: Promise.resolve(),
}
