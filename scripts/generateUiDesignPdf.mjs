import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// A4 Landscape dimensions in PDF points
const PAGE_W = 841.89;
const PAGE_H = 595.28;

// Xeusar Dark Academic Palette
const C = {
  bg: rgb(0.02, 0.027, 0.039), // #05070A
  surface: rgb(0.043, 0.055, 0.078), // #0B0E14
  surfaceAlt: rgb(0.071, 0.082, 0.122), // #12151F
  surfaceLight: rgb(0.098, 0.118, 0.165), // #191E2A
  border: rgb(0.22, 0.25, 0.31),
  borderBright: rgb(0.32, 0.36, 0.44),
  cyan: rgb(0, 0.941, 1), // #00F0FF
  cyanSoft: rgb(0.03, 0.22, 0.28),
  cyanText: rgb(0.42, 0.95, 1),
  emerald: rgb(0.063, 0.725, 0.506), // #10B981
  white: rgb(1, 1, 1),
  textMuted: rgb(0.68, 0.73, 0.8),
  textDim: rgb(0.48, 0.53, 0.61),
  black: rgb(0, 0, 0)
};

function drawRoundedPanel(page, x, y, w, h, opts = {}) {
  const {
    fill = C.surface,
    border = C.border,
    borderWidth = 0.8
  } = opts;
  page.drawRectangle({
    x,
    y,
    width: w,
    height: h,
    color: fill,
    borderColor: border,
    borderWidth
  });
}

function drawChromeHeader(page, fonts, pageNum, totalPages, sectionTitle) {
  // Canvas background
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.bg });

  // Top cyan accent line
  page.drawRectangle({ x: 0, y: PAGE_H - 3, width: PAGE_W, height: 3, color: C.cyan });

  // Top header bar
  page.drawText('XEUSAR', {
    x: 40,
    y: PAGE_H - 32,
    size: 11,
    font: fonts.bold,
    color: C.white
  });
  page.drawText(`·  ${sectionTitle}`, {
    x: 92,
    y: PAGE_H - 32,
    size: 9.5,
    font: fonts.regular,
    color: C.textMuted
  });

  page.drawText(`xeusar.online  ·  Page ${pageNum} of ${totalPages}`, {
    x: PAGE_W - 185,
    y: PAGE_H - 32,
    size: 8.5,
    font: fonts.mono,
    color: C.textDim
  });

  // Hairline divider
  page.drawLine({
    start: { x: 40, y: PAGE_H - 44 },
    end: { x: PAGE_W - 40, y: PAGE_H - 44 },
    thickness: 0.6,
    color: C.border
  });
}

function drawFooterBar(page, fonts, label) {
  page.drawLine({
    start: { x: 40, y: 34 },
    end: { x: PAGE_W - 40, y: 34 },
    thickness: 0.6,
    color: C.border
  });
  page.drawText('Xeusar Website UI Design Specification', {
    x: 40,
    y: 18,
    size: 8,
    font: fonts.regular,
    color: C.textDim
  });
  page.drawText(label, {
    x: PAGE_W - 40 - fonts.mono.widthOfTextAtSize(label, 8),
    y: 18,
    size: 8,
    font: fonts.mono,
    color: C.cyanText
  });
}

function drawWrappedText(page, text, x, y, maxWidth, font, size, color, lineHeight = size * 1.42) {
  const words = String(text).split(/\s+/);
  let line = '';
  let cursorY = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      page.drawText(line, { x, y: cursorY, size, font, color });
      line = w;
      cursorY -= lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    page.drawText(line, { x, y: cursorY, size, font, color });
    cursorY -= lineHeight;
  }
  return cursorY;
}

