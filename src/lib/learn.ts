/**
 * The Learn library: short, general money guides. Education only, never product advice
 * (no "open this account", "take this loan"), so the app stays clear of FAIS advice rules.
 */
export type Guide = { id: string; title: string; minutes: number; body: string[] };

export const GUIDES: Guide[] = [
  {
    id: 'daily-number',
    title: 'One number a day',
    minutes: 2,
    body: [
      'Big numbers lie. R1 500 feels like a lot on the 1st and like nothing on the 20th. A daily number tells the truth.',
      'Outlast takes what you have left, subtracts what is already spoken for (debts, debit orders, payments you planned), and spreads the rest over the days until payday. That is your safe to spend today.',
      'Spend less than it today and tomorrow\'s number goes up. Spend more and it goes down. You never have to do the maths yourself.',
    ],
  },
  {
    id: 'spoken-for',
    title: 'Pay the spoken-for money first',
    minutes: 2,
    body: [
      'Some of your money is already taken before you touch it: the phone contract, the R50 you owe a friend, a Payflex instalment.',
      'Treat that money as gone. Add it in Money, and Home stops pretending you can spend it.',
      'When a debt is paid, tap Settle. The spoken-for number drops and your daily number grows. That feels good, and it should.',
    ],
  },
  {
    id: 'bnpl',
    title: 'Pay later is still debt',
    minutes: 3,
    body: [
      'Buy now, pay later splits a price into parts. It can be useful for something you would buy anyway. It is still money you owe.',
      'Before you tap pay later, check one thing: do the instalments fit in your daily number on the days they leave? If not, wait.',
      'Miss an instalment and there can be fees, and it can count against your credit record. Add every instalment as a debit order so it shows up on your runway.',
    ],
  },
  {
    id: 'data',
    title: 'Data without the drain',
    minutes: 2,
    body: [
      'Out-of-bundle data is the most expensive data there is. Keep a small bundle active so you never fall into it.',
      'Use campus and res Wi-Fi for updates, downloads and video. Set your phone to update apps on Wi-Fi only.',
      'Compare the price per GB, not the price of the bundle. A bigger bundle that lasts the month is often cheaper than four small ones.',
    ],
  },
  {
    id: 'bulk',
    title: 'Buy together, eat for less',
    minutes: 3,
    body: [
      'Big bags of rice, mielie meal and oil cost less per kilogram. Most students cannot afford the big bag alone. Three or four friends can.',
      'Agree on a list, split the cost evenly, and divide the food the same day. Write it down so nobody has to remember who paid what.',
      'Log only your share in Outlast, and add the food to your pantry so Food can tell you how long it lasts.',
    ],
  },
  {
    id: 'credit',
    title: 'Your credit record starts now',
    minutes: 3,
    body: [
      'A credit record is a history of how you pay what you owe. It starts with your first contract or account, not your first job.',
      'Paying on time, every time, is what builds it. Late payments stay on it for a while and can make renting a flat or getting a contract harder later.',
      'You can check your own record for free once a year at each credit bureau. Knowing where you stand is a quiet kind of power.',
    ],
  },
];
