const http = require('http');
const app = require('../../index');

// Start the app on an ephemeral port and request the root endpoint
const server = app.listen(0, () => {
  const port = server.address().port;
  http.get(`http://localhost:${port}`, (res) => {
    let data = '';
    res.on('data', (chunk) => (data += chunk));
    res.on('end', () => {
      if (!data || !data.includes('Hello from Back_End')) {
        console.error('Unexpected response:', data);
        server.close(() => process.exit(1));
        return;
      }
      console.log('tests/integration/api.test.js passed');
      server.close(() => process.exit(0));
    });
  }).on('error', (err) => {
    console.error('Request error', err);
    server.close(() => process.exit(1));
  });
});
