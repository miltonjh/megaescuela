/* ============================================================
   AUDIO — Web Audio API
   El AudioContext lo gestiona state.js (creación perezosa).
   ============================================================ */

export function crearAudioContext() {
    try {
        return new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
        console.warn('AudioContext no disponible:', e);
        return null;
    }
}

export async function desbloquear(ctx) {
    try {
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
    } catch (e) {
        console.warn('Audio no disponible:', e);
    }
}

export function beep(ctx, freq, dur) {
    try {
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g);
        g.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        g.gain.setValueAtTime(0.3, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + dur);
        osc.start();
        osc.stop(ctx.currentTime + dur);
    } catch (e) {
        console.warn('Error beep:', e);
    }
}

export function beepFlash(ctx) {
    try {
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();
        const dur = 0.15;
        const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = 0.35;
        src.connect(g);
        g.connect(ctx.destination);
        src.start();
    } catch (e) {
        console.warn('Error beepFlash:', e);
    }
}