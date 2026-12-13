
CREATE DATABASE IF NOT EXISTS tradeiq;
USE tradeiq;

-- 1. Store registered users
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Store each user's paper trading account
CREATE TABLE paper_accounts (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    virtual_balance DECIMAL(15,2) NOT NULL DEFAULT 100000.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 3. Store portfolio holdings
CREATE TABLE portfolio (
    holding_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    stock_symbol VARCHAR(30) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    average_price DECIMAL(15,2) NOT NULL DEFAULT 0,
    UNIQUE (user_id, stock_symbol),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 4. Store paper trading orders
CREATE TABLE orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    stock_symbol VARCHAR(30) NOT NULL,
    order_type ENUM('BUY', 'SELL') NOT NULL,
    price DECIMAL(15,2) NOT NULL,
    quantity INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 5. Store completed trades
CREATE TABLE trades (
    trade_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    stock_symbol VARCHAR(30) NOT NULL,
    trade_type ENUM('BUY', 'SELL') NOT NULL,
    price DECIMAL(15,2) NOT NULL,
    quantity INT NOT NULL,
    total_amount DECIMAL(15,2) NOT NULL,
    traded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);