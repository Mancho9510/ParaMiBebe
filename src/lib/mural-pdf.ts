'use client';

import type { PublicWish } from './types';

interface LoadedImageAsset {
  dataUrl: string;
  width: number;
  height: number;
}

const CLOUD_SOURCES = [
  '/illustrations/cloud-fluffy-1.png',
  '/illustrations/cloud-fluffy-2.png',
  '/illustrations/cloud-fluffy-3.png',
];

function sanitizePdfText(raw: string): string {
  return raw
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/…/g, '...')
    // Preserva ASCII imprimible + Latin-1 (tildes, ñ, ¿, ¡) eliminando emojis que rompen fuentes estándar
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function loadImageDataUrl(src: string): Promise<LoadedImageAsset | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 600;
        canvas.height = img.naturalHeight || 400;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawFourPointStar(
  doc: import('jspdf').jsPDF,
  cx: number,
  cy: number,
  r: number,
) {
  doc.setFillColor(216, 163, 93);
  doc.circle(cx, cy, r * 0.45, 'F');
  doc.setDrawColor(216, 163, 93);
  doc.setLineWidth(0.35);
  doc.line(cx - r, cy, cx + r, cy);
  doc.line(cx, cy - r, cx, cy + r);
}

export async function downloadCloudMuralPdf({
  babyName,
  parentsNames,
  wishes,
}: {
  babyName: string;
  parentsNames: string;
  wishes: PublicWish[];
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const [cloudAssets, babyAsset, logoAsset] = await Promise.all([
    Promise.all(CLOUD_SOURCES.map((src) => loadImageDataUrl(src))),
    loadImageDataUrl('/illustrations/baby-cloud.png'),
    loadImageDataUrl('/illustrations/logo-bebe.png'),
  ]);

  const drawPageBackground = (pageNumber: number, totalPages: number) => {
    // Fondo cielo suave acuarela
    doc.setFillColor(242, 249, 254);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    // Bandas sutiles superior e inferior
    doc.setFillColor(225, 241, 252);
    doc.rect(0, 0, pageWidth, 14, 'F');
    doc.rect(0, pageHeight - 13, pageWidth, 13, 'F');

    // Marco delicado celeste y dorado
    doc.setDrawColor(147, 196, 232);
    doc.setLineWidth(0.5);
    doc.roundedRect(7, 7, pageWidth - 14, pageHeight - 14, 5, 5);

    doc.setDrawColor(233, 198, 138);
    doc.setLineWidth(0.35);
    doc.roundedRect(9.5, 9.5, pageWidth - 19, pageHeight - 19, 4, 4);

    // Estrellitas decorativas
    drawFourPointStar(doc, 18, 18, 2.2);
    drawFourPointStar(doc, pageWidth - 18, 18, 2.2);
    drawFourPointStar(doc, 22, pageHeight - 18, 1.8);
    drawFourPointStar(doc, pageWidth - 22, pageHeight - 18, 1.8);

    // Pie de página
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(92, 118, 142);
    const footerTitle = sanitizePdfText(
      `Recuerdo del Baby Shower de ${babyName} · ${parentsNames}`,
    );
    doc.text(footerTitle, pageWidth / 2, pageHeight - 10.5, { align: 'center' });
    doc.text(
      `Página ${pageNumber} de ${totalPages}`,
      pageWidth - 14,
      pageHeight - 10.5,
      { align: 'right' },
    );
  };

  const drawHeader = (isFirstPage: boolean) => {
    const headerCenterX = pageWidth / 2;
    if (isFirstPage) {
      if (logoAsset) {
        doc.addImage(logoAsset.dataUrl, 'PNG', 15, 13, 18, 18);
      }
      if (babyAsset) {
        doc.addImage(babyAsset.dataUrl, 'PNG', pageWidth - 37, 12, 22, 18);
      }

      doc.setFont('times', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(35, 57, 77);
      doc.text('Mural de Deseos en las Nubes', headerCenterX, 22, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(61, 127, 180);
      doc.text(sanitizePdfText(babyName), headerCenterX, 28.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(92, 118, 142);
      doc.text(
        sanitizePdfText(
          `${parentsNames} · ${wishes.length} mensaje${wishes.length === 1 ? '' : 's'} de amor`,
        ),
        headerCenterX,
        34,
        { align: 'center' },
      );
    } else {
      doc.setFont('times', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(35, 57, 77);
      doc.text(
        sanitizePdfText(`Mural de Deseos en las Nubes — ${babyName}`),
        headerCenterX,
        21,
        { align: 'center' },
      );
    }
  };

  if (wishes.length === 0) {
    drawPageBackground(1, 1);
    drawHeader(true);
    const cloud = cloudAssets[0];
    if (cloud) {
      doc.addImage(cloud.dataUrl, 'PNG', pageWidth / 2 - 55, 68, 110, 70);
    }
    doc.setFont('times', 'italic');
    doc.setFontSize(14);
    doc.setTextColor(35, 57, 77);
    doc.text(
      'Pronto este cielo se llenará de nubecitas con mensajes para Gabriel Eduardo.',
      pageWidth / 2,
      105,
      { align: 'center', maxWidth: 85 },
    );
    doc.save('mural-deseos-gabriel-eduardo.pdf');
    return;
  }

  const perPage = wishes.length <= 4 ? 4 : 6;
  const totalPages = Math.ceil(wishes.length / perPage);

  for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
    if (pageIndex > 0) {
      doc.addPage();
    }
    drawPageBackground(pageIndex + 1, totalPages);
    drawHeader(pageIndex === 0);

    const slice = wishes.slice(pageIndex * perPage, (pageIndex + 1) * perPage);
    const startY = pageIndex === 0 ? 41 : 28;
    const usableHeight = pageHeight - startY - 18;
    const cols = perPage === 4 ? 2 : 3;
    const rows = 2;
    const marginX = 14;
    const gapX = 6;
    const gapY = 5;
    const cellW = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols;
    const cellH = (usableHeight - gapY * (rows - 1)) / rows;

    slice.forEach((wish, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const staggerY = col % 2 === 1 ? 2.5 : -1.5;
      const x = marginX + col * (cellW + gapX);
      const y = startY + row * (cellH + gapY) + staggerY;

      const cloudAsset = cloudAssets[(pageIndex * perPage + idx) % cloudAssets.length];
      if (cloudAsset) {
        doc.addImage(cloudAsset.dataUrl, 'PNG', x, y, cellW, cellH);
      } else {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(x + 3, y + 6, cellW - 6, cellH - 12, 12, 12, 'F');
      }

      const safeText = sanitizePdfText(`"${wish.message}"`);
      const safeAlias = sanitizePdfText(`- ${wish.displayAlias}`);
      const textMaxW = cellW * 0.64;

      let fontSize = perPage === 4 ? 11.5 : 9.8;
      if (safeText.length > 140) fontSize = perPage === 4 ? 10 : 8.5;
      if (safeText.length > 260) fontSize = perPage === 4 ? 8.8 : 7.4;

      doc.setFont('times', 'italic');
      doc.setFontSize(fontSize);
      let lines = doc.splitTextToSize(safeText, textMaxW) as string[];
      const lineHeightMm = fontSize * 0.41;
      const maxTextH = cellH * 0.52;

      while (lines.length * lineHeightMm > maxTextH && fontSize > 6.4) {
        fontSize -= 0.6;
        doc.setFontSize(fontSize);
        lines = doc.splitTextToSize(safeText, textMaxW) as string[];
      }

      const blockHeight = lines.length * (fontSize * 0.4);
      const centerX = x + cellW / 2;
      const textStartY = y + cellH * 0.45 - blockHeight / 2 + fontSize * 0.25;

      doc.setTextColor(35, 57, 77);
      doc.text(lines, centerX, textStartY, {
        align: 'center',
        lineHeightFactor: 1.15,
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(Math.max(7.2, fontSize - 0.8));
      doc.setTextColor(61, 127, 180);
      doc.text(
        safeAlias,
        centerX,
        Math.min(y + cellH * 0.78, textStartY + blockHeight + 3.5),
        { align: 'center', maxWidth: textMaxW },
      );
    });
  }

  doc.save('mural-deseos-gabriel-eduardo.pdf');
}
