/* TauRide · SVG-графика: велосипеды, карта станций Алматы, QR-код */
function bikeSVG(m, w = 160) {
  const c = m.type === 'ebike' ? m.color : m.color,
    y = 72,
    A1 = [40, y],
    F = [128, y],
    BB = [84, y],
    Se = [72, y - 38],
    H = [112, y - 38];
  const tw = m.type === 'road' ? 3.5 : m.type === 'mtb' || m.id === 'm5' ? 7 : 5;
  const bars =
    m.type === 'road'
      ? `<path class="ink" stroke-width="4" d="M${H[0]} ${H[1]} l4 -10 h8 q6 0 6 7 q0 6 -5 6"/>`
      : `<path class="ink" stroke-width="4" d="M${H[0]} ${H[1]} l-3 -12 M${H[0] - 9} ${H[1] - 13} h16"/>`;
  const bat =
    m.type === 'ebike'
      ? `<path class="ink" stroke-width="11" d="M${BB[0] + 5} ${BB[1] - 6} L${BB[0] + 18} ${BB[1] - 24}"/>`
      : '';
  const g = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<circle class="ink" cx="${A1[0]}" cy="${y}" r="26" stroke-width="${tw}"/><circle class="ink" cx="${F[0]}" cy="${y}" r="26" stroke-width="${tw}"/>
<circle class="ink" cx="${A1[0]}" cy="${y}" r="16" stroke-width="1" opacity=".35"/><circle class="ink" cx="${F[0]}" cy="${y}" r="16" stroke-width="1" opacity=".35"/>
<path stroke="${c}" stroke-width="6" d="M${A1[0]} ${y} L${BB[0]} ${y} L${Se[0]} ${Se[1]} Z M${Se[0]} ${Se[1]} L${H[0]} ${H[1]} L${BB[0]} ${y} M${H[0]} ${H[1]} L${F[0]} ${y}"/>
${bat}<path class="ink" stroke-width="4" d="M${Se[0]} ${Se[1]} l-3 -8 M${Se[0] - 12} ${Se[1] - 9} h16"/>${bars}
<circle class="inkf" cx="${BB[0]}" cy="${y}" r="5"/><circle class="inkf" cx="${A1[0]}" cy="${y}" r="3"/><circle class="inkf" cx="${F[0]}" cy="${y}" r="3"/></g>`;
  return `<svg class="bk" viewBox="0 0 170 110" width="${w}" height="${Math.round((w * 110) / 170)}" aria-hidden="true">${m.type === 'kids' ? `<g transform="translate(20 16) scale(.78)">${g}</g>` : g}</svg>`;
}
function mapSVG(full) {
  let st = '';
  for (let x = 20; x < 360; x += 38)
    st += `<path class="ms-st" stroke-width="${x % 114 === 20 ? 5 : 2.5}" d="M${x} 0 L${x + 6} 400"/>`;
  for (let y = 18; y < 400; y += 36)
    st += `<path class="ms-st" stroke-width="${y % 108 === 18 ? 5 : 2.5}" d="M0 ${y} L360 ${y - 8}"/>`;
  const pins = ST.map((s) => {
    const f = freeAt(s.id);
    const c = f === 0 ? 'p-b' : f < 3 ? 'p-w' : 'p-g';
    return `<g class="pin" data-a="station:${s.id}" transform="translate(${s.x} ${s.y})"><circle r="15" class="${c}"/><text y="4.5" text-anchor="middle" class="pt">${f}</text>${full ? `<text y="31" text-anchor="middle" class="pl">${s.short}</text>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 360 470" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Карта станций проката">
<rect width="360" height="470" class="ms-sky"/>${st}
<path class="ms-rv" stroke-width="6" d="M214 400 C205 330 225 290 208 230 S218 120 200 0"/><path class="ms-rv" stroke-width="5" d="M300 392 C290 330 300 250 280 190 S300 80 296 0"/>
<path class="ms-m2" d="M0 470 L0 372 L50 340 L95 362 L150 318 L196 350 L246 304 L290 340 L330 312 L360 326 L360 470Z"/>
<path class="ms-m1" d="M0 470 L0 404 L42 380 L80 396 L122 362 L170 392 L214 356 L258 384 L300 360 L340 382 L360 372 L360 470Z"/>
<path class="ms-sn" d="M150 318 L136 330 L150 327 L162 334Z M246 304 L232 318 L246 314 L258 322Z M330 312 L318 322 L331 320 L342 326Z"/>
<text x="12" y="20" class="ms-tx">С ↑</text>${full ? '<text x="12" y="462" class="ms-tx">юг — в гору, к горам ↓</text>' : ''}
${pins}</svg>`;
}
function qr(code, size = 150) {
  let h = 7;
  for (const ch of code) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const N = 21;
  let r = '';
  const fin = (x, y) =>
    `<rect x="${x}" y="${y}" width="7" height="7" fill="#000"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#000"/>`;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      h = (Math.imul(h, 1103515245) + 12345) >>> 0;
      if ((h >>> 16) & 1) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
    }
  return `<svg viewBox="-1 -1 23 23" width="${size}" height="${size}" aria-label="QR-код"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#000">${r}</g>${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}</svg>`;
}
