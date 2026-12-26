/* ============================================================
   CONSTANTES Y UTILIDADES PURAS (sin estado, sin DOM)
   ============================================================ */

export const REGISTRO_PLANTILLAS = {
    vertical: [
        'rollo-pelicula.png',
        'navidad.png',
        'mis-15-anos.png',
        'boda.png',
        'cumpleanos.png'
    ],
    horizontal: [
        'rollo-pelicula.png',
        'panoramica.png',
        'grupo-familiar.png'
    ]
};

export function formatearNombrePlantilla(archivo) {
    const sinExtension = archivo.replace(/\.(png|jpg|jpeg|webp)$/i, '');
    return sinExtension
        .split('-')
        .map(palabra => palabra.charAt(0).toUpperCase() + palabra.slice(1))
        .join(' ');
}

export const HUECOS_BASE = [
    { x: 0.14, y: 0.20, w: 0.72, h: 0.24 },
    { x: 0.14, y: 0.45, w: 0.72, h: 0.24 },
    { x: 0.14, y: 0.70, w: 0.72, h: 0.24 }
];

export const BASE_W = 591;
export const BASE_H = 1594;
export const FRANJA_ALTO_BASE = 80;

export const CONFIG_DEFAULT = {
    orientacion: 'vertical',
    plantilla: 'templates/vertical/rollo-pelicula.png',
    evento: '',
    serie: 'Gala',
    tomas: 3,
    intervalo: 3,
    escala: 1,
    flash: true,
    regresiva: true
};
