/* ============================================================
   VIEWS — Carga de los fragmentos HTML al contenedor
   ============================================================ */

const VISTAS = [
    'error.html',
    'camera.html',
    'result.html',
    'settings.html'
];

export async function loadViews(containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
        throw new Error(`Contenedor de vistas no encontrado: #${containerId}`);
    }

    const htmls = await Promise.all(
        VISTAS.map(async (archivo) => {
            const resp = await fetch(`./views/${archivo}`);
            if (!resp.ok) {
                throw new Error(`No se pudo cargar vista ${archivo}: ${resp.status}`);
            }
            return resp.text();
        })
    );

    container.innerHTML = htmls.join('\n');
}