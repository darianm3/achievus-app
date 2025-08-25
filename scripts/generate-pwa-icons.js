#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Simple script to create placeholder icon files
// In production, you would use actual designed icons

const iconSizes = [
  { size: 96, name: 'icon-96.png' },
  { size: 180, name: 'icon-180.png' },
  { size: 192, name: 'icon-192.png' },
  { size: 512, name: 'icon-512.png' },
];

const publicDir = path.join(process.cwd(), 'public');

// Create a simple SVG icon
const svgIcon = `
<svg width="SIZE" height="SIZE" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" fill="#000000"/>
  <text x="50" y="55" font-family="Arial, sans-serif" font-size="40" font-weight="bold" text-anchor="middle" fill="#ffffff">W</text>
</svg>
`;

console.log('Generating PWA icon placeholders...');

iconSizes.forEach(({ size, name }) => {
  const svg = svgIcon.replace(/SIZE/g, size);
  const filePath = path.join(publicDir, name);
  
  // For this placeholder, we'll create an SVG file
  // In production, you'd convert to PNG
  const svgPath = filePath.replace('.png', '.svg');
  fs.writeFileSync(svgPath, svg);
  console.log(`Created ${svgPath}`);
});

// Also create favicon files if they don't exist
const faviconSizes = [
  { size: 16, name: 'favicon-16x16.png' },
  { size: 32, name: 'favicon-32x32.png' },
];

faviconSizes.forEach(({ size, name }) => {
  const svg = svgIcon.replace(/SIZE/g, size);
  const filePath = path.join(publicDir, name);
  const svgPath = filePath.replace('.png', '.svg');
  
  if (!fs.existsSync(filePath) && !fs.existsSync(svgPath)) {
    fs.writeFileSync(svgPath, svg);
    console.log(`Created ${svgPath}`);
  }
});

console.log('Icon generation complete!');
console.log('Note: These are placeholder SVG files. For production, convert to PNG format.');