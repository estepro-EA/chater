const express = require('express');
const { Server } = require('ws');

const PORT = process.env.PORT || 443;
const server = express();

// Ruta básica por si entras desde el navegador al link de Render
server.get('/', (req, res) => {
    res.send('<h1>Servidor Chater Activo y Corriendo</h1>');
});

const httpServer = server.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
});

// Crear el servidor de WebSockets sobre el mismo puerto
const wss = new Server({ server: httpServer });

// Historial temporal en memoria para los chats anteriores (< y >)
let historialGlobal = [
    { remitente: "SISTEMA", texto: "Servidor iniciado correctamente." }
];

wss.on('connection', (ws) => {
    console.log('Cliente conectado desde ESP32 o Web');

    // Al conectarse, le enviamos el último mensaje del historial para que no inicie vacío
    if (historialGlobal.length > 0) {
        const ultimo = historialGlobal[historialGlobal.length - 1];
        ws.send(JSON.stringify({ type: "init", de: ultimo.remitente, msg: ultimo.texto }));
    }

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log("Mensaje recibido:", data);

            // Estructura esperada: { de: "ESTEBAN", para: "ALEJO", msg: "Hola" }
            if (data.de && data.msg) {
                // Guardar en el historial local del servidor (máximo 5)
                historialGlobal.push({ remitente: data.de, texto: data.msg });
                if (historialGlobal.length > 5) {
                    historialGlobal.shift(); // Saca el más viejo para mantener solo 5
                }

                // Reenviar el mensaje a todos los dispositivos conectados
                wss.clients.forEach((client) => {
                    if (client.readyState === ws.OPEN) {
                        client.send(JSON.stringify({
                            type: "chat",
                            de: data.de,
                            msg: data.msg
                        }));
                    }
                });
            }
        } catch (error) {
            console.error("Error al procesar formato JSON:", error);
        }
    });

    ws.on('close', () => {
        console.log('Cliente desconectado');
    });
});