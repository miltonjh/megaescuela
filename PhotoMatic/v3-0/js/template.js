/* ============================================================
   TEMPLATE — Composición del rollo (canvas) + descarga PNG
   ============================================================ */

import { HUECOS_BASE, BASE_W, BASE_H, FRANJA_ALTO_BASE } from './config.js';

function cargarImagen(src) {
    return new Promise((res, rej) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => rej(new Error(`No se pudo cargar: ${src}`));
        img.src = src;
    });
}

async function generarPlaceholder(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#222';
    for (let y = 20; y < h; y += 60) {
        ctx.fillRect(10, y, 20, 30);
        ctx.fillRect(w - 30, y, 20, 30);
    }

    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 4;
    ctx.fillStyle = '#1a1a1a';
    HUECOS_BASE.forEach(hueco => {
        const x = hueco.x * w;
        const y = hueco.y * h;
        const ww = hueco.w * w;
        const hh = hueco.h * h;
        ctx.fillRect(x, y, ww, hh);
        ctx.strokeRect(x, y, ww, hh);
    });

    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 36px serif';
    ctx.textAlign = 'center';
    ctx.fillText('PHOTOMATIC', w / 2, 70);

    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.src = c.toDataURL();
    });
}

function dibujarCover(ctx, img, x, y, w, h, radius = 20) {
    const ratioImg = img.width / img.height;
    const ratioBox = w / h;
    let sw, sh, sx, sy;
    if (ratioImg > ratioBox) {
        sh = img.height;
        sw = sh * ratioBox;
        sx = (img.width - sw) / 2;
        sy = 0;
    } else {
        sw = img.width;
        sh = sw / ratioBox;
        sx = 0;
        sy = (img.height - sh) / 2;
    }

    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, radius);
    } else {
        ctx.rect(x, y, w, h);
    }
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
}

export async function componerPlantilla({ canvas, fotos, plantillaRuta, escala }) {
    const ctx = canvas.getContext('2d');
    const rollos = Math.max(1, Math.ceil(fotos.length / 3));

    let plantillaImg;
    try {
        plantillaImg = await cargarImagen(plantillaRuta);
    } catch (e) {
        console.warn('Plantilla no encontrada:', plantillaRuta);
        plantillaImg = await generarPlaceholder(BASE_W, BASE_H);
    }

    const pw = plantillaImg.naturalWidth || BASE_W;
    const ph = plantillaImg.naturalHeight || BASE_H;

    const franjaAlto = FRANJA_ALTO_BASE * escala;
    canvas.width = Math.round(pw * escala);
    canvas.height = Math.round((ph * rollos) * escala) + franjaAlto;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < rollos; r++) {
        ctx.drawImage(plantillaImg, 0, r * ph * escala, pw * escala, ph * escala);
    }

    const promesas = fotos.map((dataURL, i) => {
        const rollo = Math.floor(i / 3);
        const slot = i % 3;
        const h = HUECOS_BASE[slot];
        return cargarImagen(dataURL).then(img => {
            const boxX = h.x * pw * escala;
            const boxY = (rollo * ph + h.y * ph) * escala;
            const boxW = h.w * pw * escala;
            const boxH = h.h * ph * escala;
            const radius = 24 * escala;
            dibujarCover(ctx, img, boxX, boxY, boxW, boxH, radius);
        });
    });

    await Promise.all(promesas);

    const franjaY = canvas.height - franjaAlto;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, franjaY, canvas.width, franjaAlto);

    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = Math.max(2, 3 * escala);
    ctx.beginPath();
    ctx.moveTo(0, franjaY);
    ctx.lineTo(canvas.width, franjaY);
    ctx.stroke();

    const fontSize = Math.round(36 * escala);
    ctx.fillStyle = '#FFD700';
    ctx.font = `900 ${fontSize}px 'Playfair Display', serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PhotoMatic V1.6', canvas.width / 2, franjaY + franjaAlto / 2);
}

export function saveCanvasAsPng(canvas, filename) {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                resolve(false);
                return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            resolve(true);
        }, 'image/png');
    });
}