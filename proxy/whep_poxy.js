const WebSocket = require('ws');
const fetch = require('node-fetch');

class WebRTCWhepBridge {
    constructor(signalingUrl, whepUrl) {
        this.signalingUrl = signalingUrl;
        this.whepUrl = whepUrl;
        this.ws = null;
        this.whepResourceUrl = null;
    }

    // Connect to the signaling server and register as server
    connectToSignaling() {
        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(this.signalingUrl);

            this.ws.on('open', () => {
                console.log('Connected to signaling server');
                
                // Register as media server
                this.sendSignalingMessage({
                    type: 'register-server'
                });
                
                console.log('Registered as media server');
                resolve();
            });

            this.ws.on('message', async (data) => {
                await this.handleSignalingMessage(JSON.parse(data));
            });

            this.ws.on('error', (error) => {
                console.error('WebSocket error:', error);
                reject(error);
            });

            this.ws.on('close', () => {
                console.log('Disconnected from signaling server');
            });
        });
    }

    // Handle incoming signaling messages
    async handleSignalingMessage(message) {
        console.log('Received signaling message:', message.type);

        switch (message.type) {
            case 'client-ready':
                console.log('Web client is ready and will send offer...');
                break;
                
            case 'offer':
                // Client sent offer, forward to WHEP and return answer
                await this.handleOfferFromClient(message);
                break;
                
            case 'ice-candidate':
                // WHEP typically doesn't use trickle ICE, so we can ignore these
                console.log('Received ICE candidate from client (WHEP uses ICE in SDP)');
                break;
                
            default:
                console.log('Unknown message type:', message.type);
        }
    }

    // Handle offer from web client - forward to WHEP
   async handleOfferFromClient(message) {
    try {
        console.log('Received offer from web client');
        console.log('Forwarding offer to go2rtc...');
        
        const response = await fetch(this.whepUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain; charset=utf-8'
            },
            body: message.sdp
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`go2rtc request failed: ${response.status} - ${errorText}`);
        }

        const answerSdp = await response.text();

        // ADD THESE LOGGING LINES:
        console.log('Received answer from go2rtc');
        console.log('Answer SDP length:', answerSdp.length);
        console.log('Answer SDP preview:', answerSdp.substring(0, 150));
        console.log('Forwarding answer to web client...');

        this.sendSignalingMessage({
            type: 'answer',
            sdp: answerSdp
        });

        console.log('✓ Successfully sent answer to web client');

    } catch (error) {
        console.error('Error handling offer from client:', error);
        
        this.sendSignalingMessage({
            type: 'error',
            message: 'Failed to connect to go2rtc: ' + error.message
        });
    }
}

    // Send message to signaling server
    sendSignalingMessage(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        } else {
            console.error('WebSocket not open, cannot send message');
        }
    }

    // Disconnect from WHEP server
    async disconnectWhep() {
        if (this.whepResourceUrl) {
            try {
                console.log('Sending DELETE to WHEP resource...');
                await fetch(this.whepResourceUrl, {
                    method: 'DELETE'
                });
                console.log('Disconnected from WHEP server');
                this.whepResourceUrl = null;
            } catch (error) {
                console.error('Error disconnecting from WHEP:', error);
            }
        }
    }

    // Cleanup
    async cleanup() {
        console.log('Cleaning up...');
        
        await this.disconnectWhep();
        
        if (this.ws) {
            this.ws.close();
        }
    }
}

// Usage
async function main() {
    const signalingUrl = 'ws://localhost:8081'; // Your signaling server
    //const whepUrl = 'http://localhost:1984/stream/your_camera/whep'; // Your WHEP endpoint
    const whepUrl = 'http://localhost:1984/api/webrtc?src=your_camera';  // Legacy API


    const bridge = new WebRTCWhepBridge(signalingUrl, whepUrl);

    try {
        // Connect to signaling server (register as server)
        await bridge.connectToSignaling();

        console.log('');
        console.log('═══════════════════════════════════════════════');
        console.log('  WHEP Bridge is running (Proxy Mode)');
        console.log('═══════════════════════════════════════════════');
        console.log('');
        console.log('Status:');
        console.log('  ✓ Registered as media server on signaling');
        console.log('  ✓ Ready to proxy WHEP connections');
        console.log('  ⏳ Waiting for web clients...');
        console.log('');
        console.log('Flow:');
        console.log('  1. Web client connects → sends offer');
        console.log('  2. Bridge forwards offer → WHEP server');
        console.log('  3. Bridge returns answer → web client');
        console.log('  4. Media flows: Client ↔ WHEP (direct)');
        console.log('');
        console.log('Press Ctrl+C to stop');
        console.log('═══════════════════════════════════════════════');
        console.log('');

        // Handle graceful shutdown
        process.on('SIGINT', async () => {
            console.log('\n\nShutting down...');
            await bridge.cleanup();
            process.exit(0);
        });

        process.on('SIGTERM', async () => {
            console.log('\n\nShutting down...');
            await bridge.cleanup();
            process.exit(0);
        });

    } catch (error) {
        console.error('Error:', error);
        await bridge.cleanup();
        process.exit(1);
    }
}

// Run the application
main();