/* ============================================================
   STATE — Componente Alpine "app": estado + orquestación
   Delega lógica pura a los módulos: audio, torch, capture, template
   ============================================================ */

import { REGISTRO_PLANTILLAS, formatearNombrePlantilla, CONFIG_DEFAULT } from './config.js';
import { crearAudioContext, desbloquear, beep, beepFlash } from './audio.js';
import { setHardwareTorch, isTorchSupported } from './torch.js';
import { capturarFrame, waitForFreshFrames } from './capture.js';
import { componerPlantilla, saveCanvasAsPng } from './template.js';

export function app() {
    return {
        /* ---------- ESTADO ---------- */
        estado: 'inicial',
        mostrarConfig: false,
        toastMsg: '',
        numeroRegresiva: 3,
        fotosCapturadas: [],
        stream: null,
        timerIntervalo: null,
        timerRegresiva: null,
        wakeLock: null,
        facingMode: 'user',
        audioCtx: null,

        torchSupported: false,
        torchActive: false,

        config: { ...CONFIG_DEFAULT },

        /* ---------- CICLO DE VIDA ---------- */
        async init() {
            this.cargarConfig();
            await this.iniciarCamara();
            this.registrarSW();

            document.addEventListener('visibilitychange', async () => {
                if (document.hidden) {
                    await this.apagarTorch();
                }
            });
        },

        /* ---------- AUDIO ---------- */
        async desbloquearAudio() {
            if (!this.audioCtx) {
                this.audioCtx = crearAudioContext();
            }
            await desbloquear(this.audioCtx);
        },

        /* ---------- PLANTILLAS ---------- */
        nombrePlantillaActual() {
            const archivo = this.config.plantilla.split('/').pop();
            return formatearNombrePlantilla(archivo);
        },

        plantillasDisponibles() {
            const lista = REGISTRO_PLANTILLAS[this.config.orientacion] || [];
            return lista.map(archivo => ({
                archivo,
                nombre: formatearNombrePlantilla(archivo),
                ruta: `templates/${this.config.orientacion}/${archivo}`
            }));
        },

        cambiarOrientacion(nueva) {
            this.config.orientacion = nueva;
            const rutaEsperada = `templates/${nueva}/rollo-pelicula.png`;
            if (!this.config.plantilla.includes(`/${nueva}/`)) {
                this.config.plantilla = rutaEsperada;
            }
        },

        /* ---------- CONFIGURACIÓN ---------- */
        cargarConfig() {
            const guardado = localStorage.getItem('photomatic_config');
            if (guardado) {
                try {
                    const parsed = JSON.parse(guardado);
                    this.config = { ...this.config, ...parsed };
                    const disponibles = this.plantillasDisponibles().map(p => p.ruta);
                    if (!disponibles.includes(this.config.plantilla)) {
                        this.config.plantilla = `templates/${this.config.orientacion}/rollo-pelicula.png`;
                    }
                } catch (e) { /* config corrupta, usar defaults */ }
            }
        },

        guardarConfig() {
            this.config.tomas = Math.max(3, Math.min(15, Math.round(this.config.tomas / 3) * 3));
            this.config.intervalo = Math.max(1, Math.min(15, this.config.intervalo));
            localStorage.setItem('photomatic_config', JSON.stringify(this.config));
            this.mostrarConfig = false;
            this.mostrarToast('⚙️ Configuración guardada');
        },

        abrirConfig() {
            this.mostrarConfig = true;
            this.desbloquearAudio();
            if (this.stream) {
                this.torchSupported = isTorchSupported(this.stream);
            }
        },

        nombreArchivo() {
            const now = new Date();
            const yy = String(now.getFullYear()).slice(-2);
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            const hh = String(now.getHours()).padStart(2, '0');
            const min = String(now.getMinutes()).padStart(2, '0');
            const e = (this.config.evento || 'PhotoMatic').replace(/\s+/g, '_');
            const s = (this.config.serie || 'Gala').replace(/\s+/g, '_');
            return `${e}_${s}_${yy}${mm}${dd}${hh}${min}.png`;
        },

        /* ---------- TORCH ---------- */
        async encenderTorch() {
            const ok = await setHardwareTorch(this.stream, true);
            if (ok) this.torchActive = true;
            return ok;
        },

        async apagarTorch() {
            await setHardwareTorch(this.stream, false);
            this.torchActive = false;
        },

        /* ---------- CÁMARA ---------- */
        async cambiarCamara() {
            await this.apagarTorch();
            this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
            await this.iniciarCamara();
            this.mostrarToast(`🔄 Cámara ${this.facingMode === 'user' ? 'Frontal' : 'Trasera'}`);
        },

        async iniciarCamara() {
            if (this.stream) {
                this.stream.getTracks().forEach(track => track.stop());
            }
            this.torchActive = false;
            this.torchSupported = false;

            try {
                this.stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: this.facingMode,
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    },
                    audio: false
                });
                const v = document.getElementById('videoCam');
                if (v) {
                    v.srcObject = this.stream;
                    await v.play();
                }

                this.torchSupported = isTorchSupported(this.stream);
                this.estado = 'listo';
            } catch (err) {
                console.error('Error cámara:', err);
                this.estado = 'error';
            }
        },

        /* ---------- RÁFAGA ---------- */
        async iniciarRafaga() {
            if (this.estado === 'capturando' || this.estado === 'cuenta-regresiva') return;
            await this.desbloquearAudio();
            this.fotosCapturadas = [];
            await this.mantenerPantalla();
            this.tomarSiguiente();
        },

        tomarSiguiente() {
            const total = this.config.tomas;
            if (this.fotosCapturadas.length >= total) {
                this.finalizarRafaga();
                return;
            }

            if (this.config.regresiva && this.config.intervalo >= 3) {
                this.estado = 'cuenta-regresiva';
                this.numeroRegresiva = 3;
                beep(this.audioCtx, 600, 0.1);
                this.timerRegresiva = setInterval(() => {
                    this.numeroRegresiva--;
                    if (this.numeroRegresiva > 0) {
                        beep(this.audioCtx, 600, 0.1);
                    } else {
                        clearInterval(this.timerRegresiva);
                        beep(this.audioCtx, 1200, 0.2);
                        this.ejecutarToma();
                    }
                }, 1000);
            } else {
                this.ejecutarToma();
            }
        },

        async ejecutarToma() {
            this.estado = 'capturando';
            let torchOn = false;
            const video = document.getElementById('videoCam');

            try {
                if (this.config.flash) {
                    torchOn = await this.encenderTorch();
                    if (torchOn) {
                        /* Tiempo para que el LED encienda y la AE empiece a ajustar */
                        await new Promise(r => setTimeout(r, 250));
                        /* Garantizar 3 frames frescos del sensor */
                        await waitForFreshFrames(video, 3);
                    }
                }
                this.fotosCapturadas.push(capturarFrame(video));
            } catch (e) {
                console.error('Error en toma:', e);
            } finally {
                this.dispararFlash();
                beepFlash(this.audioCtx);
                if (torchOn) {
                    setTimeout(() => this.apagarTorch(), 250);
                }
            }

            const restantes = this.config.tomas - this.fotosCapturadas.length;
            if (restantes > 0) {
                this.timerIntervalo = setTimeout(
                    () => this.tomarSiguiente(),
                    this.config.intervalo * 1000
                );
            } else {
                this.finalizarRafaga();
            }
        },

        async finalizarRafaga() {
            clearTimeout(this.timerIntervalo);
            clearInterval(this.timerRegresiva);
            this.liberaPantalla();
            await this.apagarTorch();
            await this.componerYDescargar();
        },

        async detenerRafaga() {
            clearTimeout(this.timerIntervalo);
            clearInterval(this.timerRegresiva);
            this.liberaPantalla();
            await this.apagarTorch();
            if (this.fotosCapturadas.length >= 3) {
                await this.componerYDescargar();
            } else {
                this.estado = 'listo';
                this.mostrarToast('⚠️ Necesitas al menos 3 tomas');
            }
        },

        /* ---------- COMPOSICIÓN + DESCARGA ---------- */
        async componerYDescargar() {
            const canvas = document.getElementById('canvasResultado');
            if (!canvas) {
                this.mostrarToast('❌ Error: vista de resultado no encontrada');
                this.estado = 'listo';
                return;
            }
            try {
                await componerPlantilla({
                    canvas,
                    fotos: this.fotosCapturadas,
                    plantillaRuta: this.config.plantilla,
                    escala: this.config.escala
                });
                this.estado = 'resultado';
                await this.descargarResultado();
            } catch (e) {
                console.error('Error componiendo plantilla:', e);
                this.mostrarToast('❌ Error al generar el rollo');
                this.estado = 'listo';
            }
        },

        async descargarResultado() {
            const canvas = document.getElementById('canvasResultado');
            if (!canvas) return;
            const ok = await saveCanvasAsPng(canvas, this.nombreArchivo());
            if (ok) this.mostrarToast('✅ Rollo guardado en Descargas');
        },

        /* ---------- FLASH OVERLAY ---------- */
        dispararFlash() {
            if (!this.config.flash) return;
            const ov = document.getElementById('flashOverlay');
            if (!ov) return;
            ov.classList.add('activo');
            setTimeout(() => ov.classList.remove('activo'), 120);
        },

        /* ---------- WAKE LOCK ---------- */
        async mantenerPantalla() {
            try {
                if ('wakeLock' in navigator) {
                    this.wakeLock = await navigator.wakeLock.request('screen');
                }
            } catch (e) { /* opcional */ }
        },

        liberaPantalla() {
            try {
                if (this.wakeLock) this.wakeLock.release();
            } catch (e) { /* silencioso */ }
        },

        /* ---------- SESIÓN ---------- */
        nuevaSesion() {
            this.fotosCapturadas = [];
            this.estado = 'listo';
        },

        mostrarToast(msg) {
            this.toastMsg = msg;
            setTimeout(() => this.toastMsg = '', 2800);
        },

        registrarSW() {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('./sw.js')
                    .catch(e => console.warn('SW no registrado', e));
            }
        }
    };
}