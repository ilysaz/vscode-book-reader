import * as pdfjsLib from 'pdfjs-dist'

// VS Code webview documents are served from vscode-webview://, while asWebviewUri assets live on
// vscode-cdn.net, so they have different origins. For a cross-origin workerSrc pdf.js wraps the URL in
// a blob worker containing `await import(crossOriginUrl)`, but inside a webview that fetch neither
// succeeds nor fails: it hangs for 30 seconds, throws and falls back to parsing on the main thread.
// Here the worker script is fetched locally into a same-origin blob and handed to pdf.js through
// workerPort, which bypasses the origin check.
const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

let blobUrlPromise: Promise<string> | null = null
let worker: Worker | null = null

const getWorkerBlobUrl = () => {
  blobUrlPromise ??= fetch(workerUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Failed to load pdf worker: ${response.status}`)
      return response.blob()
    })
    .then((blob) => URL.createObjectURL(blob))
    .catch((error) => {
      blobUrlPromise = null
      throw error
    })
  return blobUrlPromise
}

// Use a fresh worker for every book: pdf.js does not allow two live PDFWorker instances on one port
export const preparePdfWorker = async () => {
  const blobUrl = await getWorkerBlobUrl()
  worker?.terminate()
  worker = new Worker(blobUrl, { type: 'module' })
  pdfjsLib.GlobalWorkerOptions.workerPort = worker
}
