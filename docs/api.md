# API Documentation

## Authentication

### POST /auth/login
```json
{
  "email": "user@example.com",
  "password": "secret"
}
```

## Users

### GET /users
Lists all users (requires auth)

### GET /users/:id
Get user by ID

## Wallet

### GET /wallet
Get wallet balance

### POST /wallet
Create new wallet
```json
{
  "userId": "123",
  "balance": 100
}
```

## Transactions

### GET /transactions
List transactions

### POST /transactions
Create transaction
```json
{
  "fromWallet": "w1",
  "toWallet": "w2",
  "amount": 50
}
```

## Bills

### GET /bills
List bills

### POST /bills/pay
Pay a bill
```json
{
  "biller": "ELECTRIC-CO",
  "amount": 75
}
```

## Point of Sale (POS)

### GET /pos/status
Check POS status

### POST /pos/process
Process payment
```json
{
  "amount": 100,
  "currency": "USD",
  "source": "card_123"
}
```