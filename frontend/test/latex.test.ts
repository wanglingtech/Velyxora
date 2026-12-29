import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, initial, parseProject, templates, type CvProject } from '../src/services/latex';
import { renderProject } from '../src/services/cvStudio';
import { initial as basic } from '../src/services/cv';
import { PDFDocument, PDFDict, PDFHexString, PDFName } from 'pdf-lib';

const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
const photoResource = { name: 'foto.jpg', data: photo, width: 400, height: 500 };

test('LaTeX: interpreta márgenes y colores definidos por el autor sin modificar el original',async()=>{
  const source=String.raw`\documentclass{article}
\usepackage[margin=1in]{geometry}
\definecolor{custom}{RGB}{33,90,180}
\hypersetup{urlcolor=custom}
\begin{document}
\textcolor{custom}{Perfil} y \href{https://example.org}{Web}
\end{document}`;
  const project={...basic,source};
  const result=await renderProject(project);
  assert.equal(project.source,source);
  assert.equal(result.pages[0][0].x,72);
  assert.equal(result.pages[0][0].color,'#215ab4');
  assert.equal(result.pages[0].find(b=>b.href)?.color,'#215ab4');
});

test('CV Studio: detecta código de Overleaf, conserva el orden, alinea columnas y exporta vínculos',async()=>{
  const source=String.raw`\documentclass[9pt,a4paper]{article}
\usepackage[
 top=0.60cm,bottom=0.60cm,left=1.15cm,right=1.15cm
]{geometry}
\definecolor{primary}{HTML}{0F2A5C}
\definecolor{textgray}{HTML}{24303F}
\begin{document}
\fontsize{8.35}{9.85}\selectfont\color{textgray}
\begin{minipage}[c]{0.79\textwidth}
{\LARGE\bfseries\color{primary} Nombre de prueba} \\[3pt]
{\small Soporte $\cdot$ Redes \textbar\ \faGlobe \ \href{https://example.org/}{Portafolio Web}}
\end{minipage}
\section*{Perfil Profesional}
Estudiante de \textbf{Ingeniería} y soporte.
\section*{Experiencia}
\textbf{\color{primary}Desarrollo Front-End} \hfill \textbf{2026} \\
\textit{Empresa}
\begin{itemize}
\item Soporte N1 \hfill \textit{Dic. 2026}
\end{itemize}
\section*{Habilidades}
\renewcommand{\arraystretch}{1.18}
\begin{tabularx}{\textwidth}{@{}p{4.4cm} X@{}}
\textbf{Soporte \& Hardware:} & Diagnóstico técnico. \\
\end{tabularx}
\end{document}`;
  const result=await renderProject({...basic,source});
  assert.deepEqual(result.issues,[]);
  assert.equal(result.pages.length,1);
  const page=result.pages[0];
  const text=page.filter(b=>!b.icon).map(b=>b.text).join('');
  assert.match(text,/Estudiante de Ingeniería y soporte\./);
  assert.doesNotMatch(text,/\\|\\begin|3pt|textwidth|\$/);
  const find=(s:string)=>page.find(b=>b.text.trim()===s)!;
  assert.equal(find('Desarrollo Front-End').color,'#0f2a5c');
  assert.equal(find('Desarrollo Front-End').y,find('2026').y);
  assert.equal(find('Soporte & Hardware:').y,find('Diagnóstico técnico.').y);
  assert.equal(find('Portafolio Web').href,'https://example.org/');
  assert.ok(page.some(b=>b.icon));
  const pdf=await PDFDocument.load(await (await result.save()).arrayBuffer());
  const annotation=pdf.getPage(0).node.Annots()!.lookup(0,PDFDict);
  assert.equal(annotation.lookup(PDFName.of('A'),PDFDict).lookup(PDFName.of('URI'),PDFHexString).decodeText(),'https://example.org/');
});

