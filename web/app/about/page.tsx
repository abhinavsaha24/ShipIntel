import React from "react";
import { ExternalLink } from "lucide-react";

export const dynamic = "force-static";

export default function AboutPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          About ShipIntel
        </div>
        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
          Delivery Risk &amp; Logistics Intelligence Platform
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          ShipIntel is a machine learning-powered logistics intelligence platform designed to help
          users understand historical shipment performance, assess delivery risks, and explore
          data-driven operational insights.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Core Capabilities</h3>
          <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1.5">
            <li>Pre-dispatch delivery risk assessment using a trained Gradient Boosting model.</li>
            <li>Interactive what-if scenario comparison for mode, warehouse, discount, and weight.</li>
            <li>Searchable historical shipment explorer with INR-localized product values.</li>
            <li>Transparent model evaluation, feature importance, and dataset lifecycle views.</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">How Prediction Works</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            ShipIntel evaluates seven pre-dispatch order attributes—warehouse block, shipment mode,
            product value (converted from INR to model scale), weight, discount offered, prior
            purchases, and product importance—using an exported Gradient Boosting tree ensemble
            running directly in serverless TypeScript.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Data Transparency &amp; Limitations</h3>
          <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1.5">
            <li>Predictions are uncalibrated probability estimates, not guaranteed SLA outcomes.</li>
            <li>Trained on a static historical benchmark (10,999 records) without live GPS or weather feeds.</li>
            <li>Post-shipment attributes (customer rating, care calls) are excluded to prevent leakage.</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Technology &amp; Sources</h3>
          <ul className="text-xs text-slate-600 space-y-2">
            <li>
              <strong>Stack:</strong> Next.js App Router, TypeScript, Tailwind CSS, Scikit-Learn,
              XGBoost, Vercel Serverless
            </li>
            <li className="flex items-center gap-1.5">
              <strong>Repository:</strong>
              <a
                href="https://github.com/abhinavsaha24/ShipIntel.git"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 hover:underline"
              >
                github.com/abhinavsaha24/ShipIntel <ExternalLink className="h-3 w-3" />
              </a>
            </li>
            <li className="flex items-center gap-1.5">
              <strong>Dataset:</strong>
              <a
                href="https://www.kaggle.com/datasets/prachi13/customer-analytics"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 hover:underline"
              >
                Kaggle E-Commerce Shipping Data <ExternalLink className="h-3 w-3" />
              </a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
