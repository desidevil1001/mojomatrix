import fastify from 'fastify';
import websocket from '@fastify/websocket';

async function testWs() {
  const app = fastify();
  await app.register(websocket);

  app.route({
    method: 'GET',
    url: '/',
    handler: async (req, reply) => {
      return { type: 'http', message: 'Hello from HTTP GET on /' };
    },
    wsHandler: (connection, req) => {
      connection.socket.send('Hello from WebSocket on /');
    }
  });

  await app.listen({ port: 51999, host: '127.0.0.1' });
  console.log('Test server started on 51999');

  // Test HTTP GET
  const res = await fetch('http://127.0.0.1:51999/');
  const json = await res.json();
  console.log('HTTP GET response:', json);

  // Test WebSocket
  const { WebSocket: WsClient } = await import('ws');
  const ws = new WsClient('ws://127.0.0.1:51999/');
  await new Promise((resolve) => {
    ws.on('message', (msg) => {
      console.log('WS response:', msg.toString());
      ws.close();
      resolve(null);
    });
  });

  await app.close();
}

testWs().catch(console.error);
