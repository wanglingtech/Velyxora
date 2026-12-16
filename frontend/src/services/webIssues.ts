import { htmlLanguage } from '@codemirror/lang-html';
import { cssLanguage } from '@codemirror/lang-css';
import { javascriptLanguage } from '@codemirror/lang-javascript';

const languages = {html: htmlLanguage, css: cssLanguage, js: javascriptLanguage};
export function webIssues(lang: keyof typeof languages, code: string) {
  const issues: {line:number; column:number; severity:'error'; message:string}[] = [];
  const cursor = languages[lang].parser.parse(code).cursor();
  let line = 1, start = 0, offset = 0;
  do {
    if (!cursor.type.isError && cursor.name !== 'MismatchedCloseTag') continue;
    while (offset < cursor.from) {
      if (code[offset++] === '\n') { line++; start = offset; }
    }
    const token = code.slice(cursor.from, cursor.from + 20).split(/\s/)[0];
    const hint = lang === 'html' ? 'Comprueba el cierre y orden de las etiquetas.'
      : lang === 'css' ? 'Revisa «propiedad: valor;» y el cierre del bloque.'
      : /=\s*$/.test(code.slice(Math.max(0,offset-40),offset)) ? 'Falta una expresión después de «=».'
      : 'Revisa la expresión y los cierres de paréntesis o llaves.';
    issues.push({line,column:cursor.from-start+1,severity:'error',
      message:`${lang.toUpperCase()} · ${token ? `Cerca de «${token}»` : offset === code.length ? 'Final inesperado' : 'Sintaxis incompleta'}. ${hint}`});
  } while (issues.length < 30 && cursor.next());
  return issues;
}
