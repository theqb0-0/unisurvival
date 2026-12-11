/**
 * The Learn library: short, general money guides. Education only, never product advice
 * (no "open this account", "take this loan"), so the app stays clear of FAIS advice rules.
 */
export type Guide = { id: string; title: string; minutes: number; body: string[] };

export const GUIDES: Guide[] = [
  {
    id: 'daily-number',
    title: 'The one number to watch',
    minutes: 2,
    body: [
      'Your bank balance lies a little. Part of it is already promised to a debit order or a friend you owe.',
      'Outlast takes the money you have left and takes off your upcoming payments (debts, debit orders, payments you planned). What remains is what\'s available until payday. That is the number on Home.',
      'The month bar under it shows if you\'re ahead or behind. Stay behind the line and the money reaches payday. You never have to do the maths yourself.',
    ],
  },
  {
    id: 'spoken-for',
    title: 'Pay upcoming payments first',
    minutes: 2,
    body: [
      'Some of your money is already taken before you touch it: the phone contract, the R50 you owe a friend, a Payflex instalment.',
      'Treat that money as gone. Add it in Money, and Home stops pretending you can spend it.',
      'When a debt is paid, tap Settle. Your upcoming payments drop and what\'s available grows. That feels good, and it should.',
    ],
  },
  {
    id: 'bnpl',
    title: 'Pay later is still debt',
    minutes: 3,
    body: [
      'Buy now, pay later splits a price into parts. It can be useful for something you would buy anyway. It is still money you owe.',
      'Before you tap pay later, check one thing: will what\'s available still reach payday after each instalment leaves? If not, wait.',
      'Miss an instalment and there can be fees, and it can count against your credit record. Add every instalment as a debit order so it shows up on your runway.',
    ],
  },
  {
    id: 'data',
    title: 'Data without the drain',
    minutes: 2,
    body: [
      'Out-of-bundle data is the most expensive data there is. Keep a small bundle active so you never fall into it.',
      'Use free Wi-Fi at home, work or campus for updates, downloads and video. Set your phone to update apps on Wi-Fi only.',
      'Compare the price per GB, not the price of the bundle. A bigger bundle that lasts the month is often cheaper than four small ones.',
    ],
  },
  {
    id: 'bulk',
    title: 'Buy together, eat for less',
    minutes: 3,
    body: [
      'Big bags of rice, mielie meal and oil cost less per kilogram. Most people cannot afford the big bag alone. Three or four friends or flatmates can.',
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
