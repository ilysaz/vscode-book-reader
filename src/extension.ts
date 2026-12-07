import * as vscode from 'vscode'
import { BookViewerProvider } from './core/bookViewerProvider'
import { SidebarViewerProvider } from './core/sidebar/sidebarViewerProvider'
import { SidebarBookListProvider } from './core/sidebar/sidebarBookListProvider'

//https://rackar.github.io/vscode-ext-doccn
//https://code.visualstudio.com/api
//https://juejin.cn/post/7208370120850079799#heading-31
//https://github.com/aooiuu/any-reader.git
//https://github.com/cteamx/Thief-Book-VSCode
export function activate(context: vscode.ExtensionContext) {
  console.log('🐟book reader🐟 activated!')
  const option = {
    webviewOptions: { retainContextWhenHidden: true, enableFindWidget: true },
  }
  // Register the custom book editor
  vscode.window.registerCustomEditorProvider('book-reader.openFile', new BookViewerProvider(context), option)
  // Register the sidebar reader
  vscode.window.registerWebviewViewProvider('bookReaderSidebar', new SidebarViewerProvider(context), option)
  // Sidebar book list
  SidebarBookListProvider.getInstance().initialize(context)
}
