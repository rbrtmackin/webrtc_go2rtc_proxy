const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/index.html') {
        fs.readFile(path.join(__dirname, 'media-client.html'), (err, data) => {
            if (err) {
                res.writeHead(500);
                res.end('Error loading media-client.html');
            } else {
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end(data);
            }
        });
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

const wss = new WebSocket.Server({ server });

let serverClient = null;
let webClients = new Set();

wss.on('connection', (ws) => {
    console.log('Client connected');

ws.on('message', (message) => {
    try {
        const data = JSON.parse(message);
        console.log('Received:', data.type, 'from:', ws.isServer ? 'media-server' : 'web-client');

        if (data.type === 'register-server') {
            serverClient = ws;
            ws.isServer = true;
            console.log('Media server registered');
        } else if (data.type === 'register-client') {
            webClients.add(ws);
            ws.isServer = false;
            console.log('Web client registered');
            
            if (serverClient) {
                serverClient.send(JSON.stringify({ type: 'client-ready' }));
            }
        } else {
            // Forward messages between server and clients
            if (ws.isServer && webClients.size > 0) {
                console.log('Forwarding message from media-server to', webClients.size, 'clients');
                webClients.forEach(client => {
                    if (client.readyState === WebSocket.OPEN) {
                        console.log('Sending to web client:', data.type);  // ADD THIS
                        client.send(message);
                    }
                });
            } else if (!ws.isServer && serverClient) {
                console.log('Forwarding message from web-client to media-server');
                if (serverClient.readyState === WebSocket.OPEN) {
                    serverClient.send(message);
                }
            } else {
                console.log('Cannot forward - no destination available');  // ADD THIS
            }
        }
    } catch (error) {
        console.error('Error handling message:', error);
    }
});

    ws.on('close', () => {
        if (ws.isServer) {
            console.log('Media server disconnected');
            serverClient = null;
        } else {
            console.log('Web client disconnected');
            webClients.delete(ws);
        }
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

const PORT = 8081;
server.listen(PORT, () => {
    console.log(`Media signaling server running on http://localhost:${PORT}`);
});