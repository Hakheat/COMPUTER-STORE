import QRCode from 'qrcode';
import sharp from 'sharp';

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Render a branded KHQR Bakong Poster PNG buffer matching the Admin Dashboard KhqrModal.
 * Output size: 760 x 1040 px (crisp, fast, scannable in all Cambodian banking apps).
 */
export async function renderKhqrPosterPng({
  qrPayload,
  merchantName = 'COMPUTER STORE',
  merchantId = '',
  amountUsd = 0,
  amountKhr = 0,
}) {
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#000000', light: '#FFFFFF' },
  });

  const safeName = escXml(String(merchantName || 'COMPUTER STORE').toUpperCase());
  const safeId = merchantId ? `Merchant ID ${escXml(merchantId)}` : '';
  const usdText = `$${Number(amountUsd || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const khrText = `≈ ${Number(amountKhr || 0).toLocaleString('en-US')} ៛`;

  const svg = `
<svg width="760" height="1040" viewBox="0 0 760 1040" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="cardShadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#0f172a" flood-opacity="0.14"/>
    </filter>
    <clipPath id="cardClip">
      <rect x="20" y="20" width="720" height="1000" rx="44"/>
    </clipPath>
  </defs>

  <!-- Outer soft background -->
  <rect width="760" height="1040" fill="#F1F5F9"/>

  <!-- White rounded poster card -->
  <g filter="url(#cardShadow)">
    <rect x="20" y="20" width="720" height="1000" rx="44" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  </g>

  <g clip-path="url(#cardClip)">
    <!-- Top solid red bar with angled left corner notch -->
    <rect x="20" y="20" width="720" height="44" fill="#E1232E"/>
    <polygon points="20,64 68,64 20,112" fill="#E1232E"/>

    <!-- KHQR Wordmark -->
    <g transform="translate(215, 118) scale(1.58)">
      <path d="M12 6v30M12 22L31 6M19 16l14 20" fill="none" stroke="#E1232E" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M52 6v30M81 6v30M52 21h29" fill="none" stroke="#E1232E" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="101" y="7" width="32" height="28" rx="5" fill="none" stroke="#E1232E" stroke-width="6.2"/>
      <rect x="111.5" y="15.5" width="11" height="11" rx="1.5" fill="#E1232E"/>
      <path d="M126 28l11 10" stroke="#E1232E" stroke-width="6" stroke-linecap="round"/>
      <path d="M156 36V7h18a9 9 0 0 1 0 18h-18M170 25l12 11" fill="none" stroke="#E1232E" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>

    <!-- 4 Soft-Grey Rounded Corner Brackets around QR -->
    <g fill="none" stroke="#CBD5E1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M160 288 V246 Q160 222 184 222 H226"/>
      <path d="M534 222 H576 Q600 222 600 246 V288"/>
      <path d="M160 596 V638 Q160 662 184 662 H226"/>
      <path d="M534 662 H576 Q600 662 600 638 V596"/>
    </g>

    <!-- Crisp Scannable QR Code -->
    <image href="${qrDataUrl}" x="176" y="238" width="408" height="408"/>

    <!-- Center Red Bakong Octagonal Star Emblem -->
    <g transform="translate(380, 442)">
      <circle cx="0" cy="0" r="31" fill="#FFFFFF"/>
      <circle cx="0" cy="0" r="26" fill="#E1232E"/>
      <g fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round">
        <rect x="-11.5" y="-11.5" width="23" height="23" rx="2.5"/>
        <rect x="-11.5" y="-11.5" width="23" height="23" rx="2.5" transform="rotate(45)"/>
      </g>
      <circle cx="0" cy="0" r="4.6" fill="#FFFFFF"/>
      <circle cx="0" cy="0" r="2.2" fill="#E1232E"/>
    </g>

    <!-- Merchant Name & ID -->
    <text x="380" y="730" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#0F172A">${safeName}</text>
    ${safeId ? `<text x="380" y="772" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#334155">${safeId}</text>` : ''}

    <!-- Amount Pill -->
    <rect x="190" y="802" width="380" height="66" rx="33" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="2"/>
    <text x="380" y="846" text-anchor="middle" font-family="Arial, Helvetica, sans-serif">
      <tspan font-size="34" font-weight="900" fill="#0F172A">${escXml(usdText)}</tspan>
      <tspan font-size="20" font-weight="600" fill="#64748B">   ${escXml(khrText)}</tspan>
    </text>

    <!-- Bottom-Right Sweeping Red Wave -->
    <path d="M740 1020 V795 C640 765, 540 805, 480 885 C445 935, 422 982, 405 1020 H520 C542 970, 576 916, 626 888 C666 866, 708 874, 740 902 Z" fill="#E1232E"/>

    <!-- Bottom-Left Member of BAKONG -->
    <text x="64" y="920" font-family="Arial, Helvetica, sans-serif" font-size="16" font-style="italic" font-weight="600" fill="#475569">Member of</text>
    <g transform="translate(88, 954)">
      <g fill="none" stroke="#E1232E" stroke-width="3.6" stroke-linejoin="round">
        <rect x="-15" y="-15" width="30" height="30" rx="3"/>
        <rect x="-15" y="-15" width="30" height="30" rx="3" transform="rotate(45)"/>
      </g>
      <circle cx="0" cy="0" r="6" fill="none" stroke="#E1232E" stroke-width="3"/>
    </g>
    <text x="120" y="964" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="900" letter-spacing="4" fill="#E1232E">BAKONG</text>
    <text x="64" y="994" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="600" fill="#64748B">ABA · ACLEDA · Wing · Canadia · All Banks</text>
  </g>
</svg>`;

  return sharp(Buffer.from(svg)).png({ compressionLevel: 7 }).toBuffer();
}
