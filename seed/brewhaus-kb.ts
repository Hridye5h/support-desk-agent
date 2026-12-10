/**
 * The knowledge base for our fictional small business.
 *
 * Brewhaus Coffee Co. — a 9-person specialty coffee roaster in Portland that
 * sells beans, subscriptions and a couple of grinders online.
 *
 * Deliberately written the way a real small business writes its FAQ: blank-line
 * separated paragraphs, specific numbers, and gaps. The gaps matter — the
 * wholesale and legal questions in the seeded inbox are NOT covered here, which
 * is what lets us demonstrate the agent escalating instead of inventing policy.
 */
export type SeedDocument = { title: string; content: string };

export const brewhausKb: SeedDocument[] = [
  {
    title: "Shipping & Delivery",
    content: `We roast to order Monday through Thursday. Orders placed before 10am Pacific
ship the same business day; orders placed after that ship the next roasting day.

Standard shipping within the United States takes 3-5 business days and costs $5.95.
Orders over $45 ship free. Express shipping (1-2 business days) is $14.95.

We ship to Canada for a flat $18.00. Canadian orders usually arrive in 7-10
business days and may be held by customs, which is outside our control. We do not
currently ship anywhere else outside the United States and Canada.

Tracking numbers are emailed automatically as soon as the carrier scans the parcel.
If your tracking has not updated for more than 3 business days, the parcel is
usually delayed rather than lost, but contact us and we will open a carrier claim.

If a parcel is confirmed lost by the carrier, we reship the full order at no cost.
We do not require the customer to file the claim themselves.`,
  },
  {
    title: "Returns & Refunds Policy",
    content: `Unopened bags of coffee can be returned within 30 days of delivery for a full
refund. Email us and we will send a prepaid return label.

Because coffee is a consumable, we cannot accept returns of opened bags. If an
opened bag is stale, damaged or simply not what you expected, we will replace it
once as a goodwill gesture - tell us what you ordered and what went wrong.

Equipment (grinders, kettles, filters) can be returned within 30 days if it is in
its original packaging and in resalable condition. Return shipping on equipment is
paid by the customer unless the item arrived damaged or faulty.

If your order arrives damaged, send us a photo of the parcel and the contents
within 7 days of delivery and we will ship a replacement immediately.

Refunds are issued to the original payment method and take 5-10 business days to
appear, depending on your bank.`,
  },
  {
    title: "Coffee Subscriptions",
    content: `A Brewhaus subscription delivers 12oz or 2lb of coffee every 1, 2 or 4 weeks.
Subscribers get 10% off every order and free shipping regardless of order size.

You can pause, skip, reschedule or cancel a subscription at any time from the
"Manage subscription" link at the bottom of any subscription email. There is no
cancellation fee and no minimum number of deliveries.

Subscription charges are taken 2 days before each roast date. If you pause after
the charge has already been taken, that delivery still ships and the pause applies
to the following one.

Changing your roast, grind size, bag size or delivery address takes effect on the
next delivery as long as you make the change more than 2 days before the roast date.

If you were charged twice for the same delivery, that is a duplicate charge on our
side. Tell us the date and the last four digits of the card and we will refund the
duplicate.`,
  },
  {
    title: "Grinders & Equipment Warranty",
    content: `We sell two grinders: the Brewhaus Hand Grinder ($89) and the Brewhaus Electric
Burr Grinder ($199).

Both grinders carry a 1-year warranty from the date of delivery covering motor
failure, burr defects and any part that fails under normal household use. The
warranty does not cover drops, water damage, or commercial use.

To start a warranty claim, email us your order number and a short description of
the fault. For motor or electrical faults we ship a replacement unit and include a
prepaid label for returning the faulty one. We do not ask customers to pay shipping
on a warranty claim.

Burrs are a wear part. On the Electric Burr Grinder they are rated for roughly
600lb of coffee and replacement burr sets are $34.

The Electric Burr Grinder is 120V and is not sold with a 240V option.`,
  },
  {
    title: "Our Coffee: Roasts, Decaf & Allergens",
    content: `We offer four blends year round: Morning Shift (medium, chocolate and almond),
Dockworker (dark, cocoa and molasses), Rosebud (light, floral and citrus) and
Half Shift, our decaf.

Half Shift is decaffeinated using the Swiss Water process, which is chemical-free.
Swiss Water removes about 99.9% of caffeine, so a 12oz cup contains roughly 2-5mg
of caffeine compared with 95-165mg in our regular blends. It is not zero caffeine.

All of our coffee is roasted in a facility that handles only coffee. We do not
process nuts, dairy, soy or wheat on site, and our flavour notes (for example
"almond" or "chocolate") describe taste, not ingredients - nothing is added to the
beans.

Whole bean is the default. We grind to order for drip, pour over, French press,
Aeropress, moka pot and espresso at no extra charge.

Beans are best within 4 weeks of the roast date printed on the bag. We do not
recommend refrigerating coffee.`,
  },
  {
    title: "Orders, Payment & Discount Codes",
    content: `We accept Visa, Mastercard, American Express, Apple Pay and Google Pay. We do not
accept purchase orders or cheques.

You can change or cancel an order free of charge until it enters roasting. Because
we roast to order, that window closes at 10am Pacific on the roast day. After that
we can usually still redirect the parcel but we cannot change its contents.

Discount codes apply to one order each, cannot be combined with each other, and do
not stack with the 10% subscription discount. Codes are case sensitive and most
expire 30 days after they are issued.

The code WELCOME10 gives 10% off a first order and does not apply to equipment.

If a code is rejected at checkout, check whether your cart contains equipment or a
subscription, since neither is eligible. If the cart looks eligible and the code
still fails, contact us with the code and we will apply the discount manually.`,
  },
];
