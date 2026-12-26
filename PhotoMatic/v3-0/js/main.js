/* ============================================================
   MAIN — Bootstrap de la aplicación
   1. Carga las vistas HTML (fetch)
   2. Registra el componente Alpine "app"
   3. Arranca Alpine (procesa body + vistas inyectadas)
   ============================================================ */

import Alpine from 'alpinejs';
import { app } from './state.js';
import { loadViews } from './views.js';

window.Alpine = Alpine;

async function boot() {
    try {
        await loadViews('view-container');
        Alpine.data('app', app);
        Alpine.start();
        console.log('✅ PhotoMatic iniciado');
    } catch (e) {
        console.error('❌ Error crítico al iniciar PhotoMatic:', e);
        document.body.innerHTML = `
            <div style="padding:20px;color:#f00;font-family:sans-serif;background:#000;min-height:100vh">
                <h2>Error al iniciar PhotoMatic</h2>
                <pre style="white-space:pre-wrap">${e.message}</pre>
            </div>`;
    }
}

boot();