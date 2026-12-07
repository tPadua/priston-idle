import path from 'node:path';

// Loader dos testes: resolve imports sem extensão para .ts e aplica o atributo type: 'json' em imports de .json
// (o Node exige o atributo; o código de produção importa o JSON direto, como o bundler faz).
export async function resolve(specifier, context, nextResolve) {
  let resolved;
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier)) {
    try {resolved = await nextResolve(`${specifier}.ts`, context);}
    catch {}
  }
  resolved ??= await nextResolve(specifier, context);
  if (resolved.url.endsWith('.json') && !resolved.importAttributes) return {...resolved, importAttributes: {type: 'json'}};
  return resolved;
}
