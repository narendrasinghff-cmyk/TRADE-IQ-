#include <stdio.h>
#include <string.h>
#include <time.h>

#include "order.h"
#include "matching.h"

int main()
{
    int choice;
    int orderId = 1;

    printf("========================================\n");
    printf("   REAL-TIME STOCK ORDER MATCHING\n");
    printf("========================================\n");

    while (1)
    {
        printf("\n\n========== MENU ==========\n");

        printf("1. Add BUY Order\n");
        printf("2. Add SELL Order\n");
        printf("3. Display BUY Orders\n");
        printf("4. Display SELL Orders\n");
        printf("5. Match Orders\n");
        printf("6. Exit\n");

        printf("\nEnter your choice: ");
        scanf("%d", &choice);

        
        if (choice == 1)
        {
            Order order;

            order.orderId = orderId++;

            strcpy(order.type, "BUY");

            printf("\nEnter stock name: ");
            scanf("%s", order.stock);

            printf("Enter BUY price: ");
            scanf("%f", &order.price);

            printf("Enter quantity: ");
            scanf("%d", &order.quantity);

            order.timestamp = time(NULL);

            addBuyOrder(order);

            printf("\nBUY order added successfully!\n");
            printf("Order ID: %d\n", order.orderId);
        }

        
        else if (choice == 2)
        {
            Order order;

            order.orderId = orderId++;

            strcpy(order.type, "SELL");

            printf("\nEnter stock name: ");
            scanf("%s", order.stock);

            printf("Enter SELL price: ");
            scanf("%f", &order.price);

            printf("Enter quantity: ");
            scanf("%d", &order.quantity);

            order.timestamp = time(NULL);

            addSellOrder(order);

            printf("\nSELL order added successfully!\n");
            printf("Order ID: %d\n", order.orderId);
        }

        
        else if (choice == 3)
        {
            displayBuyOrders();
        }

        
        else if (choice == 4)
        {
            displaySellOrders();
        }

        
        else if (choice == 5)
        {
            matchOrders();
        }

        
        else if (choice == 6)
        {
            printf("\nThank you!\n");
            break;
        }

        else
        {
            printf("\nInvalid choice!\n");
        }
    }

    return 0;
}