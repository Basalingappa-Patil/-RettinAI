import { jsPDF } from 'jspdf';

const CLINICAL_DETAILS = {
  CNV: {
    title: 'Choroidal Neovascularization (CNV)',
    explanation: 'Choroidal Neovascularization is a serious retinal pathology characterized by the growth of new, fragile, and abnormal blood vessels from the choroid layer underneath the retina. These vessels can leak blood, fluid, and lipids, leading to macular swelling and scarring. CNV is a primary cause of severe, rapid central vision loss, most commonly associated with wet Age-Related Macular Degeneration (AMD).',
    precautions: [
      'Immediate retinal specialist consultation is highly recommended.',
      'Perform daily visual checks using an Amsler Grid to monitor for new distortions or blind spots.',
      'Discuss advanced options such as anti-VEGF injection therapy with your doctor.',
      'Control vascular risk factors: quit smoking immediately and manage blood pressure.'
    ]
  },
  DME: {
    title: 'Diabetic Macular Edema (DME)',
    explanation: 'Diabetic Macular Edema is a severe microvascular complication of diabetes mellitus. It is characterized by leakage of fluid and protein from damaged retinal capillaries, leading to thickening and swelling of the macula (the central area of the retina responsible for sharp, detailed vision). DME is a leading cause of vision loss among working-age adults and requires systemic glycemic control alongside local ocular treatments.',
    precautions: [
      'Coordinate closely with your endocrinologist to optimize blood glucose and HbA1c levels.',
      'Schedule a prompt consultation with a retinal specialist to evaluate macular thickness.',
      'Monitor blood pressure and lipid profiles, as they directly impact retinal vessel leakage.',
      'Ensure comprehensive dilated eye examinations are conducted at least every 6 months.'
    ]
  },
  DRUSEN: {
    title: 'Drusen Deposits (Early AMD)',
    explanation: 'Drusen are small, yellow-white deposits of cellular debris, proteins, and lipids that accumulate between the retinal pigment epithelium (RPE) and Bruch\'s membrane. While small "hard" drusen can occur with normal aging, numerous or large soft drusen are early indicators of dry Age-Related Macular Degeneration (AMD). Over time, dry AMD can progress to geographic atrophy or wet CNV.',
    precautions: [
      'Maintain regular checkups with your ophthalmologist (every 6 to 12 months).',
      'Use an Amsler Grid weekly to screen for metamorphosis (distortion of straight lines).',
      'Follow a diet rich in leafy greens, lutein, zeaxanthin, and omega-3 fatty acids.',
      'Protect your eyes from oxidative stress by wearing sunglasses with 100% UV block.'
    ]
  },
  NORMAL: {
    title: 'Healthy Retina (Normal)',
    explanation: 'Congratulations! The diagnostic analysis of your optical coherence tomography (OCT) scan indicates a healthy macula and retina. The retinal layers are well-defined, and there is no evidence of fluid accumulation, swelling, RPE elevations, or sub-retinal neovascularization. The anatomical structures appear completely intact.',
    precautions: [
      'Continue routine, preventive comprehensive eye exams annually.',
      'Practice the 20-20-20 rule: every 20 minutes, look at an object 20 feet away for 20 seconds.',
      'Maintain good general eye hygiene and keep eyes lubricated, especially during prolonged screen time.',
      'Consciously blink regularly to prevent dry eyes, and protect your eyes from blue light strain.'
    ]
  }
};

const CLASS_COLORS = {
  CNV:    { primary: [239, 68, 68],  bg: [254, 242, 242] }, // Red
  DME:    { primary: [245, 158, 11], bg: [255, 251, 235] }, // Orange
  DRUSEN: { primary: [139, 92, 246], bg: [245, 243, 255] }, // Purple
  NORMAL: { primary: [34, 197, 94],  bg: [240, 253, 244] }, // Green
};

