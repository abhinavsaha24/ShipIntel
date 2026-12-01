"""Exploratory Data Analysis and figure generation for ShipIntel."""

from __future__ import annotations

from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

from src.utils.helpers import load_config, resolve_path, save_json, setup_logger

# Consistent ShipIntel visual palette
NAVY = "#0F172A"
BLUE = "#2563EB"
TEAL = "#0D9488"
GREEN = "#16A34A"
AMBER = "#D97706"
RED = "#DC2626"
SLATE = "#64748B"


def _configure_style() -> None:
    sns.set_theme(style="whitegrid", context="notebook")
    plt.rcParams.update({
        "figure.dpi": 150,
        "savefig.dpi": 150,
        "savefig.bbox": "tight",
        "axes.titlesize": 13,
        "axes.titleweight": "bold",
        "axes.labelsize": 11,
        "axes.edgecolor": "#CBD5E1",
        "grid.color": "#E2E8F0",
        "font.sans-serif": ["DejaVu Sans", "Arial"],
    })


def run_eda() -> dict[str, Any]:
    """Run EDA on cleaned_data.csv, save 12 figures and analytics_summary.json."""
    logger = setup_logger("shipintel.eda")
    cfg = load_config()
    _configure_style()

    df = pd.read_csv(resolve_path(cfg["paths"]["cleaned_data"]))
    fig_dir = resolve_path(cfg["paths"]["figures_dir"])
    fig_dir.mkdir(parents=True, exist_ok=True)

    df["delivery_label"] = df["reached_on_time"].map({0: "On-Time Delivery", 1: "Delayed Delivery"})

    # 1. Class distribution
    counts = df["reached_on_time"].value_counts().sort_index()
    fig, ax = plt.subplots(figsize=(7, 4.5))
    bars = ax.bar(
        ["On-Time Delivery (0)", "Delayed Delivery (1)"],
        [int(counts.get(0, 0)), int(counts.get(1, 0))],
        color=[GREEN, RED],
        width=0.55,
    )
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2, h + 120, f"{h:,} ({h/len(df)*100:.1f}%)",
                ha="center", va="bottom", fontweight="bold", fontsize=10)
    ax.set_title("Historical Delivery Outcome Distribution (n = 10,999)")
    ax.set_ylabel("Number of Shipments")
    ax.set_ylim(0, max(counts.values) * 1.15)
    fig.savefig(fig_dir / "class_distribution.png")
    plt.close(fig)

    # 2. Missing values chart
    missing = df.drop(columns=["delivery_label"]).isnull().sum()
    fig, ax = plt.subplots(figsize=(8, 4.2))
    ax.barh(missing.index, missing.values, color=BLUE)
    ax.set_title("Missing Values per Column (Cleaned Dataset)")
    ax.set_xlabel("Missing Count (All Columns = 0)")
    ax.set_xlim(0, 5)
    for i, v in enumerate(missing.values):
        ax.text(v + 0.1, i, str(int(v)), va="center", fontsize=9)
    fig.savefig(fig_dir / "missing_values.png")
    plt.close(fig)

    # 3. Correlation heatmap
    num_cols = [
        "id", "customer_care_calls", "customer_rating", "cost_of_the_product",
        "prior_purchases", "discount_offered", "weight_in_gms", "reached_on_time",
    ]
    corr = df[num_cols].corr()
    fig, ax = plt.subplots(figsize=(9, 7))
    sns.heatmap(corr, annot=True, fmt=".2f", cmap="RdBu_r", center=0, square=True, ax=ax, cbar_kws={"shrink": 0.8})
    ax.set_title("Pearson Correlation Matrix (Including Audit & Leakage Signals)")
    fig.savefig(fig_dir / "correlation_heatmap.png")
    plt.close(fig)

    # 4. Shipment mode distribution
    mode_counts = df["mode_of_shipment"].value_counts()
    fig, ax = plt.subplots(figsize=(7, 4.5))
    bars = ax.bar(mode_counts.index, mode_counts.values, color=[BLUE, TEAL, AMBER], width=0.55)
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2, h + 100, f"{h:,} ({h/len(df)*100:.1f}%)",
                ha="center", va="bottom", fontsize=10)
    ax.set_title("Shipment Volume by Mode of Shipment")
    ax.set_ylabel("Shipments")
    ax.set_ylim(0, max(mode_counts.values) * 1.15)
    fig.savefig(fig_dir / "shipment_mode_distribution.png")
    plt.close(fig)

    # 5. Warehouse performance
    wh_stats = df.groupby("warehouse_block").agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index().sort_values("warehouse_block")
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    bars = ax.bar(wh_stats["warehouse_block"], wh_stats["delay_rate"] * 100, color=NAVY, width=0.55)
    for bar, row in zip(bars, wh_stats.itertuples()):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 1,
                f"{row.delay_rate*100:.1f}%\n(n={row.total:,})", ha="center", va="bottom", fontsize=9)
    ax.set_title("Historical Delay Rate by Warehouse Block")
    ax.set_xlabel("Warehouse Block")
    ax.set_ylabel("Delayed Delivery Rate (%)")
    ax.set_ylim(0, 78)
    fig.savefig(fig_dir / "warehouse_performance.png")
    plt.close(fig)

    # 6. Shipment mode vs delivery
    mode_ct = pd.crosstab(df["mode_of_shipment"], df["delivery_label"], normalize="index") * 100
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    mode_ct[["On-Time Delivery", "Delayed Delivery"]].plot(kind="bar", stacked=True, color=[GREEN, RED], ax=ax, width=0.55)
    ax.set_title("Delivery Outcome Breakdown by Mode of Shipment")
    ax.set_xlabel("Mode of Shipment")
    ax.set_ylabel("Percentage (%)")
    ax.set_xticklabels(ax.get_xticklabels(), rotation=0)
    ax.legend(title="Outcome", loc="upper right")
    fig.savefig(fig_dir / "shipment_mode_vs_delivery.png")
    plt.close(fig)

    # 7. Product cost distribution
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    sns.histplot(data=df, x="cost_of_the_product", hue="delivery_label", bins=25, kde=True,
                 palette={"On-Time Delivery": GREEN, "Delayed Delivery": RED}, alpha=0.45, ax=ax)
    ax.set_title("Product Cost Distribution by Delivery Outcome")
    ax.set_xlabel("Cost of the Product (USD)")
    ax.set_ylabel("Count")
    fig.savefig(fig_dir / "product_cost_distribution.png")
    plt.close(fig)

    # 8. Weight distribution
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    sns.histplot(data=df, x="weight_in_gms", hue="delivery_label", bins=28, kde=True,
                 palette={"On-Time Delivery": GREEN, "Delayed Delivery": RED}, alpha=0.45, ax=ax)
    ax.set_title("Shipment Weight Distribution by Delivery Outcome")
    ax.set_xlabel("Weight (grams)")
    ax.set_ylabel("Count")
    fig.savefig(fig_dir / "weight_distribution.png")
    plt.close(fig)

    # 9. Discount vs delivery
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    sns.histplot(data=df, x="discount_offered", hue="delivery_label", bins=30,
                 palette={"On-Time Delivery": GREEN, "Delayed Delivery": RED}, alpha=0.6, ax=ax)
    ax.axvline(10.5, color=NAVY, linestyle="--", linewidth=1.5, label="Discount = 10 threshold")
    ax.set_title("Discount Offered vs Delivery Outcome (100% Delayed Above 10)")
    ax.set_xlabel("Discount Offered")
    ax.set_ylabel("Count")
    ax.legend()
    fig.savefig(fig_dir / "discount_vs_delivery.png")
    plt.close(fig)

    # 10. Customer care calls analysis (descriptive / excluded from pre-dispatch model)
    calls_stats = df.groupby("customer_care_calls").agg(
        total=("reached_on_time", "count"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    bars = ax.bar(calls_stats["customer_care_calls"].astype(str), calls_stats["delay_rate"] * 100, color=TEAL, width=0.55)
    for bar, row in zip(bars, calls_stats.itertuples()):
        ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 1,
                f"{row.delay_rate*100:.1f}%\n(n={row.total:,})", ha="center", va="bottom", fontsize=8.5)
    ax.set_title("Delay Rate by Customer Care Calls (Audit Feature - Excluded Pre-Dispatch)")
    ax.set_xlabel("Customer Care Calls")
    ax.set_ylabel("Delayed Delivery Rate (%)")
    ax.set_ylim(0, 80)
    fig.savefig(fig_dir / "customer_calls_analysis.png")
    plt.close(fig)

    # 11. Feature distributions grid
    dist_cols = ["cost_of_the_product", "prior_purchases", "discount_offered", "weight_in_gms", "customer_care_calls", "customer_rating"]
    fig, axes = plt.subplots(2, 3, figsize=(12, 7))
    for ax, col in zip(axes.flat, dist_cols):
        sns.histplot(df[col], bins=20, color=BLUE, ax=ax)
        ax.set_title(col.replace("_", " ").title(), fontsize=10.5)
        ax.set_xlabel("")
    fig.suptitle("Numerical Feature Distributions (n = 10,999)", fontsize=13, fontweight="bold")
    fig.tight_layout()
    fig.savefig(fig_dir / "feature_distributions.png")
    plt.close(fig)

    # 12. Outlier analysis boxplots
    fig, axes = plt.subplots(1, 4, figsize=(13, 4))
    for ax, col in zip(axes, ["cost_of_the_product", "prior_purchases", "discount_offered", "weight_in_gms"]):
        sns.boxplot(y=df[col], color=TEAL, ax=ax)
        ax.set_title(col.replace("_", " ").title(), fontsize=10)
        ax.set_ylabel("")
    fig.suptitle("Outlier Analysis (Pre-Dispatch Numerical Features)", fontsize=13, fontweight="bold")
    fig.tight_layout()
    fig.savefig(fig_dir / "outlier_analysis.png")
    plt.close(fig)

    # Build machine-readable analytics summary for the website
    wh_records = [
        {
            "warehouse": row.warehouse_block,
            "total": int(row.total),
            "delayed": int(row.delayed),
            "on_time": int(row.total - row.delayed),
            "delay_rate": round(float(row.delay_rate), 4),
            "on_time_rate": round(float(1 - row.delay_rate), 4),
        }
        for row in wh_stats.itertuples()
    ]

    mode_stats = df.groupby("mode_of_shipment").agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    mode_records = [
        {
            "mode": row.mode_of_shipment,
            "total": int(row.total),
            "delayed": int(row.delayed),
            "on_time": int(row.total - row.delayed),
            "delay_rate": round(float(row.delay_rate), 4),
            "on_time_rate": round(float(1 - row.delay_rate), 4),
        }
        for row in mode_stats.itertuples()
    ]

    imp_stats = df.groupby("product_importance").agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    imp_records = [
        {
            "importance": row.product_importance,
            "total": int(row.total),
            "delayed": int(row.delayed),
            "on_time": int(row.total - row.delayed),
            "delay_rate": round(float(row.delay_rate), 4),
        }
        for row in imp_stats.itertuples()
    ]

    # Discount buckets
    df["discount_band"] = pd.cut(
        df["discount_offered"], bins=[0, 5, 10, 20, 40, 100],
        labels=["1-5", "6-10", "11-20", "21-40", "41-65"]
    )
    disc_stats = df.groupby("discount_band", observed=False).agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    disc_records = [
        {
            "band": str(row.discount_band),
            "total": int(row.total),
            "delayed": int(row.delayed),
            "delay_rate": round(float(row.delay_rate), 4) if row.total > 0 else 0.0,
        }
        for row in disc_stats.itertuples()
    ]

    # Weight buckets
    df["weight_band"] = pd.cut(
        df["weight_in_gms"], bins=[0, 2000, 4000, 6000, 10000],
        labels=["1000-2000g", "2001-4000g", "4001-6000g", "6001g+"]
    )
    wt_stats = df.groupby("weight_band", observed=False).agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    wt_records = [
        {
            "band": str(row.weight_band),
            "total": int(row.total),
            "delayed": int(row.delayed),
            "delay_rate": round(float(row.delay_rate), 4) if row.total > 0 else 0.0,
        }
        for row in wt_stats.itertuples()
    ]

    # Cost buckets
    df["cost_band"] = pd.cut(
        df["cost_of_the_product"], bins=[0, 150, 200, 250, 400],
        labels=["$96-150", "$151-200", "$201-250", "$251-310"]
    )
    cost_stats = df.groupby("cost_band", observed=False).agg(
        total=("reached_on_time", "count"),
        delayed=("reached_on_time", "sum"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    cost_records = [
        {
            "band": str(row.cost_band),
            "total": int(row.total),
            "delayed": int(row.delayed),
            "delay_rate": round(float(row.delay_rate), 4) if row.total > 0 else 0.0,
        }
        for row in cost_stats.itertuples()
    ]

    # Gender fairness audit summary
    gender_stats = df.groupby("gender").agg(
        total=("reached_on_time", "count"),
        delay_rate=("reached_on_time", "mean"),
    ).reset_index()
    gender_records = [
        {"gender": row.gender, "total": int(row.total), "delay_rate": round(float(row.delay_rate), 4)}
        for row in gender_stats.itertuples()
    ]

    summary = {
        "total_shipments": int(len(df)),
        "on_time_count": int((df["reached_on_time"] == 0).sum()),
        "delayed_count": int((df["reached_on_time"] == 1).sum()),
        "on_time_rate": round(float((df["reached_on_time"] == 0).mean()), 4),
        "delayed_rate": round(float((df["reached_on_time"] == 1).mean()), 4),
        "warehouse_performance": wh_records,
        "mode_performance": mode_records,
        "importance_performance": imp_records,
        "discount_performance": disc_records,
        "weight_performance": wt_records,
        "cost_performance": cost_records,
        "gender_audit": gender_records,
        "correlations_with_target": {
            col: round(float(corr.loc[col, "reached_on_time"]), 4)
            for col in num_cols if col != "reached_on_time"
        },
        "numeric_summary": {
            col: {
                "min": round(float(df[col].min()), 2),
                "median": round(float(df[col].median()), 2),
                "mean": round(float(df[col].mean()), 2),
                "max": round(float(df[col].max()), 2),
            }
            for col in ["cost_of_the_product", "prior_purchases", "discount_offered", "weight_in_gms"]
        },
    }

    analytics_path = resolve_path(cfg["paths"]["reports_dir"]) / "analytics_summary.json"
    save_json(summary, analytics_path)
    logger.info("Generated 12 EDA figures in %s and saved %s", fig_dir, analytics_path)
    return summary


if __name__ == "__main__":
    run_eda()
