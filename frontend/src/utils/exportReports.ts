import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

/** Exports tabular records to an Excel (.xlsx) workbook. */
export function exportToExcel(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, string | number | boolean | undefined>>,
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

/** Exports tabular data to PDF styled in the warm coral & charcoal Vaaksetu palette. */
export function exportToPdf(
  filename: string,
  title: string,
  subtitle: string,
  columns: string[],
  rows: Array<Array<string | number>>,
) {
  const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' });
  doc.setFillColor(216, 90, 48); // #D85A30 coral header matching UI
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(`Vaaksetu — ${title}`, 14, 11);
  doc.setFontSize(9);
  doc.text(`${subtitle}   |   Generated: ${new Date().toLocaleString()}`, 14, 18);

  autoTable(doc, {
    startY: 30,
    head: [columns],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [44, 44, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 245, 238] },
  });

  doc.setFontSize(7.5);
  doc.setTextColor(120, 118, 112);
  doc.text(
    'Vaaksetu Community Healthcare Management System — Manually recorded data only. Consult a qualified doctor for medical advice.',
    14,
    doc.internal.pageSize.getHeight() - 8,
  );

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

/** Generates a printable Digital Patient Health Card PDF. */
export function exportPatientHealthCardPdf(patient: {
  memberId: string;
  fullName: string;
  gender: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  contactNumber?: string;
  specialCareRequirement?: string;
  healthHistory?: string;
  householdId?: string;
  village?: string;
  wardNumber?: string;
  ashaWorkerName?: string;
  consentGiven?: boolean;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  doc.setFillColor(216, 90, 48);
  doc.rect(0, 0, 148, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('Vaaksetu — Digital Health Card', 10, 12);
  doc.setFontSize(9);
  doc.text('Community Healthcare Management System', 10, 19);
  doc.text(`ID: ${patient.memberId}`, 110, 12);

  doc.setTextColor(44, 44, 42);
  doc.setFontSize(13);
  doc.text(patient.fullName, 10, 40);

  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48, fillColor: [241, 239, 232] } },
    body: [
      ['Patient ID', patient.memberId],
      ['Household ID', patient.householdId || '—'],
      ['Village / Ward', `${patient.village || '—'} ${patient.wardNumber ? `(${patient.wardNumber})` : ''}`],
      ['Gender', patient.gender || '—'],
      ['Date of Birth', formatShortDate(patient.dateOfBirth)],
      ['Blood Group', patient.bloodGroup || 'Not recorded'],
      ['Contact Number', patient.contactNumber || '—'],
      ['Special Care Category', patient.specialCareRequirement || 'None'],
      ['Health History Notes', patient.healthHistory || 'None recorded'],
      ['Assigned ASHA Worker', patient.ashaWorkerName || '—'],
      ['Consent Status', patient.consentGiven !== false ? 'Granted' : 'Revoked / Pending'],
    ],
  });

  doc.setFontSize(7.5);
  doc.setTextColor(120, 118, 112);
  doc.text(
    'This card displays manually entered records verified by authorised ASHA/PHC personnel.',
    10,
    200,
  );
  doc.save(`Vaaksetu_HealthCard_${patient.memberId}.pdf`);
}

/** Generates a printable Digital Vaccination Card PDF. */
export function exportVaccinationCardPdf(
  child: {
    memberId: string;
    fullName: string;
    dateOfBirth?: string;
    gender?: string;
    village?: string;
  },
  records: Array<{
    vaccineName: string;
    doseNumber: string;
    nextDueDate?: string;
    vaccinationDate?: string;
    status: string;
    facility?: string;
  }>,
) {
  const doc = new jsPDF({ orientation: 'portrait' });
  doc.setFillColor(45, 106, 79); // sage green header
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('Vaaksetu — Digital Child Vaccination Card', 14, 12);
  doc.setFontSize(9.5);
  doc.text(`Child: ${child.fullName} (${child.memberId})  |  DOB: ${formatShortDate(child.dateOfBirth)}  |  Village: ${child.village || '—'}`, 14, 20);

  autoTable(doc, {
    startY: 32,
    head: [['Vaccine', 'Dose', 'Calculated Due Date', 'Date Given', 'Status', 'Facility / Notes']],
    body: records.map((r) => [
      r.vaccineName,
      r.doseNumber,
      formatShortDate(r.nextDueDate),
      formatShortDate(r.vaccinationDate),
      r.status.toUpperCase(),
      r.facility || '—',
    ]),
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [44, 44, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [241, 239, 232] },
  });

  doc.setFontSize(8);
  doc.setTextColor(120, 118, 112);
  doc.text(
    'Based on India National Immunisation Schedule. Vaccines are marked COMPLETED only after manual confirmation by authorised health staff.',
    14,
    doc.internal.pageSize.getHeight() - 10,
  );
  doc.save(`Vaaksetu_VaccinationCard_${child.memberId}.pdf`);
}

export function formatShortDate(date?: string | Date | null): string {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function toInputDate(date?: string | Date | null): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}
