import type { EstimatorConfig } from "fcestimator";

export const sampleConfig: EstimatorConfig = {
  id: "web-agency-estimator",
  name: "Website Project Estimator",
  description: "Get a ballpark for your project. Adjust the options below — the estimate updates live.",
  currency: "USD",
  globalVariables: {
    hourly_rate: 95,
    material_markup: 250,
  },
  services: [
    {
      id: "materials",
      name: "Materials",
      hiddenFromCustomer: true,
      fields: [],
      formula: "material_markup", // set by us, never shown to the customer
    },
    {
      id: "design",
      name: "Design",
      description: "Custom visual design for your site.",
      optional: false,
      fields: [
        { id: "pages", label: "Number of unique page designs", type: "number", default: 5, min: 1, max: 50, step: 1 },
        {
          id: "tier",
          label: "Design complexity",
          type: "select",
          default: "standard",
          options: [
            { value: "template", label: "Template-based", weight: 0.6 },
            { value: "standard", label: "Standard custom design", weight: 1 },
            { value: "premium", label: "Premium / brand-led design", weight: 1.8 },
          ],
        },
        {
          id: "brand_notes",
          label: "Tell us about your brand / any references you like",
          type: "textarea",
          placeholder: "e.g. links to sites you like, existing brand guidelines...",
          help: "Informational only — doesn't affect the price.",
        },
      ],
      // base 400/page, scaled by complexity multiplier
      formula: "pages * 400 * tier_weight",
    },
    {
      id: "development",
      name: "Development",
      description: "Building out the approved designs.",
      optional: false,
      fields: [
        { id: "hours", label: "Estimated dev hours", type: "number", default: 40, min: 1, max: 2000, step: 1 },
        { id: "cms", label: "Needs a CMS (content management system)", type: "boolean", default: true },
      ],
      // depends on "design" — bigger design scope adds review/integration overhead
      formula: "hours * hourly_rate + (cms ? 800 : 0) + svc(\"design\") * 0.05",
      dependsOn: ["design"],
    },
    {
      id: "ecommerce",
      name: "E-commerce",
      description: "Online store with product catalog and checkout.",
      optional: true,
      enabledByDefault: false,
      fields: [
        { id: "products", label: "Number of products", type: "number", default: 20, min: 1, max: 10000, step: 1 },
        { id: "custom_checkout", label: "Custom checkout flow", type: "boolean", default: false },
      ],
      formula: "1200 + min(products, 500) * 6 + (custom_checkout ? 1500 : 0)",
    },
    {
      id: "maintenance",
      name: "Ongoing Maintenance (first year)",
      description: "Updates, backups, and support after launch.",
      optional: true,
      enabledByDefault: true,
      fields: [
        {
          id: "plan",
          label: "Support plan",
          type: "select",
          default: "basic",
          options: [
            { value: "basic", label: "Basic — monthly backups & updates", weight: 600 },
            { value: "priority", label: "Priority — same-week support", weight: 1400 },
          ],
        },
      ],
      formula: "plan_weight",
    },
  ],
  rules: [
    {
      id: "large_project_discount",
      label: "Large project discount (10%)",
      condition: 'total > 15000',
      effect: "total * 0.9",
    },
    {
      id: "rush_minimum",
      label: "Small project minimum fee",
      condition: "total < 1500",
      effect: "1500",
    },
  ],
  intake: {
    title: "Your details",
    description: "So we know who to send this estimate to.",
    fields: [
      { id: "name", label: "Full name", type: "text", required: true, placeholder: "Jane Doe" },
      { id: "email", label: "Email", type: "email", required: true, placeholder: "jane@example.com" },
      { id: "phone", label: "Phone", type: "tel", placeholder: "(555) 555-5555" },
    ],
  },
  submission: {
    endpoint: "https://example.com/api/estimate-requests",
    buttonLabel: "Get Estimate",
  },
};
