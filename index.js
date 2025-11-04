const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
const requestLogger = require('./src/middleware/requestLogger');
const authMiddleware = require('./src/middleware/authMiddleware');
const errorHandler = require('./src/middleware/errorHandler');

app.use(express.json());
app.use(requestLogger);
app.use(authMiddleware);

// Routes
app.use('/auth', require('./src/routes/auth'));
app.use('/users', require('./src/routes/users'));
app.use('/wallet', require('./src/routes/wallet'));
app.use('/transactions', require('./src/routes/transactions'));
app.use('/bills', require('./src/routes/bills'));
app.use('/pos', require('./src/routes/pos'));
app.use('/admin', require('./src/routes/admin'));
app.use('/vendor', require('./src/routes/vendor'));

app.get('/', (req, res) => {
  res.send('Hello from Back_End!');
});

// Error handler (last)
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
