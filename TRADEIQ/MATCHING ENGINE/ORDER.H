#ifndef ORDER_H
#define ORDER_H

#define MAX_ORDERS 100

typedef struct {
    int orderId;
    char stock[20];
    char type[5];       // BUY or SELL
    float price;
    int quantity;
    long long timestamp;
} Order;

void addBuyOrder(Order order);
void addSellOrder(Order order);

void displayBuyOrders();
void displaySellOrders();

int getBuyCount();
int getSellCount();

Order getBuyOrder(int index);
Order getSellOrder(int index);

void updateBuyOrder(int index, int quantity);
void updateSellOrder(int index, int quantity);

void removeBuyOrder(int index);
void removeSellOrder(int index);

#endif