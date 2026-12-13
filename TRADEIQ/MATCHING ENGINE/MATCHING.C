#include <stdio.h>
#include <string.h>
#include "order.h"
#include "matching.h"

extern Order buyOrders[];
extern Order sellOrders[];


void sortBuyOrders()
{
    int n = getBuyCount();

    for (int i = 0; i < n - 1; i++)
    {
        for (int j = 0; j < n - i - 1; j++)
        {
            Order a = getBuyOrder(j);
            Order b = getBuyOrder(j + 1);

            if (a.price < b.price)
            {
                Order temp = a;
                buyOrders[j] = b;
                buyOrders[j + 1] = temp;
            }
        }
    }
}


void sortSellOrders()
{
    int n = getSellCount();

    for (int i = 0; i < n - 1; i++)
    {
        for (int j = 0; j < n - i - 1; j++)
        {
            Order a = getSellOrder(j);
            Order b = getSellOrder(j + 1);

            if (a.price > b.price)
            {
                Order temp = a;
                sellOrders[j] = b;
                sellOrders[j + 1] = temp;
            }
        }
    }
}

void matchOrders()
{
    sortBuyOrders();
    sortSellOrders();

    int buyCount = getBuyCount();
    int sellCount = getSellCount();

    if (buyCount == 0 || sellCount == 0)
    {
        printf("\nNo orders available for matching.\n");
        return;
    }

    printf("\n========== MATCHING ENGINE ==========\n");

    int buyIndex = 0;
    int sellIndex = 0;

    while (buyIndex < getBuyCount() &&
           sellIndex < getSellCount())
    {
        Order buy = getBuyOrder(buyIndex);
        Order sell = getSellOrder(sellIndex);

        
        if (strcmp(buy.stock, sell.stock) != 0)
        {
            sellIndex++;
            continue;
        }

        printf("\nChecking:\n");
        printf("BUY  : %.2f x %d\n",
               buy.price, buy.quantity);

        printf("SELL : %.2f x %d\n",
               sell.price, sell.quantity);

        
        if (buy.price >= sell.price)
        {
            int matchedQuantity;

            if (buy.quantity < sell.quantity)
                matchedQuantity = buy.quantity;
            else
                matchedQuantity = sell.quantity;

            printf("\n*** MATCH FOUND ***\n");

            printf("Stock           : %s\n", buy.stock);
            printf("Trade Price     : %.2f\n", sell.price);
            printf("Matched Quantity: %d\n",
                   matchedQuantity);

            int remainingBuy =
                buy.quantity - matchedQuantity;

            int remainingSell =
                sell.quantity - matchedQuantity;

            updateBuyOrder(buyIndex, remainingBuy);
            updateSellOrder(sellIndex, remainingSell);

            printf("Remaining BUY   : %d\n",
                   remainingBuy);

            printf("Remaining SELL  : %d\n",
                   remainingSell);

            
            if (remainingBuy == 0)
            {
                removeBuyOrder(buyIndex);
            }
            else
            {
                buyIndex++;
            }

            if (remainingSell == 0)
            {
                removeSellOrder(sellIndex);
            }
            else
            {
                sellIndex++;
            }
        }
        else
        {
            printf("\nNo match.\n");
            printf("BUY price is lower than SELL price.\n");

            break;
        }
    }
}