async function buildUiDesignPdf() {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('Xeusar – Website UI Design Specification');
  pdfDoc.setAuthor('Xeusar Design & Engineering');
  pdfDoc.setSubject('Dark Academic UI Design System, Wireframes, and Responsive Layout Architecture');

  const fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
    monoBold: await pdfDoc.embedFont(StandardFonts.CourierBold)
  };

  const totalPages = 5;

  // =========================================================================
  // PAGE 1: COVER & DESIGN ARCHITECTURE OVERVIEW
  // =========================================================================
  {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.bg });

    // Subtle geometric backdrop grid accents
    page.drawRectangle({ x: 0, y: PAGE_H - 4, width: PAGE_W, height: 4, color: C.cyan });
    page.drawRectangle({
      x: PAGE_W - 290,
      y: 0,
      width: 290,
      height: PAGE_H,
      color: rgb(0.028, 0.036, 0.054)
    });
    page.drawLine({
      start: { x: PAGE_W - 290, y: 0 },
      end: { x: PAGE_W - 290, y: PAGE_H },
      thickness: 0.7,
      color: C.border
    });

    // Brand Mark Lockup
    page.drawRectangle({
      x: 56,
      y: PAGE_H - 96,
      width: 34,
      height: 34,
      color: C.white
    });
    page.drawText('X', {
      x: 66,
      y: PAGE_H - 86,
      size: 19,
      font: fonts.bold,
      color: C.black
    });
    page.drawText('XEUSAR', {
      x: 102,
      y: PAGE_H - 80,
      size: 20,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('xeusar.online', {
      x: 102,
      y: PAGE_H - 95,
      size: 10,
      font: fonts.mono,
      color: C.cyanText
    });

    // Hero Cover Title
    page.drawText('WEBSITE UI DESIGN', {
      x: 56,
      y: PAGE_H - 175,
      size: 38,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('& INTERFACE ARCHITECTURE', {
      x: 56,
      y: PAGE_H - 218,
      size: 26,
      font: fonts.bold,
      color: C.cyan
    });

    drawWrappedText(
      page,
      'Complete visual blueprint for the Xeusar Academic Learning & Collaboration Platform—covering color tokens, typography hierarchy, responsive navigation, Study Library, adaptable PDF Viewer, Built-In Apps Launcher, and Browser PDF Editor.',
      56,
      PAGE_H - 260,
      455,
      fonts.regular,
      11.5,
      C.textMuted,
      18
    );

    // Three summary blocks across bottom-left
    const pillars = [
      {
        title: 'Dark Academic Canvas',
        body: 'Near-black #05070A base with #0B0E14 charcoal cards, 1px hairline borders, and high-contrast #00F0FF cyan actions.'
      },
      {
        title: 'Adaptive Multi-Device',
        body: 'Unified fluid layouts from 360px phones (bottom dock & touch targets) to 1440px+ desktop studios.'
      },
      {
        title: 'Zero-Friction Access',
        body: 'Public Study Library, SEO resource pages, PDF Viewer, and local PDF Editor work immediately without login.'
      }
    ];
    pillars.forEach((p, idx) => {
      const bx = 56 + idx * 155;
      drawRoundedPanel(page, bx, 82, 145, 132, { fill: C.surface, border: C.border });
      page.drawRectangle({ x: bx, y: 211, width: 145, height: 3, color: C.cyan });
      page.drawText(p.title, {
        x: bx + 12,
        y: 190,
        size: 10,
        font: fonts.bold,
        color: C.white
      });
      drawWrappedText(page, p.body, bx + 12, 170, 122, fonts.regular, 8.5, C.textMuted, 12.5);
    });

    // Right Column: Table of Contents
    page.drawText('DOCUMENT CONTENTS', {
      x: PAGE_W - 262,
      y: PAGE_H - 84,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const toc = [
      ['01', 'Cover & Core Design Principles', 'p. 1'],
      ['02', 'Color Tokens, Surfaces & Typography', 'p. 2'],
      ['03', 'Navigation, Landing Hero & Footer', 'p. 3'],
      ['04', 'Study Library & Adaptable PDF Viewer', 'p. 4'],
      ['05', 'Apps Launcher & Built-In PDF Editor', 'p. 5']
    ];
    toc.forEach(([num, label, pg], i) => {
      const ty = PAGE_H - 135 - i * 68;
      drawRoundedPanel(page, PAGE_W - 262, ty, 224, 52, {
        fill: C.surfaceAlt,
        border: C.border
      });
      page.drawText(num, {
        x: PAGE_W - 248,
        y: ty + 30,
        size: 10,
        font: fonts.monoBold,
        color: C.cyan
      });
      page.drawText(label, {
        x: PAGE_W - 224,
        y: ty + 30,
        size: 9.5,
        font: fonts.bold,
        color: C.white
      });
      page.drawText(pg, {
        x: PAGE_W - 224,
        y: ty + 14,
        size: 8.5,
        font: fonts.mono,
        color: C.textDim
      });
    });

    drawFooterBar(page, fonts, 'Theme: Dark Academic · Outfit + JetBrains Mono');
  }

  // =========================================================================
  // PAGE 2: COLOR TOKENS, SURFACES & TYPOGRAPHY SYSTEM
  // =========================================================================
  {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawChromeHeader(page, fonts, 2, totalPages, '02 · Color Tokens, Surfaces & Typography');

    // Left Section: Color Tokens
    page.drawText('COLOR PALETTE & ROLE ALLOCATION (60 / 30 / 10)', {
      x: 40,
      y: PAGE_H - 72,
      size: 11,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const swatches = [
      { name: 'Primary Background', hex: '#05070A', color: rgb(0.02, 0.027, 0.039), role: 'Root HTML & Page Canvas (60%)' },
      { name: 'Deep Charcoal Card', hex: '#0B0E14', color: rgb(0.043, 0.055, 0.078), role: 'Cards, Modals, Panels (30%)' },
      { name: 'Elevated Toolbar', hex: '#12151F', color: rgb(0.071, 0.082, 0.122), role: 'Secondary Bars & Drawers' },
      { name: 'Electric Cyan Accent', hex: '#00F0FF', color: C.cyan, role: 'Primary CTAs, Active Tabs (10%)' },
      { name: 'Primary Ink', hex: '#FFFFFF', color: C.white, role: 'Headings & High-Contrast Copy' },
      { name: 'Semantic Verified', hex: '#10B981', color: C.emerald, role: 'Success, Local Cleanup & Checks' }
    ];

    swatches.forEach((s, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = 40 + col * 195;
      const sy = PAGE_H - 165 - row * 86;

      drawRoundedPanel(page, sx, sy, 184, 72, { fill: C.surface, border: C.border });
      page.drawRectangle({
        x: sx + 12,
        y: sy + 14,
        width: 44,
        height: 44,
        color: s.color,
        borderColor: C.borderBright,
        borderWidth: 0.8
      });
      page.drawText(s.name, {
        x: sx + 66,
        y: sy + 44,
        size: 9.5,
        font: fonts.bold,
        color: C.white
      });
      page.drawText(s.hex, {
        x: sx + 66,
        y: sy + 30,
        size: 8.5,
        font: fonts.monoBold,
        color: C.cyanText
      });
      drawWrappedText(page, s.role, sx + 66, sy + 18, 110, fonts.regular, 7.5, C.textMuted, 10);
    });

    // Bottom Left: Surface & Glassmorphism Specs
    drawRoundedPanel(page, 40, 56, 379, 174, { fill: C.surface, border: C.border });
    page.drawText('SURFACE ELEVATION & BORDER DISCIPLINE', {
      x: 56,
      y: 206,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });
    const surfaceRules = [
      '• Hairline Borders: 1px solid rgba(255,255,255, 0.10 - 0.15) across cards & bars.',
      '• Glass Navigation: rgba(8, 10, 16, 0.76) with 24px backdrop blur & soft shadow.',
      '• Zero-Pill Discipline: Metadata renders as clean inline text with "·" separators.',
      '• Touch Ergonomics: Mobile buttons enforce >= 44px height & touch-action: manipulation.',
      '• WebGL LightRays: Ambient subtle cyan/blue light field at scrollBlur = 28px.'
    ];
    surfaceRules.forEach((rule, idx) => {
      page.drawText(rule, {
        x: 56,
        y: 182 - idx * 24,
        size: 8.8,
        font: fonts.regular,
        color: C.textMuted
      });
    });

    // Right Section: Typography & Breakpoints
    page.drawText('TYPOGRAPHY PAIRING & SCALE', {
      x: 444,
      y: PAGE_H - 72,
      size: 11,
      font: fonts.monoBold,
      color: C.cyanText
    });

    drawRoundedPanel(page, 444, PAGE_H - 318, 358, 232, { fill: C.surface, border: C.border });

    page.drawText('Display & UI: Outfit', {
      x: 462,
      y: PAGE_H - 114,
      size: 18,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('Hero: clamp(2.25rem, 10.5vw, 8rem) · Uppercase · -0.04em tracking', {
      x: 462,
      y: PAGE_H - 134,
      size: 8.5,
      font: fonts.mono,
      color: C.textMuted
    });

    page.drawText('Section Headings (H1 / H2)', {
      x: 462,
      y: PAGE_H - 166,
      size: 14,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('20px - 30px · Bold (700) · Tight leading · Balanced wrap', {
      x: 462,
      y: PAGE_H - 183,
      size: 8.5,
      font: fonts.mono,
      color: C.textMuted
    });

    page.drawText('Body Prose & Controls', {
      x: 462,
      y: PAGE_H - 214,
      size: 11.5,
      font: fonts.regular,
      color: C.white
    });
    page.drawText('12px - 16px · Regular/SemiBold · whitespace-nowrap on buttons', {
      x: 462,
      y: PAGE_H - 230,
      size: 8.5,
      font: fonts.mono,
      color: C.textMuted
    });

    page.drawText('Technical & Numeric: JetBrains Mono', {
      x: 462,
      y: PAGE_H - 262,
      size: 11,
      font: fonts.monoBold,
      color: C.cyanText
    });
    page.drawText('10px - 12px · tabular-nums for page counters, sizes, email & zoom %', {
      x: 462,
      y: PAGE_H - 280,
      size: 8,
      font: fonts.mono,
      color: C.textMuted
    });

    // Responsive Breakpoints Card
    drawRoundedPanel(page, 444, 56, 358, 200, { fill: C.surface, border: C.border });
    page.drawText('RESPONSIVE BREAKPOINTS (useScreenLayout)', {
      x: 462,
      y: 232,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const bps = [
      ['Mobile (< 768px)', 'Bottom 5-tab dock · Compact header · Stacked forms · 44px+ targets'],
      ['Tablet (768 - 1023px)', 'Balanced top nav · Floating left icon rail · Sheet drawers'],
      ['Desktop (1024px+)', 'Full-width hero · 3-col cards · 3-pane PDF Studio workspace']
    ];
    bps.forEach(([bp, desc], idx) => {
      const ry = 192 - idx * 54;
      drawRoundedPanel(page, 462, ry, 322, 42, { fill: C.surfaceAlt, border: C.border });
      page.drawText(bp, { x: 474, y: ry + 24, size: 9, font: fonts.bold, color: C.white });
      page.drawText(desc, { x: 474, y: ry + 10, size: 7.8, font: fonts.regular, color: C.textMuted });
    });

    drawFooterBar(page, fonts, 'Tokens verified against src/index.css & useScreenLayout.ts');
  }

  // =========================================================================
  // PAGE 3: NAVIGATION, LANDING HERO & FOOTER WIREFRAMES
  // =========================================================================
  {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawChromeHeader(page, fonts, 3, totalPages, '03 · Navigation, Landing Hero & Footer Wireframes');

    // Desktop 1440px Wireframe (Left)
    page.drawText('DESKTOP SHELL (1440px) — TOP BAR, HERO & FOOTER', {
      x: 40,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const dx = 40;
    const dy = 60;
    const dw = 505;
    const dh = 445;
    drawRoundedPanel(page, dx, dy, dw, dh, { fill: C.bg, border: C.borderBright });

    // Top Navbar wireframe inside desktop screen
    drawRoundedPanel(page, dx + 14, dy + dh - 44, dw - 28, 30, {
      fill: C.surface,
      border: C.border
    });
    page.drawText('XEUSAR', { x: dx + 26, y: dy + dh - 33, size: 8.5, font: fonts.bold, color: C.white });
    page.drawText('Overview   Study Library   Apps   Products   About   Privacy', {
      x: dx + 115,
      y: dy + dh - 32,
      size: 7.2,
      font: fonts.regular,
      color: C.textMuted
    });
    drawRoundedPanel(page, dx + dw - 88, dy + dh - 38, 60, 18, {
      fill: C.white,
      border: C.white
    });
    page.drawText('Sign Up', { x: dx + dw - 73, y: dy + dh - 32, size: 7, font: fonts.bold, color: C.black });

    // Hero block wireframe
    page.drawText('CONNECT. LEARN. SHARE.', {
      x: dx + 98,
      y: dy + dh - 108,
      size: 20,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('Interactive peer knowledge platform for study notes, past papers & tools.', {
      x: dx + 106,
      y: dy + dh - 126,
      size: 8,
      font: fonts.regular,
      color: C.textMuted
    });
    drawRoundedPanel(page, dx + 150, dy + dh - 160, 96, 22, { fill: C.white, border: C.white });
    page.drawText('EXPLORE MATERIALS', { x: dx + 160, y: dy + dh - 152, size: 6.5, font: fonts.bold, color: C.black });
    drawRoundedPanel(page, dx + 258, dy + dh - 160, 88, 22, { fill: C.surfaceAlt, border: C.borderBright });
    page.drawText('WATCH DEMO', { x: dx + 277, y: dy + dh - 152, size: 6.5, font: fonts.bold, color: C.white });

    // Featured 3-column note cards wireframe
    drawRoundedPanel(page, dx + 16, dy + 120, dw - 32, 138, {
      fill: C.surface,
      border: C.border
    });
    page.drawText('Featured & Trending Study Notes', {
      x: dx + 28,
      y: dy + 240,
      size: 9,
      font: fonts.bold,
      color: C.white
    });
    for (let i = 0; i < 3; i++) {
      const cx = dx + 28 + i * 155;
      drawRoundedPanel(page, cx, dy + 134, 144, 94, { fill: C.surfaceAlt, border: C.border });
      page.drawText('Mathematics · Past Paper', { x: cx + 10, y: dy + 212, size: 6.8, font: fonts.mono, color: C.cyanText });
      page.drawText(`NET-1 Calculus Paper ${i + 1}`, { x: cx + 10, y: dy + 196, size: 8, font: fonts.bold, color: C.white });
      page.drawText('Preview   ·   Download PDF', { x: cx + 10, y: dy + 146, size: 6.8, font: fonts.regular, color: C.textMuted });
    }

    // Two-row Footer Wireframe
    drawRoundedPanel(page, dx + 14, dy + 12, dw - 28, 92, {
      fill: rgb(0.015, 0.015, 0.02),
      border: C.border
    });
    page.drawText('XEUSAR  ·  Academic Learning & Collaboration Platform', {
      x: dx + 26,
      y: dy + 84,
      size: 7.2,
      font: fonts.bold,
      color: C.white
    });
    page.drawText('Library · Apps · Share · About · FAQs · Terms · Privacy', {
      x: dx + 258,
      y: dy + 84,
      size: 6.5,
      font: fonts.regular,
      color: C.textMuted
    });
    page.drawLine({
      start: { x: dx + 26, y: dy + 62 },
      end: { x: dx + dw - 26, y: dy + 62 },
      thickness: 0.5,
      color: C.border
    });
    page.drawText('Public peer-shared notes, past papers & browser study tools.', {
      x: dx + 26,
      y: dy + 34,
      size: 6.8,
      font: fonts.regular,
      color: C.textDim
    });
    page.drawText('team@xeusar.online', {
      x: dx + dw - 140,
      y: dy + 34,
      size: 7,
      font: fonts.mono,
      color: C.cyanText
    });
    // Back-to-Top circle clear of email
    page.drawCircle({
      x: dx + dw - 34,
      y: dy + 36,
      size: 10,
      color: C.surfaceAlt,
      borderColor: C.cyan,
      borderWidth: 0.9
    });
    page.drawText('^', { x: dx + dw - 37, y: dy + 33, size: 9, font: fonts.bold, color: C.cyan });

    // Mobile 390px Wireframe (Right)
    page.drawText('MOBILE VIEWPORT (390px)', {
      x: 576,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const mx = 576;
    const my = 60;
    const mw = 226;
    const mh = 445;
    drawRoundedPanel(page, mx, my, mw, mh, { fill: C.bg, border: C.borderBright });

    // Mobile Top Bar
    drawRoundedPanel(page, mx + 10, my + mh - 42, mw - 20, 28, { fill: C.surface, border: C.border });
    page.drawText('XEUSAR', { x: mx + 20, y: my + mh - 31, size: 8, font: fonts.bold, color: C.white });
    page.drawText('Log In', { x: mx + mw - 88, y: my + mh - 31, size: 7, font: fonts.regular, color: C.textMuted });
    drawRoundedPanel(page, mx + mw - 56, my + mh - 37, 38, 16, { fill: C.white, border: C.white });
    page.drawText('Sign Up', { x: mx + mw - 51, y: my + mh - 31, size: 6.2, font: fonts.bold, color: C.black });

    // Mobile Hero
    page.drawText('CONNECT.', { x: mx + 52, y: my + mh - 102, size: 17, font: fonts.bold, color: C.white });
    page.drawText('LEARN. SHARE.', { x: mx + 38, y: my + mh - 122, size: 17, font: fonts.bold, color: C.white });
    drawRoundedPanel(page, mx + 26, my + mh - 166, mw - 52, 22, { fill: C.white, border: C.white });
    page.drawText('EXPLORE MATERIALS', { x: mx + 64, y: my + mh - 158, size: 7, font: fonts.bold, color: C.black });
    drawRoundedPanel(page, mx + 26, my + mh - 196, mw - 52, 22, { fill: C.surfaceAlt, border: C.borderBright });
    page.drawText('WATCH DEMO', { x: mx + 82, y: my + mh - 188, size: 7, font: fonts.bold, color: C.white });

    // Mobile Note Card preview
    drawRoundedPanel(page, mx + 14, my + 84, mw - 28, 128, { fill: C.surface, border: C.border });
    page.drawText('Trending Study Card', { x: mx + 26, y: my + 194, size: 8.5, font: fonts.bold, color: C.white });
    drawRoundedPanel(page, mx + 26, my + 100, mw - 52, 80, { fill: C.surfaceAlt, border: C.border });
    page.drawText('NET-1 Past Paper Archive', { x: mx + 36, y: my + 160, size: 8, font: fonts.bold, color: C.cyanText });
    page.drawText('1-column stacked card flow', { x: mx + 36, y: my + 144, size: 7, font: fonts.regular, color: C.textMuted });

    // Mobile 5-Tab Bottom Dock
    drawRoundedPanel(page, mx + 10, my + 12, mw - 20, 40, { fill: C.surfaceAlt, border: C.borderBright });
    const dockTabs = ['Home', 'Library', 'Apps', 'Settings', 'More'];
    dockTabs.forEach((t, idx) => {
      const tx = mx + 18 + idx * 41;
      if (t === 'Apps') {
        drawRoundedPanel(page, tx - 3, my + 16, 36, 32, { fill: C.cyanSoft, border: C.cyan });
      }
      page.drawText(t, {
        x: tx,
        y: my + 24,
        size: 6.5,
        font: fonts.bold,
        color: t === 'Apps' ? C.cyan : C.textMuted
      });
    });

    drawFooterBar(page, fonts, 'Navbar + VerticalTaskbar + Footer + BackToTopButton');
  }

  // =========================================================================
  // PAGE 4: STUDY LIBRARY & ADAPTABLE PDF VIEWER
  // =========================================================================
  {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawChromeHeader(page, fonts, 4, totalPages, '04 · Study Library & Adaptable PDF Viewer');

    // Left Half: Study Library Wireframe
    page.drawText('STUDY LIBRARY (/library, /past-papers, /subject/:slug)', {
      x: 40,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const lx = 40;
    const ly = 60;
    const lw = 372;
    const lh = 445;
    drawRoundedPanel(page, lx, ly, lw, lh, { fill: C.bg, border: C.borderBright });

    // Left Floating Compact Icon-Only Vertical Taskbar
    drawRoundedPanel(page, lx + 12, ly + 130, 34, 185, { fill: C.surfaceAlt, border: C.borderBright });
    const railIcons = ['<<', 'H', 'L', 'A', 'U'];
    railIcons.forEach((ic, idx) => {
      const iy = ly + 286 - idx * 34;
      const isActive = ic === 'L';
      drawRoundedPanel(page, lx + 17, iy, 24, 24, {
        fill: isActive ? C.cyan : C.surface,
        border: isActive ? C.cyan : C.border
      });
      page.drawText(ic, {
        x: lx + 24,
        y: iy + 8,
        size: 7.5,
        font: fonts.monoBold,
        color: isActive ? C.black : C.textMuted
      });
    });

    // Library Header & Apps Shortcut
    page.drawText('Study Library', { x: lx + 62, y: ly + lh - 40, size: 14, font: fonts.bold, color: C.white });
    drawRoundedPanel(page, lx + lw - 118, ly + lh - 46, 102, 22, { fill: C.surfaceAlt, border: C.border });
    page.drawText('Apps & PDF Editor', { x: lx + lw - 108, y: ly + lh - 38, size: 7, font: fonts.bold, color: C.cyanText });

    // Search row: [+] [Search input /] [Filters v]
    drawRoundedPanel(page, lx + 62, ly + lh - 84, 28, 26, { fill: C.cyan, border: C.cyan });
    page.drawText('+', { x: lx + 72, y: ly + lh - 75, size: 12, font: fonts.bold, color: C.black });
    drawRoundedPanel(page, lx + 96, ly + lh - 84, 188, 26, { fill: C.surface, border: C.border });
    page.drawText('Search courses, titles, or tags...  [/]', {
      x: lx + 106,
      y: ly + lh - 74,
      size: 7.2,
      font: fonts.regular,
      color: C.textDim
    });
    drawRoundedPanel(page, lx + 290, ly + lh - 84, 66, 26, { fill: C.surfaceAlt, border: C.cyan });
    page.drawText('Filters (2)', { x: lx + 300, y: ly + lh - 74, size: 7.2, font: fonts.bold, color: C.cyanText });

    // Note Cards 2x2 grid inside Library
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const nx = lx + 62 + c * 150;
        const ny = ly + 178 - r * 140;
        drawRoundedPanel(page, nx, ny, 140, 128, { fill: C.surface, border: C.border });
        page.drawText('CS-201 · Past Paper', { x: nx + 10, y: ny + 108, size: 6.5, font: fonts.mono, color: C.cyanText });
        page.drawText('Data Structures Final', { x: nx + 10, y: ny + 92, size: 8.2, font: fonts.bold, color: C.white });
        page.drawText('14 pages · 1.8 MB PDF', { x: nx + 10, y: ny + 76, size: 7, font: fonts.regular, color: C.textMuted });
        drawRoundedPanel(page, nx + 10, ny + 12, 58, 20, { fill: C.surfaceAlt, border: C.border });
        page.drawText('Preview', { x: nx + 24, y: ny + 19, size: 6.8, font: fonts.bold, color: C.white });
        drawRoundedPanel(page, nx + 74, ny + 12, 56, 20, { fill: C.cyan, border: C.cyan });
        page.drawText('Download', { x: nx + 84, y: ny + 19, size: 6.8, font: fonts.bold, color: C.black });
      }
    }

    // Right Half: Adaptable PDF Viewer Modal Wireframe
    page.drawText('ADAPTABLE PDF VIEWER (MAXIMIZED + LIVE HiDPI RESCALING)', {
      x: 432,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const vx = 432;
    const vy = 60;
    const vw = 370;
    const vh = 445;
    drawRoundedPanel(page, vx, vy, vw, vh, { fill: C.surface, border: C.cyan });

    // Top Viewer Title Bar
    drawRoundedPanel(page, vx, vy + vh - 34, vw, 34, { fill: C.bg, border: C.border });
    page.drawText('NET-1 Mathematics Solved Paper.pdf', {
      x: vx + 14,
      y: vy + vh - 20,
      size: 8,
      font: fonts.bold,
      color: C.white
    });
    drawRoundedPanel(page, vx + vw - 134, vy + vh - 27, 56, 18, { fill: C.cyan, border: C.cyan });
    page.drawText('Download', { x: vx + vw - 124, y: vy + vh - 21, size: 6.5, font: fonts.bold, color: C.black });
    drawRoundedPanel(page, vx + vw - 72, vy + vh - 27, 44, 18, { fill: C.cyanSoft, border: C.cyan });
    page.drawText('Restore', { x: vx + vw - 64, y: vy + vh - 21, size: 6.5, font: fonts.bold, color: C.cyanText });
    page.drawText('X', { x: vx + vw - 18, y: vy + vh - 21, size: 8, font: fonts.bold, color: C.textMuted });

    // Secondary Control Bar
    drawRoundedPanel(page, vx, vy + vh - 60, vw, 26, { fill: C.surfaceAlt, border: C.border });
    page.drawText('Continuous / Single / Reader', { x: vx + 14, y: vy + vh - 50, size: 7, font: fonts.regular, color: C.textMuted });
    page.drawText('<  1 / 12  >    ·    Fit 185%  [ - / + ]', {
      x: vx + vw - 165,
      y: vy + vh - 50,
      size: 7.2,
      font: fonts.monoBold,
      color: C.cyanText
    });

    // Edge-to-Edge Maximized PDF Sheet inside Viewer
    drawRoundedPanel(page, vx + 24, vy + 74, vw - 48, 296, { fill: C.white, border: C.borderBright });
    page.drawText('HiDPI PDF.js <canvas>', { x: vx + 118, y: vy + 332, size: 11, font: fonts.bold, color: C.black });
    page.drawText('ResizeObserver measures viewport live -> updates canvasScale', {
      x: vx + 68,
      y: vy + 312,
      size: 8,
      font: fonts.regular,
      color: rgb(0.3, 0.35, 0.42)
    });
    for (let l = 0; l < 8; l++) {
      page.drawRectangle({
        x: vx + 48,
        y: vy + 278 - l * 22,
        width: l % 3 === 2 ? 190 : 272,
        height: 7,
        color: rgb(0.84, 0.87, 0.91)
      });
    }

    drawRoundedPanel(page, vx + 14, vy + 14, vw - 28, 46, { fill: C.surfaceAlt, border: C.border });
    drawWrappedText(
      page,
      'Maximize fills 100vw x 100dvh, auto-collapses thumbnails, and scales PDF pages crisply on phones, tablets, and wide monitors.',
      vx + 24,
      vy + 43,
      vw - 48,
      fonts.regular,
      8,
      C.textMuted,
      11.5
    );

    drawFooterBar(page, fonts, 'SearchHeader + VerticalTaskbar + PDFPreviewModal');
  }

  // =========================================================================
  // PAGE 5: APPS LAUNCHER & BUILT-IN PDF EDITOR STUDIO
  // =========================================================================
  {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawChromeHeader(page, fonts, 5, totalPages, '05 · Xeusar Apps Launcher & Built-In PDF Editor');

    // Top-Left: Apps Hub Launcher Wireframe
    page.drawText('XEUSAR APPS LAUNCHER (/apps)', {
      x: 40,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const ax = 40;
    const ay = 278;
    const aw = 290;
    const ah = 228;
    drawRoundedPanel(page, ax, ay, aw, ah, { fill: C.bg, border: C.borderBright });
    page.drawText('Xeusar Apps', { x: ax + 22, y: ay + ah - 36, size: 15, font: fonts.bold, color: C.white });
    page.drawLine({
      start: { x: ax + 22, y: ay + ah - 50 },
      end: { x: ax + aw - 22, y: ay + ah - 50 },
      thickness: 0.6,
      color: C.border
    });

    // Squircle App Icon for PDF Editor
    drawRoundedPanel(page, ax + 26, ay + 82, 76, 76, {
      fill: rgb(0.05, 0.11, 0.16),
      border: C.cyan,
      borderWidth: 1.2
    });
    // Mini PDF sheet inside squircle
    page.drawRectangle({ x: ax + 44, y: ay + 98, width: 34, height: 44, color: C.white });
    page.drawRectangle({ x: ax + 49, y: ay + 131, width: 14, height: 4, color: C.cyan });
    page.drawRectangle({ x: ax + 49, y: ay + 122, width: 22, height: 2.5, color: rgb(0.6, 0.65, 0.72) });
    page.drawRectangle({ x: ax + 49, y: ay + 115, width: 17, height: 2.5, color: rgb(0.75, 0.79, 0.84) });
    page.drawText('PDF Editor', { x: ax + 36, y: ay + 62, size: 9, font: fonts.bold, color: C.white });
    page.drawText('Document Studio', { x: ax + 31, y: ay + 48, size: 7.5, font: fonts.regular, color: C.textDim });

    // Future app slot outline (dotted/subtle conceptual indicator in spec)
    drawRoundedPanel(page, ax + 124, ay + 82, 76, 76, {
      fill: C.surface,
      border: C.border
    });
    page.drawText('+', { x: ax + 157, y: ay + 115, size: 16, font: fonts.regular, color: C.textDim });
    page.drawText('Future Apps', { x: ax + 134, y: ay + 62, size: 8.5, font: fonts.regular, color: C.textDim });

    // Bottom-Left: Engineering Architecture Notes
    drawRoundedPanel(page, 40, 60, 290, 200, { fill: C.surface, border: C.border });
    page.drawText('BUILT-IN LOCAL ENGINE ARCHITECTURE', {
      x: 56,
      y: 236,
      size: 9.5,
      font: fonts.monoBold,
      color: C.cyanText
    });
    const archNotes = [
      '• Zero AI Dependency: Pure pdf-lib + pdfjs-dist execution.',
      '• Unregistered Access: Open to all guests across all devices.',
      '• Text Editing: Inline coordinate-mapped span replacement.',
      '• Page Controls: Add blank pages, merge PDFs, rotate, delete.',
      '• Signatures: Draw canvas ink, type script, or upload PNG.',
      '• Auto Cleanup: Purges temp IndexedDB & server refs on Install.'
    ];
    archNotes.forEach((n, idx) => {
      page.drawText(n, { x: 56, y: 210 - idx * 24, size: 8.2, font: fonts.regular, color: C.textMuted });
    });

    // Right: 3-Pane Interactive PDF Editor Studio Wireframe
    page.drawText('PDF EDITOR WORKSPACE (/apps/pdf-editor)', {
      x: 348,
      y: PAGE_H - 70,
      size: 10,
      font: fonts.monoBold,
      color: C.cyanText
    });

    const ex = 348;
    const ey = 60;
    const ew = 454;
    const eh = 445;
    drawRoundedPanel(page, ex, ey, ew, eh, { fill: C.bg, border: C.borderBright });

    // Top Studio Header
    drawRoundedPanel(page, ex + 10, ey + eh - 42, ew - 20, 30, { fill: C.surface, border: C.border });
    page.drawText('<-  edited-notes.pdf   |   Undo  Redo   |   100% Fit', {
      x: ex + 20,
      y: ey + eh - 30,
      size: 7.5,
      font: fonts.mono,
      color: C.textMuted
    });
    drawRoundedPanel(page, ex + ew - 102, ey + eh - 37, 82, 20, { fill: C.cyan, border: C.cyan });
    page.drawText('Install PDF', { x: ex + ew - 86, y: ey + eh - 30, size: 7.2, font: fonts.bold, color: C.black });

    // Secondary Tools Strip
    drawRoundedPanel(page, ex + 10, ey + eh - 76, ew - 20, 26, { fill: C.surfaceAlt, border: C.border });
    page.drawText('Select · Edit Text · Add Text · Signature · Pen · Highlight · Whiteout · Shapes', {
      x: ex + 20,
      y: ey + eh - 66,
      size: 7,
      font: fonts.regular,
      color: C.white
    });

    // Left Thumbnails Column
    drawRoundedPanel(page, ex + 10, ey + 12, 82, eh - 96, { fill: C.surface, border: C.border });
    page.drawText('Pages (3)', { x: ex + 22, y: ey + eh - 98, size: 7.5, font: fonts.bold, color: C.textMuted });
    for (let p = 0; p < 3; p++) {
      const py = ey + eh - 178 - p * 76;
      drawRoundedPanel(page, ex + 18, py, 66, 66, {
        fill: C.surfaceAlt,
        border: p === 0 ? C.cyan : C.border
      });
      page.drawRectangle({ x: ex + 32, y: py + 16, width: 38, height: 42, color: C.white });
      page.drawText(`Page ${p + 1}`, { x: ex + 36, y: py + 5, size: 6.5, font: fonts.mono, color: p === 0 ? C.cyanText : C.textMuted });
    }

    // Center Editable Canvas
    drawRoundedPanel(page, ex + 100, ey + 12, 232, eh - 96, { fill: rgb(0.03, 0.035, 0.05), border: C.border });
    drawRoundedPanel(page, ex + 120, ey + 44, 192, 290, { fill: C.white, border: C.borderBright });
    page.drawText('Editable PDF Page', { x: ex + 140, y: ey + 306, size: 10, font: fonts.bold, color: C.black });
    // Editable text selection outline
    page.drawRectangle({
      x: ex + 136,
      y: ey + 266,
      width: 158,
      height: 22,
      color: rgb(0.9, 0.99, 1),
      borderColor: C.cyan,
      borderWidth: 1
    });
    page.drawText('Click any PDF text line to edit', { x: ex + 142, y: ey + 274, size: 7.5, font: fonts.regular, color: C.black });
    // Signature stamp preview
    page.drawRectangle({
      x: ex + 142,
      y: ey + 104,
      width: 96,
      height: 36,
      borderColor: C.cyan,
      borderWidth: 0.8
    });
    page.drawText('Signature Stamp', { x: ex + 154, y: ey + 119, size: 8, font: fonts.monoBold, color: rgb(0.03, 0.35, 0.5) });

    // Right Inspector Column
    drawRoundedPanel(page, ex + 340, ey + 12, 104, eh - 96, { fill: C.surface, border: C.border });
    page.drawText('INSPECTOR', { x: ex + 352, y: ey + eh - 98, size: 7.5, font: fonts.monoBold, color: C.cyanText });
    drawRoundedPanel(page, ex + 350, ey + 258, 84, 70, { fill: C.surfaceAlt, border: C.border });
    page.drawText('Text Content', { x: ex + 356, y: ey + 314, size: 6.5, font: fonts.mono, color: C.textDim });
    page.drawText('Helvetica · 13pt', { x: ex + 356, y: ey + 294, size: 6.8, font: fonts.regular, color: C.white });
    drawRoundedPanel(page, ex + 350, ey + 216, 40, 22, { fill: C.surfaceAlt, border: C.border });
    page.drawText('Revert', { x: ex + 358, y: ey + 224, size: 6.5, font: fonts.regular, color: C.white });
    drawRoundedPanel(page, ex + 394, ey + 216, 40, 22, { fill: rgb(0.28, 0.08, 0.12), border: rgb(0.8, 0.25, 0.35) });
    page.drawText('Erase', { x: ex + 404, y: ey + 224, size: 6.5, font: fonts.bold, color: C.white });

    drawFooterBar(page, fonts, 'AppsHubView + PdfEditorWorkspace + pdfEditorEngine');
  }

  const pdfBytes = await pdfDoc.save();
  const outPath = path.resolve('public', 'xeusar-website-ui-design.pdf');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, pdfBytes);
  console.log(`✓ Generated ${outPath} (${(pdfBytes.length / 1024).toFixed(1)} KB, ${pdfDoc.getPageCount()} pages)`);
}

buildUiDesignPdf().catch(err => {
  console.error('Failed to generate UI design PDF:', err);
  process.exit(1);
});
