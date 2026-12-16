import createModule from "@neslinesli93/qpdf-wasm";
import wasmUrl from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";

interface QpdfRuntime {
  callMain: (args: string[]) => number;
  FS: { writeFile: (p: string, d: Uint8Array) => void; readFile: (p: string) => Uint8Array };
}

export interface QpdfResult {
  code: number;
  output: Uint8Array | null;
  log: string;
}

/**
 * Roda o qpdf (WASM) sobre um PDF. Cada chamada usa uma instância nova: o
 * Emscripten não garante estado limpo entre callMain()s. O .wasm fica em cache.
 */
export async function runQpdf(input: Uint8Array, args: string[], outFile = true): Promise<QpdfResult> {
  const lines: string[] = [];
  const factory = createModule as unknown as (o: object) => Promise<QpdfRuntime>;
  const q = await factory({
    locateFile: () => wasmUrl,
    noInitialRun: true,
    print: (s: string) => lines.push(s),
    printErr: (s: string) => lines.push(s),
  });
  q.FS.writeFile("/in.pdf", input);
  let code = 0;
  // esse build escreve erros direto no console (ignora print/printErr): captura durante a chamada
  const orig = { log: console.log, error: console.error, warn: console.warn };
  const grab = (...a: unknown[]) => lines.push(a.map(String).join(" "));
  console.log = console.error = console.warn = grab;
  try {
    code = q.callMain(["/in.pdf", ...args, ...(outFile ? ["/out.pdf"] : [])]);
  } catch (e) {
    const status = (e as { status?: number }).status;
    code = typeof status === "number" ? status : 2;
    if (typeof status !== "number") lines.push(String(e));
  } finally {
    Object.assign(console, orig);
  }
  // qpdf: 0 = ok, 3 = ok com avisos, 2 = erro
  let output: Uint8Array | null = null;
  if (code !== 2) {
    try {
      output = q.FS.readFile("/out.pdf");
    } catch {
      output = null; // não gerou saída
    }
  }
  return { code, output, log: lines.join("\n") };
}

export const isPasswordError = (log: string) => /invalid password|password/i.test(log);
