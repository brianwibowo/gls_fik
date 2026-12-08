import type { AthleteReport } from './types';
import { englishCategoryName, videoLevelLabel } from './video-level';
import { assessmentScore, itemPoints } from './assessment';

function sanitizePdfText(input: string): string {
  return (input || '')
    .normalize('NFKD')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(input: string): string {
  return sanitizePdfText(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  const rawWords = clean.split(' ');
  const words: string[] = [];
  for (const w of rawWords) {
    if (w.length <= maxChars) {
      words.push(w);
    } else {
      for (let i = 0; i < w.length; i += maxChars) {
        words.push(w.slice(i, i + maxChars));
      }
    }
  }
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncateText(text: string, maxChars: number): string {
  const clean = sanitizePdfText(text);
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 3))}...`;
}

function formatDateIndonesian(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadAthleteReportPdf(report: AthleteReport): void {
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 48;
  const bottomLimit = 64;
  const contentWidth = pageWidth - marginX * 2;

  const pages: string[][] = [[]];
  let currentPage = pages[0];
  let y = pageHeight - 54;

  const addPage = () => {
    currentPage = [];
    pages.push(currentPage);
    y = pageHeight - 54;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < bottomLimit) {
      addPage();
    }
  };

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    size: number,
    bold = false,
    color: [number, number, number] = [0.12, 0.16, 0.18],
  ) => {
    const font = bold ? 'F2' : 'F1';
    currentPage.push(
      `BT /${font} ${size} Tf ${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg ${x.toFixed(2)} ${yPos.toFixed(2)} Td (${escapePdfString(text)}) Tj ET`,
    );
  };

  const drawRect = (
    x: number,
    yPos: number,
    w: number,
    h: number,
    fill?: [number, number, number],
    stroke?: [number, number, number],
  ) => {
    const cmds: string[] = [];
    if (fill) cmds.push(`${fill[0].toFixed(3)} ${fill[1].toFixed(3)} ${fill[2].toFixed(3)} rg`);
    if (stroke) cmds.push(`${stroke[0].toFixed(3)} ${stroke[1].toFixed(3)} ${stroke[2].toFixed(3)} RG 0.8 w`);
    cmds.push(`${x.toFixed(2)} ${yPos.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    cmds.push(fill && stroke ? 'B' : fill ? 'f' : 'S');
    currentPage.push(cmds.join(' '));
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, gray = 0.84) => {
    currentPage.push(`${gray.toFixed(2)} G 0.7 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const categoryLabel = englishCategoryName(report.categoryId, report.categoryName) || report.categoryName || 'Gymnastics';
  const levelLabel = report.videoLevel ? videoLevelLabel(report.videoLevel) : '';
  const eventTitle = `${categoryLabel}${levelLabel ? ` - ${levelLabel}` : ''}`;

  // Top Header Band
  drawRect(marginX, y - 48, contentWidth, 62, [0.09, 0.12, 0.13]);
  drawText('GYMNASTICS COMPETITION LEVEL (GCL)', marginX + 18, y - 6, 10, true, [0.76, 1.0, 0.45]);
  drawText('Athlete Skill Mastery Assessment Report', marginX + 18, y - 26, 16, true, [1, 1, 1]);
  drawText(eventTitle.toUpperCase(), marginX + 18, y - 41, 9, false, [0.78, 0.83, 0.85]);
  y -= 72;

  // Identity & Summary Card
  drawRect(marginX, y - 92, contentWidth, 92, [0.96, 0.97, 0.96], [0.85, 0.87, 0.85]);

  const leftColX = marginX + 16;
  const rightColX = marginX + contentWidth * 0.56;

  drawText('NAMA ATLET', leftColX, y - 18, 8, true, [0.38, 0.44, 0.46]);
  drawText(truncateText(report.athleteName, 36), leftColX, y - 32, 12, true);

  drawText('KLUB', leftColX, y - 50, 8, true, [0.38, 0.44, 0.46]);
  drawText(truncateText(report.club, 22), leftColX, y - 63, 10, false);

  drawText('DAERAH', leftColX + 135, y - 50, 8, true, [0.38, 0.44, 0.46]);
  drawText(truncateText(report.region, 20), leftColX + 135, y - 63, 10, false);

  drawText(
    truncateText(`Penginput: ${report.coachName || 'Coach'}  |  ${formatDateIndonesian(report.createdAt)}`, 52),
    leftColX,
    y - 82,
    8,
    false,
    [0.42, 0.48, 0.5],
  );

  // Progress Summary on right side of card
  const score = assessmentScore(report.items);
  const pct = Math.round(score.percentage);
  const earnedPoint = score.earned.toFixed(2).replace('.', ',');
  const maximumPoint = score.maximum.toFixed(2).replace('.', ',');
  drawText('SKILL PROGRESS SUMMARY', rightColX, y - 18, 8, true, [0.38, 0.44, 0.46]);
  drawText(`${pct}%`, rightColX, y - 44, 22, true, [0.18, 0.39, 0.21]);
  drawText(`${earnedPoint} / ${maximumPoint} Point`, rightColX + 58, y - 34, 10, true, [0.12, 0.16, 0.18]);
  drawText(`${report.masteredCount}/${report.totalCount} dikuasai | ${report.unmasteredCount} belum`, rightColX + 58, y - 47, 8.5, false, [0.45, 0.48, 0.5]);

  // Progress bar
  const barW = contentWidth * 0.4 - 16;
  drawRect(rightColX, y - 68, barW, 7, [0.86, 0.88, 0.86]);
  if (pct > 0) {
    drawRect(rightColX, y - 68, Math.max(4, (barW * pct) / 100), 7, [0.27, 0.39, 0.22]);
  }

  y -= 114;

  // Table Heading
  drawText('CHECKLIST PENGUASAAN KETERAMPILAN', marginX, y, 10, true, [0.12, 0.16, 0.18]);
  y -= 14;

  const drawTableHeader = () => {
    drawRect(marginX, y - 20, contentWidth, 22, [0.12, 0.16, 0.18]);
    drawText('NO', marginX + 10, y - 13, 8.5, true, [1, 1, 1]);
    drawText('KETERAMPILAN & CATATAN', marginX + 36, y - 13, 8.5, true, [1, 1, 1]);
    drawText('POINT', marginX + contentWidth - 178, y - 13, 8.5, true, [1, 1, 1]);
    drawText('STATUS', marginX + contentWidth - 102, y - 13, 8.5, true, [1, 1, 1]);
    y -= 26;
  };

  drawTableHeader();

  const itemCount = report.items.length;
  const formatPt = (val: number) => val.toFixed(2).replace('.', ',');

  if (itemCount === 0) {
    drawText('Belum ada item checklist pada materi ini.', marginX + 10, y - 12, 9.5, false, [0.45, 0.5, 0.52]);
    y -= 24;
  } else {
    report.items.forEach((item, index) => {
      const itemMaxPoint = itemPoints(item, itemCount);
      const nameLines = wrapText(item.name, 46);
      const noteLines = item.note ? wrapText(`Catatan: ${item.note}`, 48) : [];
      const rowHeight = Math.max(26, nameLines.length * 13 + noteLines.length * 11 + 12);

      if (y - rowHeight < bottomLimit) {
        addPage();
        drawTableHeader();
      }

      if (index % 2 === 1) {
        drawRect(marginX, y - rowHeight + 4, contentWidth, rowHeight, [0.97, 0.98, 0.97]);
      }

      drawText(String(index + 1).padStart(2, '0'), marginX + 10, y - 11, 9, true, [0.4, 0.45, 0.48]);

      let lineY = y - 11;
      nameLines.forEach((line) => {
        drawText(line, marginX + 36, lineY, 9.5, true);
        lineY -= 13;
      });
      noteLines.forEach((line) => {
        drawText(line, marginX + 36, lineY, 8.2, false, [0.4, 0.46, 0.48]);
        lineY -= 11;
      });

      const isMastered = item.status === 'understood';
      const pointStr = isMastered
        ? `${formatPt(itemMaxPoint)} / ${formatPt(itemMaxPoint)}`
        : `0,00 / ${formatPt(itemMaxPoint)}`;
      drawText(
        pointStr,
        marginX + contentWidth - 178,
        y - 12,
        8.5,
        true,
        isMastered ? [0.16, 0.38, 0.16] : [0.45, 0.5, 0.52],
      );

      const badgeBg: [number, number, number] = isMastered ? [0.89, 0.96, 0.83] : [0.95, 0.93, 0.89];
      const badgeFg: [number, number, number] = isMastered ? [0.16, 0.38, 0.16] : [0.55, 0.35, 0.12];
      drawRect(marginX + contentWidth - 108, y - 17, 100, 16, badgeBg);
      drawText(isMastered ? 'Sudah dikuasai' : 'Belum dikuasai', marginX + contentWidth - 100, y - 12, 8, true, badgeFg);

      drawLine(marginX, y - rowHeight + 4, marginX + contentWidth, y - rowHeight + 4, 0.88);
      y -= rowHeight;
    });

    // Total Row
    ensureSpace(34);
    drawRect(marginX, y - 22, contentWidth, 24, [0.94, 0.96, 0.94], [0.82, 0.85, 0.82]);
    drawText('TOTAL PENGUASAAN & POINT', marginX + 10, y - 13, 8.5, true, [0.12, 0.16, 0.18]);
    drawText(`${earnedPoint} / ${maximumPoint} pt`, marginX + contentWidth - 178, y - 13, 8.5, true, [0.16, 0.38, 0.16]);
    drawText(`${pct}% (${report.masteredCount}/${report.totalCount})`, marginX + contentWidth - 100, y - 13, 8.5, true, [0.12, 0.16, 0.18]);
    y -= 34;

    // Next Focus / Pending Skills Summary (multi-line dynamic height)
    const pendingItems = report.items.filter((it) => it.status !== 'understood');
    const focusSummary =
      pendingItems.length === 0
        ? 'Seluruh keterampilan pada level ini telah dikuasai.'
        : pendingItems.map((it) => it.name).join(', ');
    const focusLines = wrapText(focusSummary, 86);
    const focusBoxHeight = Math.max(36, 22 + focusLines.length * 12);
    ensureSpace(focusBoxHeight + 12);
    drawRect(marginX, y - focusBoxHeight + 2, contentWidth, focusBoxHeight, [0.98, 0.98, 0.96], [0.87, 0.88, 0.85]);
    drawText('FOKUS LATIHAN BERIKUTNYA', marginX + 12, y - 12, 8, true, [0.38, 0.44, 0.46]);
    let focusY = y - 25;
    focusLines.forEach((line) => {
      drawText(line, marginX + 12, focusY, 8.5, false, [0.18, 0.22, 0.24]);
      focusY -= 12;
    });
    y -= focusBoxHeight + 10;
  }

  ensureSpace(28);
  y -= 10;
  drawText(
    'Dokumen ini dibuat otomatis dari Gymnastics Competition Level (GCL) Platform.',
    marginX,
    y,
    8,
    false,
    [0.45, 0.5, 0.52],
  );

  // Build PDF 1.4 binary structure
  const objects: string[] = [];
  const addObject = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId = addObject(''); // placeholder

  const pageIds: number[] = [];
  for (const commands of pages) {
    const stream = commands.join('\n');
    const contentId = addObject(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const safeName = sanitizePdfText(`${report.athleteName}_${categoryLabel}_${levelLabel}`)
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'GCL_Report';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Report_${safeName}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
