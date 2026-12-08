function escapePdfText(input: string): string {
  // Normalize Portuguese diacritics to basic ASCII for standard PDF Type1 Helvetica encoding
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ');
  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface PdfMaterialInfo {
  title: string;
  module: string;
  authorName: string;
  description: string;
  createdAt: string;
  pagesLabel?: string;
}

export function buildAcademicPdfBuffer(info: PdfMaterialInfo): Buffer {
  const commands: string[] = [];

  // Navy header bar (#0D1646 -> 0.051 0.086 0.275)
  commands.push('0.051 0.086 0.275 rg');
  commands.push('0 710 612 82 re f');

  // Gold accent line (#C59434 -> 0.773 0.580 0.204)
  commands.push('0.773 0.580 0.204 rg');
  commands.push('0 706 612 4 re f');

  // Header text in white / gold
  commands.push('BT');
  commands.push('/F2 18 Tf');
  commands.push('1 1 1 rg');
  commands.push('50 755 Td');
  commands.push(`(${escapePdfText('BASILEIA - SEMINARIO TEOLOGICO')}) Tj`);
  commands.push('0 -20 Td');
  commands.push('/F1 10 Tf');
  commands.push('0.878 0.710 0.337 rg');
  commands.push(`(${escapePdfText('Pela Palavra. Para o Reino. | Apostila de Estudo Academico')}) Tj`);
  commands.push('ET');

  let y = 665;

  // Module & metadata
  commands.push('BT');
  commands.push('/F2 10 Tf');
  commands.push('0.773 0.580 0.204 rg');
  commands.push(`50 ${y} Td`);
  commands.push(`(${escapePdfText(info.module.toUpperCase())}) Tj`);
  commands.push('ET');
  y -= 28;

  // Title
  const titleLines = wrapText(info.title, 48);
  commands.push('BT');
  commands.push('/F2 20 Tf');
  commands.push('0.051 0.086 0.275 rg');
  for (let i = 0; i < titleLines.length; i++) {
    if (i === 0) {
      commands.push(`50 ${y} Td`);
    } else {
      commands.push('0 -24 Td');
    }
    commands.push(`(${escapePdfText(titleLines[i])}) Tj`);
    y -= 24;
  }
  commands.push('ET');
  y -= 8;

  // Author & Date
  const dateStr = new Date(info.createdAt).toLocaleDateString('pt-BR');
  commands.push('BT');
  commands.push('/F1 10 Tf');
  commands.push('0.278 0.333 0.412 rg');
  commands.push(`50 ${y} Td`);
  commands.push(
    `(${escapePdfText(`Docente responsavel: ${info.authorName}   |   Publicado em: ${dateStr}`)}) Tj`
  );
  commands.push('ET');
  y -= 20;

  // Divider line
  commands.push('0.85 0.87 0.91 RG');
  commands.push('1 w');
  commands.push(`50 ${y} m 562 ${y} l S`);
  y -= 28;

  // Section 1: Ementa / Resumo
  commands.push('BT');
  commands.push('/F2 12 Tf');
  commands.push('0.051 0.086 0.275 rg');
  commands.push(`50 ${y} Td`);
  commands.push(`(${escapePdfText('1. Ementa e Objetivos de Aprendizagem')}) Tj`);
  commands.push('ET');
  y -= 20;

  const descLines = wrapText(info.description, 82);
  commands.push('BT');
  commands.push('/F1 11 Tf');
  commands.push('0.15 0.20 0.30 rg');
  for (let i = 0; i < descLines.length; i++) {
    if (i === 0) {
      commands.push(`50 ${y} Td`);
    } else {
      commands.push('0 -16 Td');
    }
    commands.push(`(${escapePdfText(descLines[i])}) Tj`);
    y -= 16;
  }
  commands.push('ET');
  y -= 24;

  // Section 2: Roteiro de Leitura e Reflexao Teologica
  const studyBlocks = [
    '2. Estrutura de Estudo Dirigido',
    '- Leitura atenta dos textos biblicos primarios citados no modulo correspondente.',
    '- Analise do contexto historico, literario e redentivo da passagem estudada.',
    '- Sistematizacao doutrinaria em dialogo com a tradicao historica da Igreja.',
    '- Aplicacao pastoral e ministerial para a edificacao da comunidade crista.',
    '',
    '3. Questoes para Revisao Pessoal',
    'a) Qual e a tese central desenvolvida nesta unidade de estudo?',
    'b) Como o texto biblico fundamenta o argumento teologico apresentado?',
    'c) De que maneira este conteudo se conecta a pratica da igreja local?',
  ];

  commands.push('BT');
  for (let i = 0; i < studyBlocks.length; i++) {
    const line = studyBlocks[i];
    if (y < 90) break;
    const isHeading = line.startsWith('2.') || line.startsWith('3.');
    commands.push(isHeading ? '/F2 12 Tf' : '/F1 10.5 Tf');
    commands.push(isHeading ? '0.051 0.086 0.275 rg' : '0.25 0.31 0.40 rg');
    commands.push(`1 0 0 1 50 ${y} Tm`);
    commands.push(`(${escapePdfText(line)}) Tj`);
    y -= isHeading ? 20 : 16;
  }
  commands.push('ET');

  // Footer
  commands.push('0.85 0.87 0.91 RG');
  commands.push('0.75 w');
  commands.push('50 62 m 562 62 l S');
  commands.push('BT');
  commands.push('/F1 9 Tf');
  commands.push('0.45 0.50 0.58 rg');
  commands.push('50 46 Td');
  commands.push(
    `(${escapePdfText('BASILEIA - Seminario Teologico | Material exclusivo para alunos e docentes.')}) Tj`
  );
  commands.push('ET');

  const streamContent = commands.join('\n');
  const streamLength = Buffer.byteLength(streamContent, 'utf8');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
