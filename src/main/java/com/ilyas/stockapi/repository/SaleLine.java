package com.ilyas.stockapi.repository;

import java.math.BigDecimal;
import java.time.Instant;

/** One sold line with what the reports need, loaded in a single query (see SaleItemRepository). */
public record SaleLine(
        Long saleId,
        Instant saleDate,
        com.ilyas.stockapi.entity.SaleChannel channel,
        String customerName,
        Long productId,
        String productName,
        Long categoryId,
        String categoryName,
        Integer quantity,
        BigDecimal unitPrice,
        BigDecimal unitCost) { // null when the purchase price was unknown

    /** Revenue minus cost of the line, or null when its cost is unknown. */
    public BigDecimal profit() {
        return unitCost == null ? null : lineTotal().subtract(unitCost.multiply(BigDecimal.valueOf(quantity)));
    }

    public BigDecimal lineTotal() {
        return unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
