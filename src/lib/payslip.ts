import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, formatDate } from "./format";

export interface PayslipData {
  business: { name: string; logo_url?: string | null; address?: string | null; phone?: string | null; email?: string | null };
  employee: { code?: string | null; full_name: string; position?: string | null; department?: string | null; bank_account?: string | null };
  payment: {
    code?: string | null;
    period_start: string;
    period_end: string;
    payment_date: string;
    payment_method: string;
    basic_salary: number;
    bonuses: number;
    deductions: number;
    net_pay: number;
    notes?: string | null;
  };
  currency: string;
}

export function generatePayslipPDF(data: PayslipData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(data.business.name, 40, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  let y = 65;
  if (data.business.address) { doc.text(data.business.address, 40, y); y += 12; }
  if (data.business.phone || data.business.email) {
    doc.text([data.business.phone, data.business.email].filter(Boolean).join("  ·  "), 40, y);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("PAYSLIP", W - 40, 50, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Ref: ${data.payment.code ?? "—"}`, W - 40, 65, { align: "right" });
  doc.text(`Issued: ${formatDate(data.payment.payment_date)}`, W - 40, 78, { align: "right" });

  // Employee block
  autoTable(doc, {
    startY: 110,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 4 },
    body: [
      ["Employee", data.employee.full_name, "Employee ID", data.employee.code ?? "—"],
      ["Position", data.employee.position ?? "—", "Department", data.employee.department ?? "—"],
      ["Period", `${formatDate(data.payment.period_start)} → ${formatDate(data.payment.period_end)}`, "Pay Method", data.payment.payment_method],
    ],
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 80 },
      2: { fontStyle: "bold", cellWidth: 90 },
    },
  });

  const cur = data.currency;
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 16,
    head: [["Description", "Amount"]],
    body: [
      ["Basic Salary", formatCurrency(data.payment.basic_salary, cur)],
      ["Bonuses / Allowances", formatCurrency(data.payment.bonuses, cur)],
      ["Deductions", `- ${formatCurrency(data.payment.deductions, cur)}`],
    ],
    foot: [["NET PAY", formatCurrency(data.payment.net_pay, cur)]],
    theme: "striped",
    headStyles: { fillColor: [30, 30, 30] },
    footStyles: { fillColor: [212, 175, 55], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 12 },
    columnStyles: { 1: { halign: "right" } },
  });

  let yy = (doc as any).lastAutoTable.finalY + 30;
  if (data.payment.notes) {
    doc.setFontSize(9);
    doc.text(`Notes: ${data.payment.notes}`, 40, yy);
    yy += 20;
  }

  // Signatures
  const sigY = Math.max(yy + 40, doc.internal.pageSize.getHeight() - 110);
  doc.setDrawColor(150);
  doc.line(60, sigY, 220, sigY);
  doc.line(W - 220, sigY, W - 60, sigY);
  doc.setFontSize(9);
  doc.text("Employee Signature", 60, sigY + 14);
  doc.text("Authorised Signatory", W - 220, sigY + 14);

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text("This is a computer-generated payslip.", W / 2, doc.internal.pageSize.getHeight() - 30, { align: "center" });

  doc.save(`payslip-${data.payment.code ?? data.employee.full_name.replace(/\s+/g, "-")}.pdf`);
}
