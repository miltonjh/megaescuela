/* ✅ FLASH INTACTO - EXACTAMENTE COMO EN LA VERSIÓN QUE FUNCIONA */
function dispararFlash(config) {
    if (!config.flash) return;
    const ov = document.getElementById('flashOverlay');
    ov.classList.add('activo');
    setTimeout(() => ov.classList.remove('activo'), 120);
}