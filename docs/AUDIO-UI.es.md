# Biblioteca compacta y salidas directas (beta 1.3)

[English](AUDIO-UI.en.md) · [Guía principal](GUIDE.es.md)

La biblioteca tiene pads compactos y vista de lista, con búsqueda, colecciones y atajos. Los iconos se asignan localmente por pistas del nombre y la colección: voz, risas, alarmas, ambiente, instrumentos, juegos y música. Son sugerencias; no se reconoce el audio ni se extraen portadas. Renombrar un sonido puede cambiar el icono sugerido. El audio original se conserva.

El mezclador inferior siempre está visible:

- **Al juego:** música enviada por la salida virtual configurada.
- **Solo yo:** volumen independiente de tus audífonos. El botón de audífonos silencia únicamente tu escucha.
- **Mi voz:** ganancia del micrófono, hasta 200%. Su botón activa/desactiva la captura física. El envío de música nunca controla el nivel de voz.

Pulsa **Activar para juegos** en la barra lateral para conectar voz y música. Comprueba el medidor real de voz y usa Ayuda para grabar seis segundos del micrófono virtual. Ajusta tu voz antes de subir la música. **Voz clara**, en Ajustes de audio, aplica un filtro de graves a 75 Hz y compresión suave; puedes apagarlo para comparar con el micrófono sin procesar. No usa servicios de voz en la nube. Los filtros pueden cambiar el timbre; no recuperan una mala grabación de entrada.

## Cambios de reproducción y límites

La escucha local ahora usa `AudioContext.destination`, con selección de dispositivo mediante `AudioContext.setSinkId`. La mezcla del juego cruza un MediaStream local hacia un segundo AudioContext que reproduce directamente en el dispositivo virtual. Las salidas ya no reproducen streams en vivo mediante elementos HTML de audio, eliminando ese reproductor intermedio y su ruta de búfer. Los archivos siguen usando el decodificador de Electron; su velocidad se mantiene a 1×. Referencia: [salidas directas de audio en Chrome](https://developer.chrome.com/blog/audiocontext-setsinkid/).

Esto elimina una posible ruta de acumulación para la aceleración temporal reportada; no se reprodujo el fallo original ni se demostró que se originara ahí. Los controladores virtuales, formatos de Windows y filtros del juego todavía pueden afectar el audio. PulsePad no cambia automáticamente la frecuencia de los controladores.

Las pruebas comprueban niveles reales de Web Audio, un tono de 440 Hz en el segundo contexto antes/después de suspenderlo, avance del reloj durante cambios de ruta, velocidad 1×, pausa y búsqueda, fallos de salida por separado, perfiles guardados y una biblioteca de 80 sonidos en la ventana mínima. Además, una prueba local del puente real CABLE Input → CABLE Output capturó el tono a 439.45 Hz, RMS 0.0807 y 48 kHz, con referencia de 440 Hz. Esto comprueba señal a través de VB-CABLE en este PC; no verifica la calidad del micrófono físico ni la recepción en una partida. Si el juego corta música, revisa supresión de ruido, ganancia automática, sensibilidad y pulsar para hablar; compáralo con la grabación local del micrófono virtual.

La app incluye una marca propia en SVG/PNG/ICO, icono de ventana, ejecutable, instalador y favicon. Las compilaciones siguen sin firma. Se conservan biblioteca y ajustes de perfiles.

CI usa salidas silenciosas explícitas porque el servidor no tiene un dispositivo de audio físico. Las pruebas locales con dispositivos y VB-CABLE se hicieron aparte de esa ruta de CI.
