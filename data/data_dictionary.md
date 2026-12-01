# Data Dictionary

## Raw Columns (`Train.csv`)

| Raw Column | Standardized Name | Type | Description | Pre-Dispatch Status |
| :--- | :--- | :--- | :--- | :--- |
| `ID` | `id` | int64 | Unique shipment record identifier (1–10,999) | **Excluded** (Identifier & ordering leakage) |
| `Warehouse_block` | `warehouse_block` | category | Warehouse block (`A`, `B`, `C`, `D`, `F`) | **Included** |
| `Mode_of_Shipment` | `mode_of_shipment` | category | Transport mode (`Ship`, `Flight`, `Road`) | **Included** |
| `Customer_care_calls` | `customer_care_calls` | int64 | Number of customer care calls (2–7) | **Excluded** (Post-shipment / ambiguous timing) |
| `Customer_rating` | `customer_rating` | int64 | Customer rating (1–5) | **Excluded** (Post-delivery / ambiguous timing) |
| `Cost_of_the_Product` | `cost_of_the_product` | int64 | Product cost in USD (96–310) | **Included** |
| `Prior_purchases` | `prior_purchases` | int64 | Customer's prior purchase count (2–10) | **Included** |
| `Product_importance` | `product_importance` | category | Priority tier (`low`, `medium`, `high`) | **Included** |
| `Gender` | `gender` | category | Customer gender (`F`, `M`) | **Excluded** (Fairness; retained for audit) |
| `Discount_offered` | `discount_offered` | int64 | Discount offered on product (1–65) | **Included** (Documented sampling artifact >10) |
| `Weight_in_gms` | `weight_in_gms` | int64 | Shipment weight in grams (1,001–7,846) | **Included** |
| `Reached.on.Time_Y.N` | `reached_on_time` | int64 | Target: `0` = On-Time Delivery, `1` = Delayed Delivery | **Target** |

## Engineered Features (Pre-Dispatch Only)

| Feature | Formula / Definition | Type |
| :--- | :--- | :--- |
| `discount_to_cost_ratio` | `discount_offered / cost_of_the_product` | float64 |
| `cost_per_kg` | `cost_of_the_product / (weight_in_gms / 1000.0)` | float64 |
| `weight_category` | `light` (<2000g), `medium` (2000–4500g), `heavy` (>4500g) | category |
| `cost_category` | `low` (<170), `medium` (170–245), `high` (>245) | category |
| `prior_purchase_category` | `repeat_low` (<=3), `repeat_mid` (4–5), `loyal` (>=6) | category |
| `warehouse_mode` | `warehouse_block + "_" + mode_of_shipment` | category |
