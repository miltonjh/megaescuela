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
        // En js/state.js

       // En js/state.js

async cambiarCamara() {
    // 1. Detener la cámara actual y esperar para liberar el hardware
    await this.apagarTorch();
    if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    // 2. Alternar el modo de cámara
    this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';

    // 3. Usar la sintaxis 'exact' para forzar la cámara deseada
    const constraints = {
        audio: false,
        video: {
            facingMode: { exact: this.facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 }
        }
    };

    try {
        // 4. Intentar obtener el nuevo stream
        this.stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // 5. Verificar que la cámara obtenida es la correcta
        const videoTrack = this.stream.getVideoTracks()[0];
        const settings = videoTrack.getSettings();
        
        if (settings.facingMode && settings.facingMode !== this.facingMode) {
            console.warn(`Se esperaba ${this.facingMode} pero se obtuvo ${settings.facingMode}.`);
            // No es la cámara correcta, intentar forzar por deviceId
            await this.forzarCamaraPorDeviceId(this.facingMode);
        } else {
            // La cámara es la correcta, actualizar el video
            const v = document.getElementById('videoCam');
            if (v) {
                v.srcObject = this.stream;
                await v.play();
            }
        }
        
        this.torchSupported = isTorchSupported(this.stream);
        this.estado = 'listo';
        this.mostrarToast(`🔄 Cámara ${this.facingMode === 'user' ? 'Frontal' : 'Trasera'}`);

    } catch (err) {
        console.error('Error al cambiar de cámara:', err);
        
        // 6. Manejo de errores específicos
        if (err.name === 'OverconstrainedError') {
            // El navegador no pudo cumplir la restricción 'exact'.
            // Esto a menudo ocurre porque el permiso para esa cámara no se ha otorgado aún.
            // Forzamos un diálogo de permiso genérico pidiendo cualquier cámara.
            try {
                await navigator.mediaDevices.getUserMedia({ video: true });
                // Una vez obtenido el permiso, reintentamos el cambio de cámara.
                await this.cambiarCamara();
                return;
            } catch (permErr) {
                console.error('Fallo al solicitar permiso genérico:', permErr);
            }
        }
        
        // Mensaje de error para el usuario
        this.mostrarToast('❌ No se pudo acceder a la cámara seleccionada. Revisa los permisos.', 5000);
        
        // Intentar volver a la cámara que funcionaba
        this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
        await this.iniciarCamara();
    }
},

// Función de respaldo para forzar la cámara por su ID de dispositivo
async forzarCamaraPorDeviceId(facingModeDeseado) {
    try {
        // Primero, asegurarse de que tenemos permiso para enumerar dispositivos.
        // Una forma de hacerlo es solicitar un stream genérico si aún no tenemos uno.
        if (!this.stream) {
            await navigator.mediaDevices.getUserMedia({ video: true });
        }
        
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        
        // Buscar el dispositivo que coincida con la etiqueta deseada
        const targetDevice = videoDevices.find(device => {
            const label = device.label.toLowerCase();
            if (facingModeDeseado === 'user') {
                return label.includes('front') || label.includes('前置');
            } else {
                return label.includes('back') || label.includes('后置') || label.includes('rear');
            }
        });

        if (!targetDevice) {
            throw new Error('No se encontró el dispositivo de cámara deseado.');
        }

        // Detener el stream incorrecto antes de pedir el correcto
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
        }

        // Solicitar la cámara por su ID exacto
        this.stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { deviceId: { exact: targetDevice.deviceId } }
        });

        const v = document.getElementById('videoCam');
        if (v) {
            v.srcObject = this.stream;
            await v.play();
        }
    } catch (err) {
        console.error('Error en el fallback por deviceId:', err);
        throw err;
    }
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
