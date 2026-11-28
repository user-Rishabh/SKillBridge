/**
 * SkillBridge — Note Exporters (Browser-side)
 * Converts TipTap JSON document into designed:
 *   1. Markdown (.md)
 *   2. Plain Text (.txt)
 *   3. HTML (.html)
 *   4. Word (.docx) via docx library
 *   5. PDF (.pdf) via jsPDF
 */

(function () {
  function sanitizeFilename(title) {
    return String(title || 'skillbridge-note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'skillbridge-note';
  }

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatSeconds(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  function buildSubtitle(meta) {
    const parts = [];
    if (meta?.topicTitle) parts.push(`Topic: ${meta.topicTitle}`);
    if (meta?.videoTitle) parts.push(`Video: ${meta.videoTitle}`);
    const dateStr = meta?.dateStr || new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    parts.push(`Date: ${dateStr}`);
    return parts.join('  •  ');
  }

  // ── Inline node helpers ─────────────────────────────────────
  function inlineToPlain(nodes) {
    if (!Array.isArray(nodes)) return '';
    return nodes.map(n => {
      if (n.type === 'text') return n.text || '';
      if (n.type === 'timestamp') return `[${n.attrs?.label || formatSeconds(n.attrs?.seconds)}]`;
      if (n.type === 'hardBreak') return '\n';
      if (n.content) return inlineToPlain(n.content);
      return '';
    }).join('');
  }

  function inlineToMarkdown(nodes) {
    if (!Array.isArray(nodes)) return '';
    return nodes.map(n => {
      if (n.type === 'timestamp') {
        return `[${n.attrs?.label || formatSeconds(n.attrs?.seconds)}]`;
      }
      if (n.type === 'hardBreak') return '  \n';
      if (n.type !== 'text') return n.content ? inlineToMarkdown(n.content) : '';

      let txt = n.text || '';
      const marks = n.marks || [];
      const isCode = marks.some(m => m.type === 'code');
      if (isCode) {
        txt = `\`${txt}\``;
      } else {
        if (marks.some(m => m.type === 'bold')) txt = `**${txt}**`;
        if (marks.some(m => m.type === 'italic')) txt = `*${txt}*`;
        if (marks.some(m => m.type === 'underline')) txt = `<u>${txt}</u>`;
        if (marks.some(m => m.type === 'highlight')) txt = `==${txt}==`;
      }
      const linkMark = marks.find(m => m.type === 'link');
      if (linkMark && linkMark.attrs?.href) {
        txt = `[${txt}](${linkMark.attrs.href})`;
      }
      return txt;
    }).join('');
  }

  function inlineToHtml(nodes) {
    if (!Array.isArray(nodes)) return '';
    return nodes.map(n => {
      if (n.type === 'timestamp') {
        const label = n.attrs?.label || formatSeconds(n.attrs?.seconds);
        return `<span class="ts-chip">[${escapeHtml(label)}]</span>`;
      }
      if (n.type === 'hardBreak') return '<br>';
      if (n.type !== 'text') return n.content ? inlineToHtml(n.content) : '';

      let out = escapeHtml(n.text || '');
      const marks = n.marks || [];
      if (marks.some(m => m.type === 'code')) out = `<code>${out}</code>`;
      if (marks.some(m => m.type === 'highlight')) out = `<mark>${out}</mark>`;
      if (marks.some(m => m.type === 'bold')) out = `<strong>${out}</strong>`;
      if (marks.some(m => m.type === 'italic')) out = `<em>${out}</em>`;
      if (marks.some(m => m.type === 'underline')) out = `<u>${out}</u>`;
      const linkMark = marks.find(m => m.type === 'link');
      if (linkMark && linkMark.attrs?.href) {
        out = `<a href="${escapeHtml(linkMark.attrs.href)}">${out}</a>`;
      }
      return out;
    }).join('');
  }

  // ── 1. Markdown (.md) ───────────────────────────────────────
  function toMarkdown(docJson, meta) {
    const title = meta?.title || 'Untitled note';
    const subtitle = buildSubtitle(meta);
    const lines = [`# ${title}`, '', `*${subtitle}*`, '', '---', ''];

    const walkBlocks = (blocks, indent = '') => {
      (blocks || []).forEach(node => {
        switch (node.type) {
          case 'heading': {
            const lvl = Math.min(Math.max(node.attrs?.level || 2, 1), 6);
            lines.push(`${'#'.repeat(lvl)} ${inlineToMarkdown(node.content)}`, '');
            break;
          }
          case 'paragraph': {
            const txt = inlineToMarkdown(node.content);
            lines.push(`${indent}${txt}`, '');
            break;
          }
          case 'bulletList': {
            (node.content || []).forEach(li => {
              const firstPara = li.content?.[0];
              lines.push(`${indent}- ${inlineToMarkdown(firstPara?.content)}`);
              if ((li.content || []).length > 1) {
                walkBlocks(li.content.slice(1), indent + '  ');
              }
            });
            lines.push('');
            break;
          }
          case 'orderedList': {
            (node.content || []).forEach((li, idx) => {
              const firstPara = li.content?.[0];
              lines.push(`${indent}${idx + 1}. ${inlineToMarkdown(firstPara?.content)}`);
              if ((li.content || []).length > 1) {
                walkBlocks(li.content.slice(1), indent + '   ');
              }
            });
            lines.push('');
            break;
          }
          case 'taskList': {
            (node.content || []).forEach(ti => {
              const checked = ti.attrs?.checked ? 'x' : ' ';
              const firstPara = ti.content?.[0];
              lines.push(`${indent}- [${checked}] ${inlineToMarkdown(firstPara?.content)}`);
            });
            lines.push('');
            break;
          }
          case 'codeBlock': {
            const lang = node.attrs?.language || '';
            const code = inlineToPlain(node.content);
            lines.push('```' + lang, code, '```', '');
            break;
          }
          case 'horizontalRule': {
            lines.push('---', '');
            break;
          }
          default:
            if (node.content) walkBlocks(node.content, indent);
        }
      });
    };

    walkBlocks(docJson?.content || []);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  // ── 2. Plain Text (.txt) ────────────────────────────────────
  function toPlainText(docJson, meta) {
    const title = meta?.title || 'Untitled note';
    const subtitle = buildSubtitle(meta);
    const lines = [title, '='.repeat(Math.min(title.length, 60)), subtitle, '-'.repeat(60), ''];

    const walkBlocks = (blocks, indent = '') => {
      (blocks || []).forEach(node => {
        switch (node.type) {
          case 'heading': {
            const txt = inlineToPlain(node.content);
            lines.push(txt.toUpperCase(), '');
            break;
          }
          case 'paragraph': {
            lines.push(`${indent}${inlineToPlain(node.content)}`, '');
            break;
          }
          case 'bulletList': {
            (node.content || []).forEach(li => {
              const firstPara = li.content?.[0];
              lines.push(`${indent}• ${inlineToPlain(firstPara?.content)}`);
            });
            lines.push('');
            break;
          }
          case 'orderedList': {
            (node.content || []).forEach((li, idx) => {
              const firstPara = li.content?.[0];
              lines.push(`${indent}${idx + 1}. ${inlineToPlain(firstPara?.content)}`);
            });
            lines.push('');
            break;
          }
          case 'taskList': {
            (node.content || []).forEach(ti => {
              const box = ti.attrs?.checked ? '[x]' : '[ ]';
              const firstPara = ti.content?.[0];
              lines.push(`${indent}${box} ${inlineToPlain(firstPara?.content)}`);
            });
            lines.push('');
            break;
          }
          case 'codeBlock': {
            const code = inlineToPlain(node.content);
            lines.push('--- CODE ---', code, '------------', '');
            break;
          }
          case 'horizontalRule': {
            lines.push('----------------------------------------', '');
            break;
          }
          default:
            if (node.content) walkBlocks(node.content, indent);
        }
      });
    };

    walkBlocks(docJson?.content || []);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  // ── 3. Designed HTML (.html) ────────────────────────────────
  function toHtmlDocument(docJson, meta) {
    const title = meta?.title || 'Untitled note';
    const subtitle = buildSubtitle(meta);

    const renderBlocks = (blocks) => (blocks || []).map(node => {
      switch (node.type) {
        case 'heading': {
          const lvl = Math.min(Math.max(node.attrs?.level || 2, 1), 4);
          return `<h${lvl}>${inlineToHtml(node.content)}</h${lvl}>`;
        }
        case 'paragraph':
          return `<p>${inlineToHtml(node.content)}</p>`;
        case 'bulletList':
          return `<ul>${(node.content || []).map(li => `<li>${renderBlocks(li.content)}</li>`).join('')}</ul>`;
        case 'orderedList':
          return `<ol>${(node.content || []).map(li => `<li>${renderBlocks(li.content)}</li>`).join('')}</ol>`;
        case 'taskList':
          return `<ul class="checklist">${(node.content || []).map(ti => {
            const checked = ti.attrs?.checked ? 'checked' : '';
            return `<li><input type="checkbox" disabled ${checked}> <span>${renderBlocks(ti.content)}</span></li>`;
          }).join('')}</ul>`;
        case 'codeBlock':
          return `<pre><code>${escapeHtml(inlineToPlain(node.content))}</code></pre>`;
        case 'horizontalRule':
          return '<hr>';
        default:
          return node.content ? renderBlocks(node.content) : '';
      }
    }).join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #FDF8F3; color: #3D2B1F; margin: 0; padding: 36px 20px; line-height: 1.65; }
    .page { max-width: 760px; margin: 0 auto; background: #FFFCF8; border: 1px solid #EAE0D5; border-radius: 18px; padding: 36px 40px; box-shadow: 0 8px 28px rgba(43,27,16,0.05); }
    h1.doc-title { margin: 0 0 6px; font-size: 28px; color: #1A1512; }
    .doc-sub { margin: 0 0 22px; font-size: 13px; color: #8C7C6F; border-bottom: 1px solid #EAE0D5; padding-bottom: 14px; }
    h1, h2, h3, h4 { color: #1A1512; margin: 22px 0 8px; }
    p { margin: 0 0 12px; }
    ul, ol { margin: 0 0 14px; padding-left: 22px; }
    ul.checklist { list-style: none; padding-left: 4px; }
    ul.checklist li { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
    ul.checklist p { display: inline; margin: 0; }
    code { background: #F5EDE4; border: 1px solid #E8DDD1; padding: 1px 6px; border-radius: 6px; font-size: 13px; font-family: ui-monospace, monospace; }
    pre { background: #FAF5EE; border: 1px solid #E8DDD1; border-radius: 12px; padding: 14px 16px; overflow-x: auto; margin: 14px 0; }
    pre code { background: transparent; border: none; padding: 0; }
    mark { background: #FFF2C2; padding: 1px 4px; border-radius: 4px; }
    .ts-chip { display: inline-block; background: #F4E6D8; color: #6B4226; font-weight: 700; font-size: 12px; padding: 1px 7px; border-radius: 999px; }
    hr { border: none; border-top: 1px solid #EAE0D5; margin: 20px 0; }
    a { color: #B45A2A; }
  </style>
</head>
<body>
  <main class="page">
    <h1 class="doc-title">${escapeHtml(title)}</h1>
    <p class="doc-sub">${escapeHtml(subtitle)}</p>
    ${renderBlocks(docJson?.content || [])}
  </main>
</body>
</html>`;
  }

  // ── 4. Word (.docx) ─────────────────────────────────────────
  async function toDocxBlob(docJson, meta) {
    const docx = await import('https://esm.sh/docx@8.5.0');
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, BorderStyle } = docx;

    const buildTextRuns = (nodes, extraOpts = {}) => {
      if (!Array.isArray(nodes) || nodes.length === 0) return [new TextRun('')];
      const runs = [];
      nodes.forEach(n => {
        if (n.type === 'timestamp') {
          const lbl = `[${n.attrs?.label || formatSeconds(n.attrs?.seconds)}]`;
          runs.push(new TextRun({ text: lbl, bold: true, color: '6B4226', ...extraOpts }));
          return;
        }
        if (n.type === 'hardBreak') {
          runs.push(new TextRun({ break: 1 }));
          return;
        }
        if (n.type !== 'text') return;
        const marks = n.marks || [];
        const isCode = marks.some(m => m.type === 'code');
        const isHighlight = marks.some(m => m.type === 'highlight');
        runs.push(new TextRun({
          text: n.text || '',
          bold: marks.some(m => m.type === 'bold'),
          italics: marks.some(m => m.type === 'italic'),
          underline: marks.some(m => m.type === 'underline') ? {} : undefined,
          highlight: isHighlight ? 'yellow' : undefined,
          font: isCode ? 'Courier New' : 'Calibri',
          shading: isCode ? { fill: 'F5EDE4' } : undefined,
          ...extraOpts
        }));
      });
      return runs;
    };

    const children = [
      new Paragraph({
        text: meta?.title || 'Untitled note',
        heading: HeadingLevel.TITLE,
        spacing: { after: 100 }
      }),
      new Paragraph({
        children: [new TextRun({ text: buildSubtitle(meta), color: '8C7C6F', size: 20, italics: true })],
        spacing: { after: 240 },
        border: { bottom: { color: 'E8DDD1', space: 8, style: BorderStyle.SINGLE, size: 6 } }
      })
    ];

    const headingMap = {
      1: HeadingLevel.HEADING_1,
      2: HeadingLevel.HEADING_2,
      3: HeadingLevel.HEADING_3
    };

    (docJson?.content || []).forEach(node => {
      switch (node.type) {
        case 'heading': {
          const lvl = node.attrs?.level || 2;
          children.push(new Paragraph({
            children: buildTextRuns(node.content),
            heading: headingMap[lvl] || HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 100 }
          }));
          break;
        }
        case 'paragraph':
          children.push(new Paragraph({
            children: buildTextRuns(node.content),
            spacing: { after: 120 }
          }));
          break;
        case 'bulletList':
          (node.content || []).forEach(li => {
            const p = li.content?.[0];
            children.push(new Paragraph({
              children: buildTextRuns(p?.content),
              bullet: { level: 0 },
              spacing: { after: 60 }
            }));
          });
          break;
        case 'orderedList':
          (node.content || []).forEach((li, idx) => {
            const p = li.content?.[0];
            children.push(new Paragraph({
              children: [new TextRun({ text: `${idx + 1}. `, bold: true }), ...buildTextRuns(p?.content)],
              indent: { left: 360 },
              spacing: { after: 60 }
            }));
          });
          break;
        case 'taskList':
          (node.content || []).forEach(ti => {
            const box = ti.attrs?.checked ? '[x] ' : '[ ] ';
            const p = ti.content?.[0];
            children.push(new Paragraph({
              children: [new TextRun({ text: box, bold: true }), ...buildTextRuns(p?.content)],
              indent: { left: 360 },
              spacing: { after: 60 }
            }));
          });
          break;
        case 'codeBlock': {
          const codeLines = inlineToPlain(node.content).split('\n');
          codeLines.forEach(line => {
            children.push(new Paragraph({
              children: [new TextRun({ text: line || ' ', font: 'Courier New', size: 19 })],
              shading: { fill: 'FAF5EE' },
              indent: { left: 240 },
              spacing: { after: 20 }
            }));
          });
          children.push(new Paragraph({ text: '', spacing: { after: 100 } }));
          break;
        }
        case 'horizontalRule':
          children.push(new Paragraph({
            text: '',
            border: { bottom: { color: 'E8DDD1', space: 6, style: BorderStyle.SINGLE, size: 6 } },
            spacing: { before: 120, after: 120 }
          }));
          break;
      }
    });

    const doc = new Document({
      sections: [{ children }]
    });
    return Packer.toBlob(doc);
  }

  // ── 5. PDF (.pdf) ───────────────────────────────────────────
  function toPdfBlob(docJson, meta) {
    const jsPDF = window.jspdf?.jsPDF;
    if (!jsPDF) {
      throw new Error('PDF library is still loading. Please try again.');
    }

    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 46;
    const maxWidth = pageWidth - margin * 2;
    let y = 52;

    const ensureSpace = (needed = 24) => {
      if (y + needed > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
    };

    const writeWrapped = (text, { font = 'helvetica', style = 'normal', size = 11, color = [61, 43, 31], xOffset = 0, lineHeight = 16 } = {}) => {
      pdf.setFont(font, style);
      pdf.setFontSize(size);
      pdf.setTextColor(...color);
      const lines = pdf.splitTextToSize(text || '', maxWidth - xOffset);
      lines.forEach(line => {
        ensureSpace(lineHeight);
        pdf.text(line, margin + xOffset, y);
        y += lineHeight;
      });
    };

    // Title + Subtitle
    writeWrapped(meta?.title || 'Untitled note', { style: 'bold', size: 20, color: [26, 21, 18], lineHeight: 26 });
    y += 2;
    writeWrapped(buildSubtitle(meta), { size: 9.5, color: [140, 124, 111], lineHeight: 14 });
    y += 6;
    pdf.setDrawColor(232, 221, 209);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 18;

    (docJson?.content || []).forEach(node => {
      switch (node.type) {
        case 'heading': {
          const lvl = node.attrs?.level || 2;
          const sz = lvl === 1 ? 16 : lvl === 2 ? 14 : 12;
          y += 6;
          writeWrapped(inlineToPlain(node.content), { style: 'bold', size: sz, color: [26, 21, 18], lineHeight: sz + 6 });
          y += 4;
          break;
        }
        case 'paragraph': {
          const txt = inlineToPlain(node.content);
          if (txt) {
            writeWrapped(txt, { size: 11, lineHeight: 16 });
            y += 6;
          }
          break;
        }
        case 'bulletList':
          (node.content || []).forEach(li => {
            const p = li.content?.[0];
            writeWrapped(`•  ${inlineToPlain(p?.content)}`, { size: 11, xOffset: 12, lineHeight: 16 });
          });
          y += 6;
          break;
        case 'orderedList':
          (node.content || []).forEach((li, idx) => {
            const p = li.content?.[0];
            writeWrapped(`${idx + 1}.  ${inlineToPlain(p?.content)}`, { size: 11, xOffset: 12, lineHeight: 16 });
          });
          y += 6;
          break;
        case 'taskList':
          (node.content || []).forEach(ti => {
            const box = ti.attrs?.checked ? '[x]' : '[ ]';
            const p = ti.content?.[0];
            writeWrapped(`${box}  ${inlineToPlain(p?.content)}`, { size: 11, xOffset: 12, lineHeight: 16 });
          });
          y += 6;
          break;
        case 'codeBlock': {
          const codeLines = inlineToPlain(node.content).split('\n');
          pdf.setFont('courier', 'normal');
          pdf.setFontSize(9.5);
          const blockHeight = codeLines.length * 13 + 16;
          ensureSpace(Math.min(blockHeight, 120));
          pdf.setFillColor(250, 245, 238);
          pdf.setDrawColor(232, 221, 209);
          const boxStartY = y - 10;
          const wrappedAll = [];
          codeLines.forEach(cl => {
            const split = pdf.splitTextToSize(cl || ' ', maxWidth - 20);
            split.forEach(s => wrappedAll.push(s));
          });
          const actualHeight = wrappedAll.length * 13 + 16;
          if (boxStartY + actualHeight <= pageHeight - margin) {
            pdf.roundedRect(margin, boxStartY, maxWidth, actualHeight, 6, 6, 'FD');
          }
          pdf.setTextColor(26, 21, 18);
          wrappedAll.forEach(wl => {
            ensureSpace(14);
            pdf.text(wl, margin + 10, y + 2);
            y += 13;
          });
          y += 14;
          break;
        }
        case 'horizontalRule':
          ensureSpace(16);
          pdf.setDrawColor(232, 221, 209);
          pdf.line(margin, y, pageWidth - margin, y);
          y += 14;
          break;
      }
    });

    return pdf.output('blob');
  }

  function triggerDownload(blobOrString, filename, mimeType) {
    const blob = blobOrString instanceof Blob
      ? blobOrString
      : new Blob([blobOrString], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportNote(format, docJson, meta) {
    const base = sanitizeFilename(meta?.title);
    if (format === 'md') {
      triggerDownload(toMarkdown(docJson, meta), `${base}.md`, 'text/markdown;charset=utf-8');
    } else if (format === 'txt') {
      triggerDownload(toPlainText(docJson, meta), `${base}.txt`, 'text/plain;charset=utf-8');
    } else if (format === 'html') {
      triggerDownload(toHtmlDocument(docJson, meta), `${base}.html`, 'text/html;charset=utf-8');
    } else if (format === 'docx') {
      const blob = await toDocxBlob(docJson, meta);
      triggerDownload(blob, `${base}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    } else if (format === 'pdf') {
      const blob = toPdfBlob(docJson, meta);
      triggerDownload(blob, `${base}.pdf`, 'application/pdf');
    }
  }

  window.NoteExporters = {
    formatSeconds,
    toMarkdown,
    toPlainText,
    toHtmlDocument,
    toDocxBlob,
    toPdfBlob,
    exportNote
  };
})();
