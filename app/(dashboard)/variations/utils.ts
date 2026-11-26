import { VariationLine, VariationFormData, VariationRow } from "./types"

export const ALL_USERS = [
  { id: "sm", name: "Site Manager", initials: "SM", color: "bg-emerald-600 text-white" },
  { id: "jw", name: "John Watson", initials: "JW", color: "bg-indigo-600 text-white" },
  { id: "er", name: "Emily Rose", initials: "ER", color: "bg-rose-600 text-white" },
  { id: "mj", name: "Mark Jones", initials: "MJ", color: "bg-amber-600 text-white" },
  { id: "alison", name: "Alison Tylor", initials: "AT", color: "bg-blue-600 text-white" },
  { id: "alex", name: "Alex Wanchis", initials: "AW", color: "bg-violet-600 text-white" },
  { id: "chanu", name: "Chanu Clap", initials: "CC", color: "bg-teal-600 text-white" },
  { id: "provin", name: "Provin Kumar", initials: "PK", color: "bg-orange-600 text-white" },
]

export const initialRows: VariationRow[] = [
  {
    id: "1", voNo: "VO001", date: "2024-01-12", variationSheetNumber: "A",
    project: "Project A", projectId: "",
    siteInstructionNo: "SI21654321012",
    descriptionOfWorks: "Additional steelwork to level 3",
    createdBy: "John Watson", lines: [], totalAmount: 4500,
    evidence: "", comments: "Approved by site manager",
    assignedUserIds: ["sm", "jw"], approvalStatus: "Approved",
    approvedBy: "Commercial Manager", submittedToClient: true, signedByClient: true,
  },
  {
    id: "2", voNo: "VO002", date: "2024-01-12", variationSheetNumber: "B",
    project: "Project B", projectId: "",
    siteInstructionNo: "SI24654321019",
    descriptionOfWorks: "Revised drainage layout",
    createdBy: "Emily Rose", lines: [], totalAmount: 2800,
    evidence: "", comments: "",
    assignedUserIds: ["er"], approvalStatus: "Pending",
    approvedBy: "", submittedToClient: false, signedByClient: false,
  },
  {
    id: "3", voNo: "VO003", date: "2024-01-12", variationSheetNumber: "C",
    project: "Project C", projectId: "",
    siteInstructionNo: "SI24654321070",
    descriptionOfWorks: "Extra cabling runs to plant room",
    createdBy: "Mark Jones", lines: [], totalAmount: 1200,
    evidence: "", comments: "Awaiting client sign-off",
    assignedUserIds: ["mj", "alison"], approvalStatus: "Approved",
    approvedBy: "Commercial Manager", submittedToClient: true, signedByClient: false,
  },
  {
    id: "4", voNo: "VO004", date: "2024-01-12", variationSheetNumber: "D",
    project: "Project A", projectId: "",
    siteInstructionNo: "SI24659091030",
    descriptionOfWorks: "Temporary works for access platform",
    createdBy: "Alex Wanchis", lines: [], totalAmount: 3600,
    evidence: "", comments: "",
    assignedUserIds: ["alex"], approvalStatus: "Rejected",
    approvedBy: "Commercial Manager", submittedToClient: false, signedByClient: false,
  },
]


export const summaryMetrics = [
  { label: "Variations", value: "£12,100" },
  { label: "Approved", value: "2", valueColor: "green" as const },
  { label: "Awaiting Approval", value: "1", valueColor: "red" as const },
  { label: "Submitted to Client", value: "2" },
  { label: "Signed by Client", value: "1" },
]

export const PROJECTS = ["Project A", "Project B", "Project C"]

export const emptyLine = (): VariationLine => ({
  no: "", siteInstruction: "", workArea: "", workSection: "",
  labour: 0, labourTarget: 0, material: 0, qty: 1,
})

export const defaultForm = (): VariationFormData => ({
  project: "", siteInstructionNo: "", attentionOf: "",
  descriptionOfWorks: "", lines: [emptyLine()], comments: "", evidence: null,
})

export function lineTotal(l: VariationLine) {
  return (l.labour + l.material) * l.qty
}

export function formatGBP(n: number) {
  return n.toLocaleString("en-GB", { style: "currency", currency: "GBP" })
}

function formatDocText(text: string) {
  // Word ignores CSS `word-break`/`overflow-wrap`, so a single long unbroken
  // token (URL, pasted id, etc.) makes the table grow horizontally and pushes
  // the Total column off the page. Insert zero-width break opportunities in
  // long tokens before escaping so Word wraps them onto the next line instead.
  const raw = (text || "—").replace(/\S{20,}/g, (token) =>
    token.replace(/(.{12})/g, "$1\u200B")
  )

  // Escape for the Word/HTML document, then add <br/> for real newlines.
  const escaped = raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")

  return escaped.replace(/\r?\n/g, "<br/>")
}

