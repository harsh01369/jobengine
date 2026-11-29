// CV PDF generator. Reads the user's CV data + projects from the database,
// optionally re-orders experience bullets based on JD keyword overlap, and
// renders a single-page ATS-friendly PDF with no graphics or columns.

import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { JDAnalysis } from "./keyword-extractor";

export interface CVSourceData {
  identity: {
    fullName: string;
    contactLine: string;
    linksLine?: string;
  };
  summary: string;
  skills: Record<string, string>;
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  education: EducationEntry[];
}

export interface ExperienceEntry {
  title: string;
  company: string;
  companyNote?: string | null;
  dates: string;
  location?: string | null;
  bullets: string[];
}

export interface ProjectEntry {
  name: string;
  tech: string;
  bullets: string[];
}

export interface EducationEntry {
  degree: string;
  institution: string;
  dates: string;
  detail?: string;
}

// ============================================================
// TAILORING
// ============================================================

// Returns a new CVSourceData with experience bullets reordered by relevance
// to the JD analysis. Pure function — does not mutate input.
export function tailorCV(cv: CVSourceData, analysis: JDAnalysis | null): CVSourceData {
  if (!analysis) return cv;

  const keywordSet = new Set(analysis.keywords.map((k) => k.keyword.toLowerCase()));

  const scoreBullet = (bullet: string): number => {
    const lower = bullet.toLowerCase();
    let score = 0;
    for (const keyword of keywordSet) {
      if (lower.includes(keyword)) score += 1;
    }
    return score;
  };

  return {
    ...cv,
    experience: cv.experience.map((exp) => ({
      ...exp,
      bullets: [...exp.bullets].sort((a, b) => scoreBullet(b) - scoreBullet(a)),
    })),
    projects: [...cv.projects].sort((a, b) => {
      const aScore = a.bullets.reduce((s, b) => s + scoreBullet(b), 0);
      const bScore = b.bullets.reduce((s, b) => s + scoreBullet(b), 0);
      return bScore - aScore;
    }),
  };
}

// ============================================================
// PDF RENDERING
// ============================================================

const PAGE_MARGIN = 50;
const LINE_HEIGHT = 14;
const SECTION_GAP = 10;
const ITEM_GAP = 5;
const BODY_FONT_SIZE = 10;
const HEADING_FONT_SIZE = 11;
const NAME_FONT_SIZE = 18;

interface RenderContext {
  page: PDFPage;
  font: PDFFont;
  bold: PDFFont;
  cursorY: number;
  pageWidth: number;
  pageHeight: number;
}

function drawText(ctx: RenderContext, text: string, opts: { bold?: boolean; size?: number; indent?: number } = {}): void {
  const size = opts.size ?? BODY_FONT_SIZE;
  const font = opts.bold ? ctx.bold : ctx.font;
  const x = PAGE_MARGIN + (opts.indent ?? 0);
  ctx.page.drawText(text, {
    x,
    y: ctx.cursorY,
    size,
    font,
    color: rgb(0.1, 0.1, 0.12),
  });
}

function moveDown(ctx: RenderContext, lines = 1): void {
  ctx.cursorY -= LINE_HEIGHT * lines;
}

function addSectionGap(ctx: RenderContext): void {
  ctx.cursorY -= SECTION_GAP;
}

function addItemGap(ctx: RenderContext): void {
  ctx.cursorY -= ITEM_GAP;
}

function drawWrappedText(ctx: RenderContext, text: string, opts: { bold?: boolean; size?: number; indent?: number } = {}): void {
  const size = opts.size ?? BODY_FONT_SIZE;
  const font = opts.bold ? ctx.bold : ctx.font;
  const indent = opts.indent ?? 0;
  const maxWidth = ctx.pageWidth - PAGE_MARGIN * 2 - indent;

  const words = text.split(/\s+/);
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    const width = font.widthOfTextAtSize(candidate, size);
    if (width > maxWidth && line) {
      drawText(ctx, line, opts);
      moveDown(ctx);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) {
    drawText(ctx, line, opts);
    moveDown(ctx);
  }
}

