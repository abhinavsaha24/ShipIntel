# Data Source & Provenance

- **Primary File:** `data/raw/Train.csv` (preserved unmodified from workspace root `Train.csv`)
- **SHA-256 Checksum:** `dcdc3fd8f0507ec400174ef70d88d634321cc2ce8f4ea11bf4e8c847fdd325b3`
- **Dimensions:** 10,999 records × 12 columns
- **Dataset Origin:** E-Commerce Shipping Data (commonly attributed to Prachi Gopalani / Kaggle public e-commerce logistics benchmark).
- **Prediction Task:** Binary classification of shipment delivery punctuality.
- **Target Variable (`Reached.on.Time_Y.N`):**
  - `1` → **Delayed Delivery** (has NOT reached on time; 6,563 records / 59.67%)
  - `0` → **On-Time Delivery** (reached on time; 4,436 records / 40.33%)
- **Important Structural Notes:**
  1. `ID` values `1` through `3135` are 100% labeled `1` (Delayed), creating a strong ordering correlation (`r = -0.4118`). `ID` must never be used as a predictive feature.
  2. Records with `Discount_offered > 10` (2,647 records) are 100% labeled `1` in this dataset. While discount is known at booking time, this sharp threshold reflects dataset construction/sampling behavior and is documented as a known limitation.
  3. Redistribution note: Verify original Kaggle/author license terms before redistributing raw records in a public repository.