export function buildVariationDocHtml(variation: VariationRow) {
  const rows = variation.lines.map((l, i) => `
    <tr>
      <td class="col-desc" style="width: 190pt; text-align: left; vertical-align: top; white-space: normal; word-wrap: break-word; overflow-wrap: break-word; padding: 4pt;">
        ${formatDocText(l.siteInstruction || `Item ${i + 1}`)}
      </td>
      <td class="col-num" style="width: 68pt; text-align: right; vertical-align: top; white-space: nowrap; padding: 4pt;">${formatGBP(l.labour)}</td>
      <td class="col-num" style="width: 68pt; text-align: right; vertical-align: top; white-space: nowrap; padding: 4pt;">${formatGBP(l.material)}</td>
      <td class="col-qty" style="width: 36pt; text-align: right; vertical-align: top; white-space: nowrap; padding: 4pt;">${l.qty}</td>
      <td class="col-total" style="width: 98pt; text-align: right; vertical-align: top; white-space: nowrap; padding: 4pt; font-weight: bold;">${formatGBP((l.labour + l.material) * l.qty)}</td>
    </tr>
  `).join("")

  return `<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
  <head>
    <meta charset="utf-8" />
    <title>Variation ${variation.voNo}</title>
    <!--[if gte mso 9]>
    <xml>
      <w:WordDocument>
        <w:View>Print</w:View>
        <w:Zoom>100</w:Zoom>
        <w:DoNotOptimizeForBrowser/>
      </w:WordDocument>
    </xml>
    <![endif]-->
    <style>
      @page Section1 {
        size: 595.3pt 841.9pt; /* A4 Portrait */
        margin: 36pt 36pt 36pt 36pt;
        mso-header-margin: 35.4pt;
        mso-footer-margin: 35.4pt;
        mso-paper-source: 0;
      }
      div.Section1 {
        page: Section1;
      }
      body {
        font-family: Calibri, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        color: #111;
        font-size: 10pt;
        margin: 0;
        padding: 0;
      }
      .container {
        width: 500pt;
      }
      h1 { margin: 0 0 12pt; font-size: 18pt; font-weight: bold; color: #0f172a; }
      .meta { margin: 0 0 12pt; font-size: 10pt; line-height: 1.6; color: #334155; }
      .desc-box {
        width: 478pt;
        margin: 16pt 0;
        padding: 10pt;
        background-color: #f8fafc;
        border: 1pt solid #e2e8f0;
        white-space: normal;
        word-wrap: break-word;
        overflow-wrap: break-word;
        line-height: 1.45;
      }
      hr { border: none; border-top: 1pt solid #ddd; margin: 16pt 0; }
      table.var-table {
        width: 500pt;
        table-layout: fixed;
        mso-table-layout-alt: fixed;
        border-collapse: collapse;
        font-size: 9.5pt;
        margin-top: 16pt;
        mso-table-lspace: 0pt;
        mso-table-rspace: 0pt;
      }
      table.var-table th {
        border-bottom: 2pt solid #0f172a;
        padding: 4pt;
        font-size: 9pt;
        text-transform: uppercase;
        letter-spacing: 0.5pt;
        background-color: #f1f5f9;
        font-weight: bold;
        vertical-align: bottom;
        white-space: normal;
      }
      table.var-table td {
        border-bottom: 1pt solid #e2e8f0;
        padding: 4pt;
        vertical-align: top;
        white-space: normal;
        word-wrap: break-word;
        overflow-wrap: break-word;
      }
      .col-desc {
        text-align: left;
        white-space: normal;
        word-wrap: break-word;
        overflow-wrap: break-word;
        line-height: 1.35;
      }
      .col-num,
      .col-qty,
      .col-total {
        text-align: right;
        white-space: nowrap;
      }
      table.var-table tfoot td {
        border-top: 2pt solid #0f172a;
        padding: 8pt 4pt;
        font-weight: bold;
      }
    </style>
  </head>
  <body>
    <div class="Section1">
      <div class="container">
        <h1>VARIATION ORDER</h1>
        <div class="meta">
          <div><strong>VO No:</strong> ${variation.voNo}</div>
          <div><strong>Project:</strong> ${variation.project}</div>
          <div><strong>Date:</strong> ${variation.date}</div>
          <div><strong>Site Instruction No:</strong> ${formatDocText(variation.siteInstructionNo || "—").replace(/<br\/>/g, " ")}</div>
          <div><strong>Status:</strong> ${variation.approvalStatus}</div>
        </div>
        <hr />
        <div class="desc-box">
          <strong>Description of Works:</strong><br/>
          ${formatDocText(variation.descriptionOfWorks)}
        </div>
        <table class="var-table" cellpadding="0" cellspacing="0">
          <colgroup>
            <col style="width: 190pt;" />
            <col style="width: 68pt;" />
            <col style="width: 68pt;" />
            <col style="width: 36pt;" />
            <col style="width: 98pt;" />
          </colgroup>
          <thead>
            <tr>
              <th class="col-desc" style="text-align: left; white-space: normal;">Description / Site Instruction</th>
              <th class="col-num" style="text-align: right; white-space: nowrap;">Labour</th>
              <th class="col-num" style="text-align: right; white-space: nowrap;">Material</th>
              <th class="col-qty" style="text-align: right; white-space: nowrap;">QTY</th>
              <th class="col-total" style="text-align: right; white-space: nowrap;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" style="text-align: right; font-weight: bold; border-top: 2pt solid #0f172a; padding: 8pt 4pt;">Total Amount</td>
              <td class="col-total" style="text-align: right; font-weight: bold; border-top: 2pt solid #0f172a; padding: 8pt 4pt; white-space: nowrap;">${formatGBP(variation.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
        <p style="margin-top: 24pt; font-size: 9pt; color: #64748b;">
          This is a generated variation order document.
        </p>
      </div>
    </div>
  </body>
</html>`
}
