// Start the server in-process and make a single HTTP request to verify response
const app = require('./index.js');
const http = require('http');

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  // make the request after the server is listening
  http.get(`http://localhost:${PORT}`, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('RESPONSE:' + data);
      server.close(() => process.exit(0));
    });
  }).on('error', (err) => {
    console.error('ERROR:', err.message || err);
    server.close(() => process.exit(1));
  });
});

