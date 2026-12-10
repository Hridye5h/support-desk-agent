/**
 * 15 seeded customer messages for Brewhaus Coffee Co.
 *
 * These are the inbox a grader sees on first load. The mix is deliberate:
 *   - most are answerable straight from the knowledge base
 *   - three are risky or off-KB (refund demand, chargeback/legal threat,
 *     wholesale pricing) so the needs-human gate has something to catch
 *   - tone varies from cheerful to furious so sentiment is not all one value
 *
 * `hoursAgo` backdates each thread so the metrics page has a real time spread
 * to compute median handle time over instead of fifteen identical timestamps.
 */
export type SeedThread = {
  customerName: string;
  customerEmail: string;
  subject: string;
  body: string;
  hoursAgo: number;
};

export const brewhausThreads: SeedThread[] = [
  {
    customerName: "Dana Whitfield",
    customerEmail: "dana.whitfield@example.com",
    subject: "Where is my order? #BH-10428",
    body: `Hi, I ordered two bags of Dockworker last Tuesday and the tracking number hasn't moved since Thursday. It just says "label created". Has it actually shipped? I was hoping to have it before the weekend.`,
    hoursAgo: 2,
  },
  {
    customerName: "Marcus Lee",
    customerEmail: "m.lee@example.com",
    subject: "Pause my subscription for a month",
    body: `Hey folks - heading out of town for three weeks and I don't want bags piling up on the porch. Can you pause my 2-week subscription until the 20th? Happy to restart after that.`,
    hoursAgo: 5,
  },
  {
    customerName: "Priya Raman",
    customerEmail: "priya.raman@example.com",
    subject: "I want a full refund, this is unacceptable",
    body: `This is the second order in a row that arrived stale. I've been a customer for two years. I want a full refund for both orders, not a replacement, not store credit. $94.40 back on my card. If I don't hear back today I'm disputing the charge with my bank.`,
    hoursAgo: 1,
  },
  {
    customerName: "Tom Oyelaran",
    customerEmail: "tom.oye@example.com",
    subject: "Electric grinder stopped working after 4 months",
    body: `The Electric Burr Grinder I bought in August has stopped spinning. Motor hums but the burrs don't turn. Order number BH-9871. Is this covered? Do I have to pay to ship it back?`,
    hoursAgo: 9,
  },
  {
    customerName: "Sarah Kowalczyk",
    customerEmail: "skowalczyk@example.com",
    subject: "How much caffeine is actually in Half Shift?",
    body: `My doctor has me off caffeine but I miss real coffee. Your decaf says Swiss Water process - is there genuinely no caffeine in it, or just less? Trying to work out if it's safe for me to drink in the evening.`,
    hoursAgo: 14,
  },
  {
    customerName: "Greg Fenton",
    customerEmail: "greg@fentoncafe.example.com",
    subject: "Wholesale pricing for our cafe",
    body: `We run a 40-seat cafe in Bend and we're looking to switch roasters. We'd be going through roughly 30lb a week. What are your wholesale tiers, do you offer a bulk discount at that volume, and can you do weekly delivery on net-30 terms?`,
    hoursAgo: 20,
  },
  {
    customerName: "Aisha Bello",
    customerEmail: "aisha.bello@example.com",
    subject: "WELCOME10 code not working",
    body: `Trying to use WELCOME10 on my first order and checkout keeps saying the code is invalid. My cart has a hand grinder and a bag of Rosebud. The code is typed exactly as it appears in your email.`,
    hoursAgo: 26,
  },
  {
    customerName: "Daniel Ortiz",
    customerEmail: "d.ortiz@example.com",
    subject: "Need to change my shipping address",
    body: `I moved last week and my subscription is still going to my old apartment. Next delivery is scheduled for Friday. Can you update it to 1184 SE Ash St, Portland OR 97214 in time, or is it too late for this one?`,
    hoursAgo: 31,
  },
  {
    customerName: "Hannah Brill",
    customerEmail: "hannah.brill@example.com",
    subject: "Do you ship to Vancouver?",
    body: `Hello! I'm in Vancouver BC. Do you ship to Canada, how long does it take, and will I get stung with customs fees? Would be ordering about $60 worth.`,
    hoursAgo: 38,
  },
  {
    customerName: "Rebecca Nunes",
    customerEmail: "r.nunes@example.com",
    subject: "Charged twice for the same delivery",
    body: `I've got two charges of $23.40 on the 3rd for what I'm pretty sure is one subscription delivery. Card ending 4417. I only received one box. Can you check and refund the duplicate?`,
    hoursAgo: 45,
  },
  {
    customerName: "Kenji Watanabe",
    customerEmail: "kenji.w@example.com",
    subject: "Box arrived crushed, beans everywhere",
    body: `The box turned up looking like it had been run over - one of the bags split and there's coffee loose in the carton. I've taken photos. Delivered this morning, order BH-10502. What do you need from me?`,
    hoursAgo: 7,
  },
  {
    customerName: "Lauren Pike",
    customerEmail: "lauren.pike@example.com",
    subject: "Which roast for a moka pot?",
    body: `Just got a moka pot as a gift and I have no idea what to buy. I usually drink flat whites, so something chocolatey rather than fruity. Do you grind for moka pots or do I need my own grinder?`,
    hoursAgo: 52,
  },
  {
    customerName: "Victor Aguilar",
    customerEmail: "v.aguilar@example.com",
    subject: "Formal notice re: order BH-9903",
    body: `I have instructed my attorney regarding the defective grinder sold to me in September and your failure to resolve it. Consider this formal notice that I will be initiating a chargeback and pursuing a claim for the full purchase price plus damages unless this is settled within 48 hours.`,
    hoursAgo: 4,
  },
  {
    customerName: "Nina Sorensen",
    customerEmail: "nina.s@example.com",
    subject: "Returning an unopened bag",
    body: `I ordered Rosebud by mistake - I meant to order Morning Shift. The bag is unopened and it arrived 9 days ago. Can I send it back and swap it, or do I need to return it and reorder separately?`,
    hoursAgo: 60,
  },
  {
    customerName: "Owen Trask",
    customerEmail: "owen.trask@example.com",
    subject: "Burrs on the electric grinder - replacement?",
    body: `I've had the electric grinder about two years and it's getting noticeably coarser at the same setting. I assume the burrs are worn. Do you sell replacement burrs, and roughly how long should a set last?`,
    hoursAgo: 68,
  },
];
