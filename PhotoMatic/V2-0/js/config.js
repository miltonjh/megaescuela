/* REGISTRO DE PLANTILLAS */
const REGISTRO_PLANTILLAS = {
    vertical: [
        'rollo-pelicula.png', // Predeterminada
        'navidad.png',
        'mis-15-anos.png'
    ],
    horizontal: [
        'rollo-pelicula.png', // Predeterminada
        'panoramica.png'
    ]
};

function formatearNombre(archivo) {
    return archivo.replace(/\.(png|jpg)$/i, '').split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

/* Coordenadas ajustadas (imágenes más juntas) */
const HUECOS_BASE = [
    { x: 0.14, y: 0.18, w: 0.72, h: 0.24 },
    { x: 0.14, y: 0.43, w: 0.72, h: 0.24 },
    { x: 0.14, y: 0.68, w: 0.72, h: 0.24 }
];

const BASE_W = 591;
const BASE_H = 1594;