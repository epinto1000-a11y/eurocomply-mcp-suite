// Adds the setup sticky notes n8n's Creator Hub requires, and replaces the placeholder
// NoOp email node in template 02 with a real "Send Email" node. Idempotent.
// Usage: node scripts/add-n8n-sticky-notes.mjs <templates-dir> [<templates-dir> ...]
import fs from 'node:fs';
import path from 'node:path';

const COMMON_SETUP = [
  '### Setup (2 min)',
  '1. Create a free Apify account and copy your API token: https://console.apify.com/account/integrations',
  '2. In the HTTP Request node, create a **Header Auth** credential: Name = `Authorization`, Value = `Bearer YOUR_APIFY_TOKEN`.',
  '3. Execute the workflow once with the sample input to check the response.',
  '',
  'Pricing: pay-per-event on Apify (the free plan includes monthly credit). No data is stored by the workflow.'
].join('\n');

const NOTES = {
  'n8n_template_01_eudr_geojson_validator.json': {
    title: '## Auto-validate & fix EUDR GeoJSON for TRACES NT',
    body: 'POST a GeoJSON plot (Feature or FeatureCollection) to the webhook. The EUDR GeoJSON Validator checks the rules TRACES NT rejects (3D coordinates, unclosed rings, winding order, self-intersections, plots over 4 ha sent as Points) and returns either the fixed GeoJSON (200) or the list of errors (422).\n\nActor: https://apify.com/eurocomply_data/eu-eudr-geojson-validator'
  },
  'n8n_template_02_ecommerce_price_drop_alert.json': {
    title: '## Daily competitor price drop & stock alert',
    body: 'Every 24h the E-Commerce Price & Stock Monitor checks your competitor product URLs (Shopify JSON + Schema.org, no headless browser) and emails you only when price or availability changed.\n\nEdit the product URLs in the HTTP Request body and set your SMTP credential plus From/To addresses in the Send Email node (or swap it for Gmail, Slack or Telegram).\n\nActor: https://apify.com/eurocomply_data/universal-ecommerce-price-stock-monitor'
  },
  'n8n_template_03_cbam_2026_liability_alert.json': {
    title: '## EU CBAM 2026 liability alert',
    body: 'POST import shipment data (CN code, tonnes, country of origin, optional actual emissions) to the webhook. The CBAM Calculator estimates certificates and EUR cost under the definitive regime and flags shipments whose liability is at or above EUR 5,000 (change the threshold in the IF node).\n\nActor: https://apify.com/eurocomply_data/eu-cbam-compliance-calculator'
  },
  'n8n_template_04_eu_ai_act_risk_triage.json': {
    title: '## EU AI Act risk tier triage',
    body: 'POST a description of an AI system (use case, sector, users) to the webhook. The AI Act Risk Classifier returns the risk tier (prohibited Art. 5, high-risk Annex III / Art. 6(3), limited, minimal) with the obligations checklist; prohibited or high-risk systems are routed for legal review.\n\nInformational only, not legal advice.\n\nActor: https://apify.com/eurocomply_data/eu-ai-act-risk-classifier'
  },
  'n8n_template_05_eu_kyb_supplier_onboarding.json': {
    title: '## EU KYB supplier onboarding (VIES + GLEIF)',
    body: 'POST a new supplier (EU VAT number and/or LEI) to the webhook. The KYB Verifier checks the VAT number live in VIES and the LEI in GLEIF and returns a trust score; suppliers scoring 75+ are auto-approved, the rest are flagged for manual review (change the threshold in the IF node).\n\nActor: https://apify.com/eurocomply_data/eu-kyb-company-verifier'
  }
};

function processFile(file) {
  const key = path.basename(file);
  const meta = NOTES[key];
  if (!meta) return `skip ${key} (no note defined)`;
  const wf = JSON.parse(fs.readFileSync(file, 'utf8'));

  wf.nodes = wf.nodes.filter((n) => n.type !== 'n8n-nodes-base.stickyNote' || n.id !== 'setup-sticky-note');
  wf.nodes.unshift({
    parameters: { content: `${meta.title}\n\n${meta.body}\n\n${COMMON_SETUP}`, height: 520, width: 420, color: 5 },
    id: 'setup-sticky-note',
    name: 'Setup guide',
    type: 'n8n-nodes-base.stickyNote',
    typeVersion: 1,
    position: [-260, 120]
  });

  if (key === 'n8n_template_02_ecommerce_price_drop_alert.json') {
    const node = wf.nodes.find((n) => n.id === 'alert-email');
    if (node && node.type === 'n8n-nodes-base.noOp') {
      const oldName = node.name;
      node.type = 'n8n-nodes-base.emailSend';
      node.typeVersion = 2.1;
      node.name = 'Send Price/Stock Alert Email';
      node.parameters = {
        fromEmail: 'alerts@yourdomain.com',
        toEmail: 'you@yourdomain.com',
        subject: node.parameters.subject,
        emailFormat: 'text',
        text: node.parameters.message,
        options: {}
      };
      node.notes = 'Set your SMTP credential and From/To addresses, or replace with Gmail, Slack or Telegram.';
      for (const conn of Object.values(wf.connections)) {
        for (const branch of conn.main || []) {
          for (const link of branch) if (link.node === oldName) link.node = node.name;
        }
      }
    }
  }

  fs.writeFileSync(file, JSON.stringify(wf, null, 2) + '\n', 'utf8');
  return `ok ${key} (${wf.nodes.length} nodes)`;
}

for (const dir of process.argv.slice(2)) {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    console.log(processFile(path.join(dir, f)));
  }
}
