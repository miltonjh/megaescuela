/* ============================================================
   TORCH — Control del LED físico del teléfono
   API: MediaStreamTrack.applyConstraints({ advanced: [{ torch }] })
   IMPORTANTE: consultar capabilities FRESCAS en cada llamada.
   Cachear el resultado al arrancar rompe el LED en muchos Android
   porque la cámara aún no está "caliente".
   ============================================================ */

export function isTorchSupported(stream) {
    if (!stream) return false;
    const track = stream.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== 'function') return false;
    try {
        const caps = track.getCapabilities();
        return !!(caps && caps.torch);
    } catch (e) {
        return false;
    }
}

export async function setHardwareTorch(stream, enabled) {
    if (!stream) return false;
    const track = stream.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== 'function') return false;

    try {
        const caps = track.getCapabilities();
        if (caps && caps.torch) {
            await track.applyConstraints({
                advanced: [{ torch: Boolean(enabled) }]
            });
            return true;
        }
    } catch (e) {
        /* silencioso: si falla el OFF no debe romper la app */
    }
    return false;
}