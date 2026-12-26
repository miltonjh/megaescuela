/* ============================================================
   CAPTURA — Tomar frames del elemento <video>
   ============================================================ */

export function capturarFrame(video) {
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 1280;
    c.height = video.videoHeight || 720;
    const ctx = c.getContext('2d');
    ctx.drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.92);
}

/* Espera N frames frescos del <video>.
   Usa requestVideoFrameCallback (Chrome 83+) para saber cuándo
   el sensor entrega un frame nuevo. Fallback a doble rAF.
   Timeout de seguridad: 2s. */
export function waitForFreshFrames(video, count = 1) {
    return new Promise((resolve) => {
        let remaining = count;
        const totalTimeout = setTimeout(resolve, 2000);

        const step = () => {
            if (remaining <= 0) {
                clearTimeout(totalTimeout);
                resolve();
                return;
            }
            remaining--;
            if ('requestVideoFrameCallback' in video) {
                video.requestVideoFrameCallback(() => {
                    if (remaining <= 0) {
                        clearTimeout(totalTimeout);
                        resolve();
                    } else {
                        step();
                    }
                });
            } else {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        if (remaining <= 0) {
                            clearTimeout(totalTimeout);
                            resolve();
                        } else {
                            step();
                        }
                    });
                });
            }
        };

        step();
    });
}