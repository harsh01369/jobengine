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
// to the JD analysis. Pure function: does not mutate input.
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

// Two layouts, selected by the user in Settings > CV. Both are single-column
// with no graphics or multi-column boxes on purpose: a multi-column resume
// can read out of order to an ATS text extractor, which defeats the point of
// a "tailored CV" entirely. The two templates differ in typography, color,
// and rhythm only, never in reading order.
export type CVTemplate = "classic" | "modern";

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface TemplateTheme {
  margin: number;
  lineHeight: number;
  sectionGap: number;
  itemGap: number;
  bodySize: number;
  headingSize: number;
  nameSize: number;
  textColor: RGB;
  mutedColor: RGB;
  accentColor: RGB;
  ruleColor: RGB;
  ruleThickness: number;
  nameUsesAccent: boolean;
  headingUsesAccent: boolean;
  headerRule: boolean; // extra rule under the contact block, before the first section
}

const THEMES: Record<CVTemplate, TemplateTheme> = {
  classic: {
    margin: 50,
    lineHeight: 14,
    sectionGap: 10,
    itemGap: 5,
    bodySize: 10,
    headingSize: 11,
    nameSize: 18,
    textColor: { r: 0.1, g: 0.1, b: 0.12 },
    mutedColor: { r: 0.35, g: 0.35, b: 0.38 },
    accentColor: { r: 0.1, g: 0.1, b: 0.12 },
    ruleColor: { r: 0.7, g: 0.7, b: 0.72 },
    ruleThickness: 0.5,
    nameUsesAccent: false,
    headingUsesAccent: false,
    headerRule: false,
  },
  modern: {
    margin: 50,
    lineHeight: 15,
    sectionGap: 12,
    itemGap: 6,
    bodySize: 10,
    headingSize: 10,
    nameSize: 21,
    textColor: { r: 0.12, g: 0.12, b: 0.14 },
    mutedColor: { r: 0.4, g: 0.4, b: 0.43 },
    // Deep, print-safe emerald. Dark enough to stay legible at small sizes
    // on a laser printer or a recruiter's screen.
    accentColor: { r: 0.02, g: 0.4, b: 0.32 },
    ruleColor: { r: 0.02, g: 0.4, b: 0.32 },
    ruleThickness: 1.2,
    nameUsesAccent: true,
    // Letter-spaced headings ("S U M M A R Y") were tried and dropped: some
    // ATS parsers look for exact section-header keywords ("Experience",
    // "Education") to segment a resume, and the inserted spaces break that
    // exact match. Color and rule weight carry the visual distinction
    // instead, without touching the heading text itself.
    headingUsesAccent: true,
    headerRule: true,
  },
};

interface RenderContext {
  page: PDFPage;
  font: PDFFont;
  bold: PDFFont;
  cursorY: number;
  pageWidth: number;
  pageHeight: number;
  theme: TemplateTheme;
}

function drawText(
  ctx: RenderContext,
  text: string,
  opts: { bold?: boolean; size?: number; indent?: number; color?: RGB } = {},
): void {
  const size = opts.size ?? ctx.theme.bodySize;
  const font = opts.bold ? ctx.bold : ctx.font;
  const x = ctx.theme.margin + (opts.indent ?? 0);
  const c = opts.color ?? ctx.theme.textColor;
  ctx.page.drawText(text, {
    x,
    y: ctx.cursorY,
    size,
    font,
    color: rgb(c.r, c.g, c.b),
  });
}

function moveDown(ctx: RenderContext, lines = 1): void {
  ctx.cursorY -= ctx.theme.lineHeight * lines;
}

function addSectionGap(ctx: RenderContext): void {
  ctx.cursorY -= ctx.theme.sectionGap;
}

function addItemGap(ctx: RenderContext): void {
  ctx.cursorY -= ctx.theme.itemGap;
}

function drawWrappedText(
  ctx: RenderContext,
  text: string,
  opts: { bold?: boolean; size?: number; indent?: number; color?: RGB } = {},
): void {
  const size = opts.size ?? ctx.theme.bodySize;
  const font = opts.bold ? ctx.bold : ctx.font;
  const indent = opts.indent ?? 0;
  const maxWidth = ctx.pageWidth - ctx.theme.margin * 2 - indent;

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
  const c = ctx.theme.ruleColor;
  ctx.page.drawLine({
    start: { x: ctx.theme.margin, y: ctx.cursorY + 6 },
    end: { x: ctx.pageWidth - ctx.theme.margin, y: ctx.cursorY + 6 },
    thickness: ctx.theme.ruleThickness,
    color: rgb(c.r, c.g, c.b),
  });
  moveDown(ctx, 0.5);
}

function drawSectionHeading(ctx: RenderContext, label: string): void {
  const color = ctx.theme.headingUsesAccent ? ctx.theme.accentColor : ctx.theme.textColor;
  drawText(ctx, label.toUpperCase(), { bold: true, size: ctx.theme.headingSize, color });
  moveDown(ctx);
  drawHorizontalRule(ctx);
}

export async function renderCVToPDF(cv: CVSourceData, template: CVTemplate = "classic"): Promise<Uint8Array> {
  const theme = THEMES[template] ?? THEMES.classic;

  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // US Letter
  const { width, height } = page.getSize();

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ctx: RenderContext = {
    page,
    font,
    bold,
    cursorY: height - theme.margin,
    pageWidth: width,
    pageHeight: height,
    theme,
  };

  // --- HEADER ---
  drawText(ctx, cv.identity.fullName, {
    bold: true,
    size: theme.nameSize,
    color: theme.nameUsesAccent ? theme.accentColor : theme.textColor,
  });
  moveDown(ctx, 1.6);
  drawText(ctx, cv.identity.contactLine, { size: theme.bodySize - 1, color: theme.mutedColor });
  moveDown(ctx);
  if (cv.identity.linksLine) {
    drawText(ctx, cv.identity.linksLine, { size: theme.bodySize - 1, color: theme.mutedColor });
    moveDown(ctx);
  }
  if (theme.headerRule) {
    drawHorizontalRule(ctx);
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
      const labelWidth = bold.widthOfTextAtSize(`${category}:  `, theme.bodySize);
      drawText(ctx, `${category}:`, { bold: true });
      // Render the list on the same line by setting a temporary indent
      ctx.page.drawText(`  ${list}`, {
        x: theme.margin + labelWidth,
        y: ctx.cursorY,
        size: theme.bodySize,
        font,
        color: rgb(theme.textColor.r, theme.textColor.g, theme.textColor.b),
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
      drawText(ctx, heading, {
        bold: true,
        color: theme.nameUsesAccent ? theme.accentColor : theme.textColor,
      });
      const rightWidth = font.widthOfTextAtSize(right, theme.bodySize - 1);
      ctx.page.drawText(right, {
        x: width - theme.margin - rightWidth,
        y: ctx.cursorY,
        size: theme.bodySize - 1,
        font,
        color: rgb(theme.mutedColor.r, theme.mutedColor.g, theme.mutedColor.b),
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
      drawText(ctx, `${proj.name} - ${proj.tech}`, {
        bold: true,
        color: theme.nameUsesAccent ? theme.accentColor : theme.textColor,
      });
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
      drawText(ctx, `${edu.institution}   ${edu.dates}`, { size: theme.bodySize - 1, color: theme.mutedColor });
      moveDown(ctx);
      if (edu.detail) {
        drawText(ctx, edu.detail, { size: theme.bodySize - 1, color: theme.mutedColor });
        moveDown(ctx);
      }
    }
  }

  return doc.save();
}