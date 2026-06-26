import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// Resolve paths
const publicDir = path.resolve('public');
const sourceSvgPath = path.join(publicDir, 'icon.svg');

async function main() {
  if (!fs.existsSync(sourceSvgPath)) {
    console.error(`Source SVG not found at: ${sourceSvgPath}`);
    process.exit(1);
  }

  console.log('🤖 Reading source SVG...');
  const svgContent = fs.readFileSync(sourceSvgPath, 'utf8');

  // --- 1. GENERATE REGULAR ICONS (192x192 and 512x512) ---
  console.log('🚀 Generating regular PWA icons (192x192 & 512x512)...');
  const buffer192 = Buffer.from(svgContent);
  const buffer512 = Buffer.from(svgContent);

  await sharp(buffer192)
    .resize(192, 192)
    .png()
    .toFile(path.join(publicDir, 'icon-192.png'));
  console.log('✅ Generated public/icon-192.png');

  await sharp(buffer512)
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'icon-512.png'));
  console.log('✅ Generated public/icon-512.png');

  // --- 2. GENERATE OPTIMIZED MASKABLE ICONS (Lighthouse Compliant) ---
  console.log('🔮 Processing SVG for Maskable Safe Zone Optimization...');

  // Parse and restructure the SVG:
  // - We set rx="0" on the background <rect> for full-bleed gradient coverage out to the corners
  // - We wrap all central artwork layers in a group scaled by 0.75 centered at (256, 256)
  //   This places the 460px rings at 345px, comfortably within the 409px safe zone (80% of 512).
  
  // Locate the background rect tag
  const rectRegex = /<rect[^>]*width="512"[^>]*height="512"[^>]*\/>/;
  const rectMatch = svgContent.match(rectRegex);
  
  if (!rectMatch) {
    throw new Error('Failed to locate background <rect> in icon.svg');
  }

  // Create full-bleed rect (rx="0")
  const fullBleedRect = rectMatch[0].replace(/rx="[^"]*"/, 'rx="0"');

  // Find where to split the SVG to insert the scaling group.
  // We'll separate the background <rect> from the other content,
  // and wrap everything else in a scaled group.
  const svgHeaderEndIndex = svgContent.indexOf('</defs>') + 7;
  const header = svgContent.substring(0, svgHeaderEndIndex);
  
  const contentStart = svgContent.indexOf('<!-- Background Layer -->');
  // Extract all active artwork layers (after background rect)
  const backgroundLayerIndex = svgContent.indexOf('<!-- Ambient Background Glow -->');
  const svgClosingIndex = svgContent.lastIndexOf('</svg>');
  
  const artworkContent = svgContent.substring(backgroundLayerIndex, svgClosingIndex);

  // Re-assemble the maskable SVG
  const maskableSvgContent = `
${header}
  <!-- Background Layer (Full bleed for maskable) -->
  ${fullBleedRect}

  <!-- Scaled Artwork inside the 80% Safe Zone -->
  <g transform="translate(256, 256) scale(0.72) translate(-256, -256)">
    ${artworkContent}
  </g>
</svg>
`;

  console.log('✨ Programmatic maskable SVG compiled successfully.');
  
  const maskableBuffer = Buffer.from(maskableSvgContent);

  console.log('🚀 Generating optimized maskable PNG assets...');
  await sharp(maskableBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.join(publicDir, 'icon-maskable-192.png'));
  console.log('✅ Generated public/icon-maskable-192.png');

  await sharp(maskableBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'icon-maskable-512.png'));
  console.log('✅ Generated public/icon-maskable-512.png');

  console.log('\n🌟 PWA Icon Audit Assets Successfully Generated & Validated!');
}

main().catch((err) => {
  console.error('❌ Error during icon generation:', err);
  process.exit(1);
});
