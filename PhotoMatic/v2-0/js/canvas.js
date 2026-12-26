async function componerPlantilla(fotos, config) {
    const canvas = document.getElementById('canvasResultado');
    const ctx = canvas.getContext('2d');
    const escala = config.escala;
    
    let img;
    try { img = await cargarImagen(config.plantilla); } 
    catch (e) { img = generarPlaceholder(); }

    const pw = img.naturalWidth || BASE_W;
    const ph = img.naturalHeight || BASE_H;
    const franjaAlto = 80 * escala;

    canvas.width = Math.round(pw * escala);
    canvas.height = Math.round(ph * escala) + franjaAlto;

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, pw * escala, ph * escala);

    for (let i = 0; i < fotos.length; i++) {
        const h = HUECOS_BASE[i % 3];
        const foto = await cargarImagen(fotos[i]);
        const boxX = h.x * pw * escala, boxY = h.y * ph * escala;
        const boxW = h.w * pw * escala, boxH = h.h * ph * escala;
        dibujarCover(ctx, foto, boxX, boxY, boxW, boxH, 24 * escala);
    }

    // Franja negra inferior
    ctx.fillStyle = '#000'; ctx.fillRect(0, canvas.height - franjaAlto, canvas.width, franjaAlto);
    ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 3 * escala;
    ctx.beginPath(); ctx.moveTo(0, canvas.height - franjaAlto); ctx.lineTo(canvas.width, canvas.height - franjaAlto); ctx.stroke();
    ctx.fillStyle = '#FFD700'; ctx.font = `900 ${36*escala}px Cinzel`; ctx.textAlign = 'center';
    ctx.fillText('PhotoMatic V1.6', canvas.width / 2, canvas.height - franjaAlto/2);

    return canvas;
}

function dibujarCover(ctx, img, x, y, w, h, r) {
    const ratio = img.width / img.height;
    let sw, sh, sx, sy;
    if (ratio > w/h) { sh = img.height; sw = sh * (w/h); sx = (img.width - sw)/2; sy = 0; }
    else { sw = img.width; sh = sw / (w/h); sx = 0; sy = (img.height - sh)/2; }
    ctx.save(); ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x,y,w,h);
    ctx.clip(); ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h); ctx.restore();
}

function cargarImagen(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

function generarPlaceholder() {
    const c = document.createElement('canvas'); c.width = BASE_W; c.height = BASE_H;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0,0,BASE_W,BASE_H);
    const img = new Image(); img.src = c.toDataURL(); return img;
}

function descargarResultado(canvas, nombreArchivo) {
    canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = nombreArchivo;
        document.body.appendChild(a); a.click(); a.remove();
    }, 'image/png');
}