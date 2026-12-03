import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import type { VariationRow } from "@/app/(dashboard)/variations/types"

function money(value: number): string {
  return value.toLocaleString("en-GB", { style: "currency", currency: "GBP" })
}

/**
 * Adds break opportunities inside very long unbroken tokens (URLs, pasted ids)
 * so jsPDF/autoTable does not let one token push the description column wider.
 */
function softWrapText(text: string): string {
  return (text || "").replace(/\S{35,}/g, (token) =>
    token.replace(/(.{25})/g, "$1 ")
  )
}

/**
 * Generates the variation order as a PDF instead of an HTML/Word .doc.
 *
 * Word's HTML importer auto-expands table cells when a description is long,
 * which pushes the Total column off the right side of the page. PDF autoTable
 * wraps the description inside a fixed-width column and grows the row height
 * instead, so the monetary columns — especially the Total — stay visible.
 */
export function generateVariationPdf(variation: VariationRow): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  const margin = 36
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - margin * 2
  const bottomMargin = 42

  // ── Header ──────────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold")
  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text("VARIATION ORDER", margin, 48)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9.5)
  doc.setTextColor(51, 65, 85)

  const meta = [
    `VO No: ${variation.voNo || "—"}`,
    `Project: ${variation.project || "—"}`,
    `Date: ${variation.date || "—"}`,
    `Site Instruction No: ${variation.siteInstructionNo || "—"}`,
    `Status: ${variation.approvalStatus || "—"}`,
  ]

  let y = 66
  meta.forEach((line) => {
    doc.text(line, margin, y)
    y += 13
  })

  // ── Description of Works ────────────────────────────────────────────────
  y += 6
  if (y > pageHeight - bottomMargin - 24) {
    doc.addPage()
    y = margin + 14
  }

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text("Description of Works:", margin, y)

  y += 14
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9.5)
  doc.setTextColor(30, 41, 59)

  const descriptionLines = doc.splitTextToSize(
    softWrapText(variation.descriptionOfWorks || "—"),
    contentWidth
  )

  for (const line of descriptionLines) {
    if (y > pageHeight - bottomMargin) {
      doc.addPage()
      y = margin + 14
    }
    doc.text(line, margin, y)
    y += 12
  }

  y += 14

  // Leave enough room for the table header before starting autoTable.
  if (y > pageHeight - bottomMargin - 60) {
    doc.addPage()
    y = margin + 14
  }

  // ── Line items ──────────────────────────────────────────────────────────
  const body = (variation.lines || []).map((line, index) => [
    softWrapText(line.siteInstruction || `Item ${index + 1}`),
    money(line.labour),
    money(line.material),
    String(line.qty),
    money((line.labour + line.material) * line.qty),
  ])

  // Column widths total the A4 content width (523pt), leaving a safe margin.
  const columnWidths = [235, 70, 70, 45, 100]
  const tableWidth = columnWidths.reduce((sum, width) => sum + width, 0)

  autoTable(doc, {
    startY: y,
    head: [["Description / Site Instruction", "Labour", "Material", "QTY", "Total"]],
    body,
    foot: [
      [
        { content: "Total Amount", colSpan: 4, styles: { halign: "right" } },
        money(variation.totalAmount),
      ],
    ],
    theme: "grid",
    tableWidth,
    margin: { left: margin, right: margin },
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 4,
      overflow: "linebreak",
      valign: "top",
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [248, 250, 252],
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "left",
      valign: "middle",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: columnWidths[0], halign: "left" },
      1: { cellWidth: columnWidths[1], halign: "right" },
      2: { cellWidth: columnWidths[2], halign: "right" },
      3: { cellWidth: columnWidths[3], halign: "right" },
      4: { cellWidth: columnWidths[4], halign: "right" },
    },
    didDrawPage: () => {
      const pageHeight = doc.internal.pageSize.getHeight()
      doc.setFont("helvetica", "normal")
      doc.setFontSize(7.5)
      doc.setTextColor(100, 116, 139)
      doc.text(
        "This is a generated variation order document.",
        margin,
        pageHeight - 24
      )
    },
  })

  return doc.output("blob")
}
