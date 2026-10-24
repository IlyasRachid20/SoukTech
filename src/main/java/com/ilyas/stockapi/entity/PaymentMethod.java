package com.ilyas.stockapi.entity;

/** How a sale was paid. Online orders are always CASH (on delivery). */
public enum PaymentMethod {
    CASH, CARD, TRANSFER
}
