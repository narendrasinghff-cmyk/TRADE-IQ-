#include <stdio.h>
#include "order.h"

Order buyOrders[MAX_ORDERS];
Order sellOrders[MAX_ORDERS];

int buyCount = 0;
int sellCount = 0;

/* Add BUY order */
void addBuyOrder(Order order)
{
    if (buyCount >= MAX_ORDERS)
    {
        printf("Buy order book is full!\n");
        return;
    }

    buyOrders[buyCount] = order;
    buyCount++;
}

/* Add SELL order */
void addSellOrder(Order order)
{
    if (sellCount >= MAX_ORDERS)
    {
        printf("Sell order book is full!\n");
        return;
    }

    sellOrders[sellCount] = order;
    sellCount++;
}

/* Display BUY orders */
void displayBuyOrders()
{
    printf("\n========== BUY ORDERS ==========\n");

    if (buyCount == 0)
    {
        printf("No BUY orders.\n");
        return;
    }

    printf("ID\tStock\tPrice\tQuantity\n");

    for (int i = 0; i < buyCount; i++)
    {
        printf("%d\t%s\t%.2f\t%d\n",
               buyOrders[i].orderId,
               buyOrders[i].stock,
               buyOrders[i].price,
               buyOrders[i].quantity);
    }
}

/* Display SELL orders */
void displaySellOrders()
{
    printf("\n========== SELL ORDERS ==========\n");

    if (sellCount == 0)
    {
        printf("No SELL orders.\n");
        return;
    }

    printf("ID\tStock\tPrice\tQuantity\n");

    for (int i = 0; i < sellCount; i++)
    {
        printf("%d\t%s\t%.2f\t%d\n",
               sellOrders[i].orderId,
               sellOrders[i].stock,
               sellOrders[i].price,
               sellOrders[i].quantity);
    }
}


int getBuyCount()
{
    return buyCount;
}


int getSellCount()
{
    return sellCount;
}


Order getBuyOrder(int index)
{
    return buyOrders[index];
}


Order getSellOrder(int index)
{
    return sellOrders[index];
}


void updateBuyOrder(int index, int quantity)
{
    buyOrders[index].quantity = quantity;
}


void updateSellOrder(int index, int quantity)
{
    sellOrders[index].quantity = quantity;
}


void removeBuyOrder(int index)
{
    for (int i = index; i < buyCount - 1; i++)
    {
        buyOrders[i] = buyOrders[i + 1];
    }

    buyCount--;
}


void removeSellOrder(int index)
{
    for (int i = index; i < sellCount - 1; i++)
    {
        sellOrders[i] = sellOrders[i + 1];
    }

    sellCount--;
}