export function generatePDFReport(item) {
  const doc = new jsPDF('p', 'mm', 'a4');
  const colors = CLASS_COLORS[item.predicted_class] || CLASS_COLORS.NORMAL;
  
  // Header Banner Background
  doc.setFillColor(13, 21, 38); // Dark Navy
  doc.rect(0, 0, 210, 36, 'F');
  
  // Header Content
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('RETINAI', 15, 15);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(20, 184, 166); // Teal
  doc.text('AUTOMATED CLINICAL RETINAL DIAGNOSTIC SYSTEM', 15, 21);
  
  doc.setFontSize(8.5);
  doc.setTextColor(150, 150, 150);
  doc.text(`Reference ID: #${item.id || 'N/A'}`, 15, 30);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 155, 30);

  // Metadata Panel
  doc.setDrawColor(226, 232, 240); // Grey border
  doc.setFillColor(248, 250, 252); // Soft background
  doc.rect(15, 42, 180, 24, 'FD');

  doc.setTextColor(100, 110, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PATIENT & SCAN INFORMATION', 20, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 40, 50);
  
  // Left col info
  doc.text(`Original File: ${item.original_filename || 'Retinal_Scan.png'}`, 20, 54);
  doc.text(`Scan Date: ${new Date(item.created_at).toLocaleDateString()}`, 20, 60);
  
  // Right col info
  doc.text(`Diagnostic Level: AI Decision Support`, 120, 54);
  doc.text(`Modality: Optical Coherence Tomography (OCT)`, 120, 60);

  // Diagnosis Banner (Color Coded)
  doc.setFillColor(colors.bg[0], colors.bg[1], colors.bg[2]);
  doc.setDrawColor(colors.primary[0], colors.primary[1], colors.primary[2]);
  doc.rect(15, 72, 180, 26, 'FD');

  doc.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PREDICTED DIAGNOSIS', 22, 78);

  doc.setFontSize(18);
  doc.text(item.predicted_class, 22, 87);

  doc.setFontSize(11);
  doc.setTextColor(50, 60, 70);
  doc.text(`Confidence Score: ${(item.confidence * 100).toFixed(1)}%`, 140, 87);

  // Probability Breakdown Panel
  doc.setDrawColor(226, 232, 240);
  doc.line(15, 105, 195, 105);

  doc.setTextColor(30, 40, 50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('DISEASE PROBABILITY DISTRIBUTION', 15, 112);

  const probs = item.probabilities || {};
  let currentY = 118;

  ['CNV', 'DME', 'DRUSEN', 'NORMAL'].forEach((cls) => {
    const prob = probs[cls] || 0;
    const c = CLASS_COLORS[cls];
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(40, 50, 60);
    doc.text(cls, 15, currentY + 3);
    
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(c.primary[0], c.primary[1], c.primary[2]);
    doc.text(`${(prob * 100).toFixed(2)}%`, 42, currentY + 3);

    // Progress Bar Track
    doc.setFillColor(241, 245, 249);
    doc.rect(65, currentY, 130, 4.5, 'F');
    
    // Progress Bar Fill
    doc.setFillColor(c.primary[0], c.primary[1], c.primary[2]);
    doc.rect(65, currentY, 130 * prob, 4.5, 'F');

    currentY += 8;
  });

  // Clinical Summary
  doc.setDrawColor(226, 232, 240);
  doc.line(15, 154, 195, 154);

  const details = CLINICAL_DETAILS[item.predicted_class] || CLINICAL_DETAILS.NORMAL;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 40, 50);
  doc.text(`CLINICAL EVALUATION: ${details.title.toUpperCase()}`, 15, 161);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(70, 80, 90);
  
  // Explanation text
  const splitExplanation = doc.splitTextToSize(details.explanation, 180);
  doc.text(splitExplanation, 15, 167);
  
  // Compute Y-pos after explanation text
  const explanationHeight = splitExplanation.length * 5;
  let precautionsY = 167 + explanationHeight + 6;

  // Precautions Heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2]);
  doc.text('RECOMMENDED PRECAUTIONS & HEALTH ADVICE', 15, precautionsY);
  precautionsY += 6;

  // Precautions List
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(50, 60, 70);

  details.precautions.forEach((bullet) => {
    doc.setFillColor(colors.primary[0], colors.primary[1], colors.primary[2]);
    doc.circle(18, precautionsY - 1, 0.8, 'F'); // Draw bullet dot
    
    const splitBullet = doc.splitTextToSize(bullet, 172);
    doc.text(splitBullet, 22, precautionsY);
    precautionsY += (splitBullet.length * 4.5) + 1.5;
  });

  // Disclaimer Block
  doc.setFillColor(248, 250, 252);
  doc.rect(15, 255, 180, 20, 'F');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 40, 40);
  doc.text('WARNING & DISCLAIMER:', 18, 260);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 110, 120);
  const splitDisclaimer = doc.splitTextToSize(
    'This AI-generated diagnostic report is provided for clinical decision-support purposes only. It is not a clinical replacement for professional medical exams. A qualified ophthalmologist or retinal specialist must verify all diagnosis details and imaging findings.',
    172
  );
  doc.text(splitDisclaimer, 18, 264);

  // Bottom Footer Label
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text('RetinAI — Detect Early. Treat Sooner. See Better.', 15, 285);
  doc.text('Page 1 of 1', 185, 285);

  // Trigger Save
  doc.save(`RetinaScan_Report_${item.predicted_class}_${String(item.id).substring(0, 8)}.pdf`);
}
