async function iniciarCamara(facingMode) {
    // Detener stream anterior si existe (se maneja desde app.js pasando el stream actual)
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }, 
            audio: false
        });
        const v = document.getElementById('videoCam');
        v.srcObject = stream;
        await v.play();
        return stream;
    } catch (err) { 
        console.error(err);
        return null; 
    }
}

function capturarFrame() {
    const video = document.getElementById('videoCam');
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 1280; 
    c.height = video.videoHeight || 720;
    c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.92);
}