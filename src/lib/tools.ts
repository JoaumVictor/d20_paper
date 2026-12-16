export type Category = "Organizar" | "Otimizar" | "Converter" | "Editar" | "Segurança";

export interface ToolDef {
  category: Category;
  slug: string;
  title: string;
  description: string;
  color: string;
  ready: boolean;
  icon: string; // path svg 24x24
}

export const TOOLS: ToolDef[] = [
  { category: "Editar", slug: "editar-pdf", title: "Editar PDF", description: "Edite o texto do PDF, adicione textos, imagens, formas e desenhos. Aceita também Word (DOC/DOCX).", color: "#ff5a36", ready: true, icon: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" },
  { category: "Organizar", slug: "juntar-pdf", title: "Juntar PDF", description: "Combine vários PDFs em um único arquivo, na ordem que quiser.", color: "#e5484d", ready: true, icon: "M8 4h8v6H8zM4 14h7v6H4zM13 14h7v6h-7zM12 10v4" },
  { category: "Organizar", slug: "dividir-pdf", title: "Dividir PDF", description: "Separe páginas ou intervalos em arquivos independentes.", color: "#e5484d", ready: true, icon: "M6 3h12v7H6zM6 14h12v7H6zM3 12h18" },
  { category: "Otimizar", slug: "comprimir-pdf", title: "Comprimir PDF", description: "Diminua o tamanho do arquivo mantendo boa qualidade.", color: "#30a46c", ready: true, icon: "M12 3v7M9 7l3 3 3-3M12 21v-7M9 17l3-3 3 3M4 12h16" },
  { category: "Converter", slug: "word-para-pdf", title: "Word para PDF", description: "Converta DOC e DOCX em PDF fiel ao original.", color: "#3e63dd", ready: true, icon: "M6 3h9l4 4v14H6zM9 11l1.5 6 1.5-4 1.5 4L15 11" },
  { category: "Converter", slug: "pdf-para-word", title: "PDF para Word", description: "Transforme PDF em documento DOCX editável.", color: "#3e63dd", ready: true, icon: "M6 3h9l4 4v14H6zM9 12h6M9 15h6M9 18h4" },
  { category: "Converter", slug: "pdf-para-jpg", title: "PDF para JPG", description: "Extraia cada página como imagem JPG.", color: "#f5a524", ready: true, icon: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4" },
  { category: "Converter", slug: "jpg-para-pdf", title: "JPG para PDF", description: "Monte um PDF a partir de imagens.", color: "#f5a524", ready: true, icon: "M5 3h10l4 4v14H5zM8 17l3-3 2 2 3-3" },
  { category: "Organizar", slug: "organizar-pdf", title: "Organizar PDF", description: "Reordene, exclua e gire páginas.", color: "#8e4ec6", ready: true, icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { category: "Organizar", slug: "girar-pdf", title: "Girar PDF", description: "Gire páginas de um PDF em 90°, 180° ou 270°.", color: "#8e4ec6", ready: true, icon: "M20 12a8 8 0 11-3-6.2M20 4v5h-5" },
  { category: "Segurança", slug: "assinar-pdf", title: "Assinar PDF", description: "Assine documentos ou peça assinaturas.", color: "#12a594", ready: true, icon: "M3 17c3 0 4-6 6-6s1 6 3 6 3-4 5-4 2 2 4 2M3 21h18" },
  { category: "Editar", slug: "marca-dagua", title: "Marca d'água", description: "Carimbe texto ou imagem em todas as páginas.", color: "#12a594", ready: true, icon: "M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-4 3-7 6-11z" },
  { category: "Editar", slug: "numerar-paginas", title: "Numerar páginas", description: "Adicione números de página com posição e estilo.", color: "#0091ff", ready: true, icon: "M5 3h14v18H5zM10 17h4M11 9l1-1v5" },
  { category: "Segurança", slug: "proteger-pdf", title: "Proteger PDF", description: "Coloque senha no PDF.", color: "#1d2433", ready: true, icon: "M6 11h12v10H6zM8 11V8a4 4 0 018 0v3" },
  { category: "Segurança", slug: "desbloquear-pdf", title: "Desbloquear PDF", description: "Remova a senha de PDFs que você pode abrir.", color: "#1d2433", ready: true, icon: "M6 11h12v10H6zM8 11V8a4 4 0 017.5-2" },
];
