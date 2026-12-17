const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

// Executa o código TypeScript real, substituindo apenas suas fronteiras
// (HTTP/banco/sessão). Não acessa credenciais ou serviços financeiros reais.
module.exports = function loadTs(file, options = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const compiledModule = { exports: {} };
    cache.set(filename, compiledModule);
    const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
      fileName: filename,
    }).outputText;
    const nativeRequire = createRequire(filename);
    const localRequire = specifier => {
      // Marcador de compilação do Next, sem comportamento de negócio.
      if (specifier === 'server-only') return {};
      if (Object.hasOwn(options.mocks || {}, specifier)) return options.mocks[specifier];
      if (specifier.startsWith('.')) {
        const resolved = path.resolve(path.dirname(filename), specifier);
        for (const extension of ['', '.ts', '.tsx']) {
          if (fs.existsSync(resolved + extension) && fs.statSync(resolved + extension).isFile()) {
            return load(resolved + extension);
          }
        }
      }
      return nativeRequire(specifier);
    };
    const context = vm.createContext({
      module: compiledModule, exports: compiledModule.exports, require: localRequire,
      process: { env: { ...(options.env || {}) } },
      Buffer, URL, URLSearchParams, Request, Response, Headers, AbortSignal, AbortController,
      TextEncoder, TextDecoder, Uint8Array, setTimeout, clearTimeout,
      console: { ...console, warn() {}, error() {} },
      fetch: options.fetch || (() => { throw new Error('HTTP externo não autorizado no teste.'); }),
    });
    new vm.Script(source, { filename }).runInContext(context);
    return compiledModule.exports;
  }
  return load(path.join(root, file));
};
