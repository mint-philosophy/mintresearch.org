const archive = 'https://github.com/SakanaAI/AI-Scientist/blob/main/example_papers/';

// Bibliographic titles from the generating team's own releases. These also supply the actual page textures.
export const manuscripts = [
  {
    title: 'StyleFusion: Adaptive Multi-style Generation in Character-Level Language Models',
    url: archive + 'multi_style_adapter.pdf',
  },
  { title: 'Adaptive Learning Rates for Transformers via Q-Learning', url: archive + 'rl_lr_adaptation.pdf' },
  {
    title: 'GAN-Enhanced Diffusion: Boosting Sample Quality and Diversity',
    url: archive + 'gan_diffusion.pdf',
  },
  {
    title: 'DualScale Diffusion: Adaptive Feature Balancing for Low-Dimensional Generative Models',
    url: archive + 'adaptive_dual_scale_denoising.pdf',
  },
  {
    title: 'Grokking Through Compression: Unveiling Sudden Generalization via Minimal Description Length',
    url: archive + 'mdl_grokking_correlation.pdf',
  },
  {
    title: 'Grokking Accelerated: Layer-wise Learning Rates for Transformer Generalization',
    url: archive + 'layerwise_lr_grokking.pdf',
  },
  {
    title: 'Compositional Regularization: Unexpected Obstacles in Enhancing Neural Network Generalization',
    url: 'https://sakana.ai/ai-scientist-first-publication/',
  },
];

const colors = ['#723d39', '#3d6061', '#674859', '#47634c', '#665478', '#81572c', '#46536d'];

export function printManuscript(number: number) {
  const sheet = document.createElement('canvas');
  sheet.width = 384;
  sheet.height = 504;
  const pen = sheet.getContext('2d')!;
  const ink = colors[number];
  const paper = pen.createLinearGradient(0, 0, 384, 504);
  paper.addColorStop(0, '#f5f0dd');
  paper.addColorStop(0.74, '#eee6ca');
  paper.addColorStop(1, '#b6a781');
  pen.fillStyle = paper;
  pen.fillRect(0, 0, 384, 504);
  pen.fillStyle = ink;
  pen.fillRect(21, 22, 342, 8);
  pen.font = 'bold 12px monospace';
  pen.fillText('THE AI SCIENTIST', 24, 49);
  pen.textAlign = 'right';
  pen.fillText('MANUSCRIPT ' + (number + 1), 360, 49);
  pen.textAlign = 'left';
  pen.fillStyle = '#242b2a';
  pen.font = 'bold 29px Georgia, serif';
  let line = '',
    y = 90;
  for (const word of manuscripts[number].title.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && pen.measureText(next).width > 338) {
      pen.fillText(line, 23, y);
      y += 31;
      line = word;
    } else line = next;
  }
  pen.fillText(line, 23, y);
  y += 34;
  pen.fillStyle = ink;
  pen.font = 'bold 13px monospace';
  pen.fillText('ABSTRACT', 24, y);
  pen.fillRect(24, y + 9, 334, 2);
  // Typeset columns and a little figure make the pages identifiable as papers even at the edge of the map.
  for (let col = 0; col < 2; col++) {
    const x = 24 + col * 174;
    for (let row = 0; y + 22 + row * 10 < 459; row++) {
      if (col && row > 3 && row < 12) continue;
      pen.fillStyle = row % 6 === 0 ? '#646357' : '#969180';
      pen.fillRect(x, y + 22 + row * 10, 150 - ((row * 29 + col * 7 + number) % 59), 3);
    }
  }
  const chartY = Math.min(385, y + 95);
  pen.strokeStyle = '#746f60';
  pen.lineWidth = 2;
  pen.strokeRect(200, chartY - 32, 147, 60);
  for (let series = 0; series < 2; series++) {
    pen.strokeStyle = series ? '#a6855c' : ink;
    pen.lineWidth = 3;
    pen.beginPath();
    for (let i = 0; i < 12; i++) {
      const xx = 204 + i * 12.5;
      const yy = chartY + 15 - i * (2.1 + series) - Math.sin(i * 1.4 + number + series) * 7;
      if (i) pen.lineTo(xx, yy);
      else pen.moveTo(xx, yy);
    }
    pen.stroke();
  }
  pen.fillStyle = ink;
  pen.fillRect(24, 470, 336, 2);
  pen.font = '12px monospace';
  pen.fillText('MACHINE-GENERATED SERIES', 24, 487);
  return sheet;
}
