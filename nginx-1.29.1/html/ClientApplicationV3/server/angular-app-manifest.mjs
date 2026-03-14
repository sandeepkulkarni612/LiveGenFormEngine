
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  inlineCriticalCss: true,
  baseHref: '/',
  locale: undefined,
  routes: undefined,
  entryPointToBrowserMapping: {
  "node_modules/html2canvas/dist/html2canvas.js": [
    "chunk-PNKR5NYE.js"
  ],
  "node_modules/dompurify/dist/purify.es.mjs": [
    "chunk-6HBWRJLJ.js"
  ],
  "node_modules/canvg/lib/index.es.js": [
    "chunk-CLNY7BCN.js"
  ],
  "node_modules/@angular/animations/fesm2022/browser.mjs": [
    "chunk-746AKJ75.js"
  ]
},
  assets: {
    'index.csr.html': {size: 24218, hash: '7937c7531e14ef838290d65d9e541a9cb383a305e80a5426bd394601e0d66778', text: () => import('./assets-chunks/index_csr_html.mjs').then(m => m.default)},
    'index.server.html': {size: 17838, hash: 'b5a18f3fd1b701b49c5f53cda04207b33db8d92bbe8fbd6c44a83c0454b8ffb6', text: () => import('./assets-chunks/index_server_html.mjs').then(m => m.default)},
    'styles-NQNHZQ7N.css': {size: 12380, hash: 'vOxOoIvFEac', text: () => import('./assets-chunks/styles-NQNHZQ7N_css.mjs').then(m => m.default)}
  },
};
