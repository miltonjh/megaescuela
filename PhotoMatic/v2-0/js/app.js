function app() {
    return {
        estado: 'listo',
        mostrarConfig: false,
        toastMsg: '',
        numeroRegresiva: 3,
        fotosCapturadas: [],
        stream: null,
        timerIntervalo: null,
        timerRegresiva: null,
        facingMode: 'user',

        config: {
            orientacion: 'vertical',
            plantilla: 'templates/vertical/rollo-pelicula.png',
            evento: '',
            serie: 'Gala',
            tomas: 3,
            intervalo: 3,
            escala: 1,
            flash: true,
            regresiva: true
        },

        async init() {
            this.cargarConfig();
            await this.iniciarCamara();
            this.registrarSW();
        },

        plantillasDisponibles() {
            return (REGISTRO_PLANTILLAS[this.config.orientacion] || []).map(a => ({
                archivo: a, nombre: formatearNombre(a), ruta: `templates/${this.config.orientacion}/${a}`
            }));
        },

        cambiarOrientacion(nueva) {
            this.config.orientacion = nueva;
            if (!this.config.plantilla.includes(`/${nueva}/`)) {
                this.config.plantilla = `templates/${nueva}/rollo-pelicula.png`;
            }
        },

        cargarConfig() {
            const g = localStorage.getItem('photomatic_config');
            if (g) { try { this.config = { ...this.config, ...JSON.parse(g) }; } catch(e){} }
        },

        guardarConfig() {
            localStorage.setItem('photomatic_config', JSON.stringify(this.config));
            this.mostrarConfig = false;
            this.mostrarToast('⚙️ Configuración guardada');
        },

        abrirConfig() { this.mostrarConfig = true; desbloquearAudio(); },

        nombreArchivo() {
            const now = new Date();
            const yy = String(now.getFullYear()).slice(-2);
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            const hh = String(now.getHours()).padStart(2, '0');
            const min = String(now.getMinutes()).padStart(2, '0');
            return `${(this.config.evento || 'PhotoMatic').replace(/\s+/g,'_')}_${yy}${mm}${dd}${hh}${min}.png`;
        },

        async cambiarCamara() {
            this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
            await this.iniciarCamara();
            this.mostrarToast(`🔄 Cámara ${this.facingMode === 'user' ? 'Frontal' : 'Trasera'}`);
        },

        async iniciarCamara() {
            if (this.stream) this.stream.getTracks().forEach(t => t.stop());
            this.stream = await iniciarCamara(this.facingMode);
            this.estado = this.stream ? 'listo' : 'error';
        },

        async iniciarRafaga() {
            if (this.estado === 'capturando') return;
            await desbloquearAudio();
            this.fotosCapturadas = [];
            this.tomarSiguiente();
        },

        tomarSiguiente() {
            if (this.fotosCapturadas.length >= this.config.tomas) { this.finalizarRafaga(); return; }
            if (this.config.regresiva && this.config.intervalo >= 3) {
                this.estado = 'cuenta-regresiva';
                this.numeroRegresiva = 3;
                beep(600, 0.1);
                this.timerRegresiva = setInterval(() => {
                    this.numeroRegresiva--;
                    if (this.numeroRegresiva > 0) beep(600, 0.1);
                    else { clearInterval(this.timerRegresiva); beep(1200, 0.2); this.ejecutarToma(); }
                }, 1000);
            } else { this.ejecutarToma(); }
        },

        ejecutarToma() {
            this.estado = 'capturando';
            this.fotosCapturadas.push(capturarFrame());
            
            // ✅ FLASH: EXACTAMENTE como en la versión que funciona (inline)
            if (this.config.flash) {
                const ov = document.getElementById('flashOverlay');
                ov.classList.add('activo');
                setTimeout(() => ov.classList.remove('activo'), 120);
            }
            
            beepFlash();
            const restantes = this.config.tomas - this.fotosCapturadas.length;
            if (restantes > 0) this.timerIntervalo = setTimeout(() => this.tomarSiguiente(), this.config.intervalo * 1000);
            else this.finalizarRafaga();
        },

        finalizarRafaga() {
            clearTimeout(this.timerIntervalo); clearInterval(this.timerRegresiva);
            this.componerPlantilla();
        },

        detenerRafaga() {
            clearTimeout(this.timerIntervalo); clearInterval(this.timerRegresiva);
            if (this.fotosCapturadas.length >= 3) this.componerPlantilla();
            else { this.estado = 'listo'; this.mostrarToast('⚠️ Mínimo 3 tomas'); }
        },

        async componerPlantilla() {
            const canvas = await componerPlantilla(this.fotosCapturadas, this.config);
            this.estado = 'resultado';
            descargarResultado(canvas, this.nombreArchivo());
            this.mostrarToast('✅ Guardado en Descargas');
        },

        nuevaSesion() { this.fotosCapturadas = []; this.estado = 'listo'; },
        mostrarToast(m) { this.toastMsg = m; setTimeout(() => this.toastMsg = '', 2800); },
        registrarSW() { if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.warn(e)); }
    }
}