function drawHorizontalRule(ctx: RenderContext): void {
  ctx.page.drawLine({
    start: { x: PAGE_MARGIN, y: ctx.cursorY + 6 },
    end: { x: ctx.pageWidth - PAGE_MARGIN, y: ctx.cursorY + 6 },
    thickness: 0.5,
    color: rgb(0.7, 0.7, 0.72),
  });
  moveDown(ctx, 0.5);
}

function drawSectionHeading(ctx: RenderContext, label: string): void {
  drawText(ctx, label.toUpperCase(), { bold: true, size: HEADING_FONT_SIZE });
  moveDown(ctx);
  drawHorizontalRule(ctx);
}

export async function renderCVToPDF(cv: CVSourceData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // US Letter
  const { width, height } = page.getSize();

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ctx: RenderContext = {
    page,
    font,
    bold,
    cursorY: height - PAGE_MARGIN,
    pageWidth: width,
    pageHeight: height,
  };

  // --- HEADER ---
  drawText(ctx, cv.identity.fullName, { bold: true, size: NAME_FONT_SIZE });
  moveDown(ctx, 1.6);
  drawText(ctx, cv.identity.contactLine, { size: BODY_FONT_SIZE - 1 });
  moveDown(ctx);
  if (cv.identity.linksLine) {
    drawText(ctx, cv.identity.linksLine, { size: BODY_FONT_SIZE - 1 });
    moveDown(ctx);
  }
  addSectionGap(ctx);

  // --- SUMMARY ---
  if (cv.summary) {
    drawSectionHeading(ctx, "Summary");
    drawWrappedText(ctx, cv.summary);
    addSectionGap(ctx);
  }

  // --- SKILLS ---
  if (Object.keys(cv.skills).length > 0) {
    drawSectionHeading(ctx, "Skills");
    for (const [category, list] of Object.entries(cv.skills)) {
      const labelWidth = bold.widthOfTextAtSize(`${category}:  `, BODY_FONT_SIZE);
      drawText(ctx, `${category}:`, { bold: true });
      // Render the list on the same line by setting a temporary indent
      ctx.page.drawText(`  ${list}`, {
        x: PAGE_MARGIN + labelWidth,
        y: ctx.cursorY,
        size: BODY_FONT_SIZE,
        font,
        color: rgb(0.1, 0.1, 0.12),
      });
      moveDown(ctx);
    }
    addSectionGap(ctx);
  }

  // --- EXPERIENCE ---
  if (cv.experience.length > 0) {
    drawSectionHeading(ctx, "Experience");
    for (const exp of cv.experience) {
      const heading = `${exp.title}, ${exp.company}`;
      const right = `${exp.dates}${exp.location ? "   " + exp.location : ""}`;
      drawText(ctx, heading, { bold: true });
      const rightWidth = font.widthOfTextAtSize(right, BODY_FONT_SIZE - 1);
      ctx.page.drawText(right, {
        x: width - PAGE_MARGIN - rightWidth,
        y: ctx.cursorY,
        size: BODY_FONT_SIZE - 1,
        font,
        color: rgb(0.35, 0.35, 0.38),
      });
      moveDown(ctx);

      for (const bullet of exp.bullets) {
        drawWrappedText(ctx, `• ${bullet}`, { indent: 8 });
      }
      addItemGap(ctx);
    }
    addSectionGap(ctx);
  }

  // --- PROJECTS ---
  if (cv.projects.length > 0) {
    drawSectionHeading(ctx, "Projects");
    for (const proj of cv.projects) {
      drawText(ctx, `${proj.name}  —  ${proj.tech}`, { bold: true });
      moveDown(ctx);
      for (const bullet of proj.bullets) {
        drawWrappedText(ctx, `• ${bullet}`, { indent: 8 });
      }
      addItemGap(ctx);
    }
    addSectionGap(ctx);
  }

  // --- EDUCATION ---
  if (cv.education.length > 0) {
    drawSectionHeading(ctx, "Education");
    for (const edu of cv.education) {
      drawText(ctx, edu.degree, { bold: true });
      moveDown(ctx);
      drawText(ctx, `${edu.institution}   ${edu.dates}`, { size: BODY_FONT_SIZE - 1 });
      moveDown(ctx);
      if (edu.detail) {
        drawText(ctx, edu.detail, { size: BODY_FONT_SIZE - 1 });
        moveDown(ctx);
      }
    }
  }

  return doc.save();
}