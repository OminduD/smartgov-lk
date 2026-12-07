export type SampleVariant = 'complete' | 'incomplete' | 'unreadable' | 'inconsistent';
const name = 'Mira Example';
const dob = '1992-04-17';
const nic = 'SYNTHETIC-CASE-017';

const samples: Record<string, string[]> = {
  'req-passport-form': ['Form K35A - Ordinary Passport Application', `Applicant Full Name: ${name}`, `Date of Birth: ${dob}`, `National Identity Card Number: ${nic}`, 'Applicant Signature: /s/ Mira Example'],
  'req-passport-birth-cert': ['Certificate of Birth', `Full Name of Child: ${name}`, `Date of Birth: ${dob}`],
  'req-passport-nic': ['National Identity Card (NIC)', `Full Name: ${name}`, `National Identity Card Number: ${nic}`],
  'req-passport-photo-slip': ['Passport Digital Photograph - Photo Studio Acknowledgment', 'Photograph Reference Number: SYNTHETIC-PHOTO-017'],
  'req-passport-marriage': ['Marriage Certificate', `Full Name after Marriage: ${name}`],
  'req-passport-profession': ['Evidence of Profession', 'Qualification: Fictional Diploma in Design', 'Employment Confirmation: Fictional Studio confirms employment as a designer.'],
  'req-birth-b63': ['Form B 63 - Application for Birth Certificate and/or Search of Registers', `Full Name of Person: ${name}`, `Date of Birth: ${dob}`, 'Applicant Signature: /s/ Mira Example'],
  'req-birth-payment': ['Receipt - Birth Certificate Copy Application', 'Department payment recorded: training reference DEMO-63'],
  'req-birth-envelope': ['Postal Envelope - Return Address and Postage', 'Postage: synthetic stamp affixed', 'Return Address: 1 Example Lane, Demo Town'],
  'req-driving-nic': ['National Identity Card (NIC)', `Full Name: ${name}`, `National Identity Card Number: ${nic}`],
  'req-driving-birth': ['Certificate of Birth', `Full Name of Child: ${name}`, `Date of Birth: ${dob}`],
  'req-driving-medical': ['NTMI Aptitude Medical Certificate', `Applicant Full Name: ${name}`, `Issue Date: ${new Date(Date.now() + 19_800_000).toISOString().slice(0, 10)}`],
  'req-tin-nic': ['National Identity Card (NIC)', `Full Name: ${name}`, `National Identity Card Number: ${nic}`],
  'req-tin-birth': ['Certificate of Birth', `Full Name of Child: ${name}`, `Date of Birth: ${dob}`],
  'req-tin-employment': ['Employment Confirmation', `Employee Full Name: ${name}`, 'Employment Confirmation: Fictional Studio confirms active employment.'],
  'req-police-nic': ['National Identity Card (NIC)', `Full Name: ${name}`, `National Identity Card Number: ${nic}`],
  'req-police-passport': ['Valid Passport Bio-Data Page', `Full Name: ${name}`, `Date of Birth: ${dob}`, 'Passport Number: SYNTHETIC-PASS-017'],
  'req-police-birth': ['Certificate of Birth', `Full Name of Child: ${name}`, `Date of Birth: ${dob}`],
  'req-police-affidavit': ['Legal Affidavit for Name Confirmation', `Declarant Full Name: ${name}`, 'Applicant Signature: /s/ Mira Example'],
  'req-nic-form': ['Form D.R.P/1 - First-Time NIC Application', `Full Name: ${name}`, `Date of Birth: ${dob}`, 'Applicant Signature: /s/ Mira Example'],
  'req-nic-birth': ['Certificate of Birth', `Full Name of Child: ${name}`, `Date of Birth: ${dob}`],
  'req-nic-photo': ['Authorized Studio ICAO Photo Acknowledgment', 'Photo Reference Number: SYNTHETIC-ICAO-017', `Issue Date: ${new Date(Date.now() + 19_800_000).toISOString().slice(0, 10)}`],
  'req-nic-citizenship': ['Sri Lankan Citizenship Certificate', `Full Name: ${name}`, 'Certificate Number: SYNTHETIC-CIT-017'],
};

function pdfString(value: string) {
  return value.replace(/[()\\]/g, '\\$&');
}

/** Plain one-page training evidence, with no official layouts, seals or real identifiers. */
export function syntheticServicePdf(requirementId: string, variant: SampleVariant): string {
  const lines = samples[requirementId];
  if (!lines) throw new Error('No synthetic document exists for this requirement.');
  const content = [
    'BT /F1 16 Tf 46 760 Td 26 TL',
    '(SYNTHETIC DEMO - FICTIONAL - NOT AN OFFICIAL DOCUMENT) Tj',
    ...((variant === 'unreadable') ? [] : (variant === 'incomplete' ? lines.slice(0, -1) : lines))
      .map((line) => `T* (${pdfString(variant === 'inconsistent' ? line.replace(name, 'Nila Example').replace(dob, '1993-05-18') : line)}) Tj`),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  return pdf + `xref\n0 6\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}

export const syntheticPassportPdf = syntheticServicePdf;
