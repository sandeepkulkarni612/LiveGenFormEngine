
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
    'index.csr.html': {size: 24218, hash: 'bdab263fddc558e8de8c080a023cf511d8ea44a3a3476efbf3104abcdf26835b', text: () => import('./assets-chunks/index_csr_html.mjs').then(m => m.default)},
    'index.server.html': {size: 17838, hash: '38848cfda3a0e30ef78c882929091597b28957650c463443dd736d527a4dc557', text: () => import('./assets-chunks/index_server_html.mjs').then(m => m.default)},
    'styles-NQNHZQ7N.css': {size: 12380, hash: 'vOxOoIvFEac', text: () => import('./assets-chunks/styles-NQNHZQ7N_css.mjs').then(m => m.default)}
  },
};
