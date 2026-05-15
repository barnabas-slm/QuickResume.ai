declare module 'pdf-parse' {
  interface PDFData {
    text: string;
    [key: string]: any;
  }

  export default function pdf(buffer: Buffer): Promise<PDFData>;
}