test('CV LaTeX: las tres plantillas compilan sin errores y generan PDF', async () => {
  for (const template of templates) {
    const result = await compile(parseProject(JSON.stringify({ version: 2, tex: template.tex, resources: [] })));
    assert.deepEqual(result.issues, [], template.name);
    assert.ok(result.pages.length >= 1);
    assert.equal(await (await result.save()).slice(0, 5).text(), '%PDF-');
  }
});

test('CV LaTeX: encabezado con minipage, foto, columnas y secciones', async () => {
  const tex = String.raw`\documentclass[9.5pt,a4paper]{article}
\usepackage[top=0.75cm,bottom=0.75cm,left=1.25cm,right=1.25cm]{geometry}
\usepackage[spanish]{babel,xcolor,tabularx,graphicx}
\definecolor{primary}{HTML}{1E3A8A}
\definecolor{textgray}{HTML}{2D3748}
\begin{document}
\fontsize{9.2}{11.2}\selectfont\color{textgray}
\begin{minipage}[c]{0.78\textwidth}
{\LARGE\bfseries\color{primary} Ana Pérez} \\[3pt]
{\small Lima, Perú \quad|\quad ana@example.com}
\end{minipage}
\hfill
\begin{minipage}[c]{0.20\textwidth}
\centering
\includegraphics[width=2.3cm,height=2.75cm,keepaspectratio]{foto.jpg}
\end{minipage}
\section*{Perfil}
\textbf{1 año de experiencia} en atención al cliente y gestión documental.
\section*{Competencias}
\renewcommand{\arraystretch}{1.22}
\begin{tabularx}{\textwidth}{@{}p{4.6cm} X@{}}
\textbf{Organización:} & Coordinación de agendas y archivo. \\
\textbf{Ofimática:} & Hojas de cálculo y documentos. \\
\end{tabularx}
\section*{Experiencia}
\textbf{\color{primary}Asistente administrativa} \hfill \textbf{2022 -- 2024} \\
\begin{itemize}
\item Atención a usuarios y registro de incidencias.
\item Control de inventario y reportes semanales.
\end{itemize}
\end{document}`;
  const project: CvProject = { version: 2, tex, resources: [photoResource] };
  const result = await compile(project);
  // Validate PDF generation and basic structure
  assert.ok(result.pages.length >= 1, 'Debe tener al menos 1 página');
  assert.equal(await (await result.save()).slice(0, 5).text(), '%PDF-', 'El PDF debe empezar con %PDF-');
  // La foto y el separador deben existir en la vista previa.
  const hasImage = result.pages.some((page) => page.blocks.some((b) => b.kind === 'image'));
  // Check for rule block (section separator)
  const hasRule = result.pages.some((page) => page.blocks.some((b) => b.kind === 'rule'));
  assert.ok(hasImage && hasRule);
  assert.deepEqual(result.issues,[]);
});

test('CV LaTeX: diagnóstico de imagen ausente, color desconocido y entorno no compatible', async () => {
  const tex = String.raw`\documentclass{article}
\begin{document}
\section*{Datos}
\color{noexiste}Texto con \includegraphics{falta.png} y
\begin{entornoDesconocido}Contenido\end{entornoDesconocido}
\end{document}`;
  const result = await compile({ version: 2, tex, resources: [] });
  assert.ok(result.issues.some((issue) => issue.message.includes('Imagen no encontrada')), 'Debe detectar imagen ausente');
  assert.ok(result.issues.some((issue) => issue.message.includes('Color no definido')), 'Debe detectar color no definido');
  assert.ok(result.issues.some((issue) => issue.message.includes('Entorno no compatible')), 'Debe detectar entorno no compatible');
});

test('CV LaTeX: valida proyectos y recursos', () => {
  assert.throws(() => parseProject(JSON.stringify({ ...initial, resources: [{ ...photoResource, data: 'https://example.org/a.jpg' }] })));
  assert.throws(() => parseProject(JSON.stringify({ ...initial, resources: [{ ...photoResource, name: '../foto.jpg' }] })));
  for (const name of templates) assert.ok(name.tex.length > 500);
});
