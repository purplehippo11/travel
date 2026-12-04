// All three layouts use this list.
// Listing details are a snapshot. The host page is the source for current terms.
const stays = [
  {
    id: "70538", title: "An eco village in Tuscany", place: "Province of Arezzo", country: "Italy",
    type: "Eco village", minimum: "1 week", pairs: true, fee: "€20/day",
    description: "Help with gardening, cooking, and repairs in a woodland community.",
  },
  {
    id: "101085", title: "Farm life in western Norway", place: "Etne", country: "Norway",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help with gardening, farm chores, painting, and repairs in western Norway.",
  },
  {
    id: "106008", title: "A family stay near Copenhagen", place: "Dragør", country: "Denmark",
    type: "Homestay", minimum: "14 days", pairs: true,
    description: "Pitch in with childcare, meals, and everyday household tasks.",
  },
  {
    id: "64818", title: "Family farmstay in Mayenne", place: "Mayenne", country: "France",
    type: "Farmstay", minimum: "4 weeks", pairs: false,
    description: "Help a family with meals, cleaning, and caring for animals.",
  },
  {
    id: "108519", title: "Eco-building in Sardinia", place: "San Vito", country: "Italy",
    type: "Permaculture", minimum: "2 weeks", pairs: true,
    description: "Help with natural building, garden work, and the kitchen.",
  },
  {
    id: "68369", title: "August farm work in Occitanie", place: "Aude", country: "France",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Farm and garden work in August. Check the dates with the host.",
  },
  {
    id: "91324", title: "Tell the story of a regenerative farm", place: "Metropolitan City of Bari", country: "Italy",
    type: "Permaculture", minimum: "1 week", pairs: true, fee: "€10/day",
    description: "Make photos, videos, social posts, and written content for the project.",
  },
  {
    id: "63575", title: "Natural building in the Alcantara Valley", place: "Castiglione di Sicilia", country: "Italy",
    type: "Sustainable community", minimum: "2 weeks", pairs: true,
    description: "Help with natural building and projects around a sustainable community.",
  },
  {
    id: "63350", title: "Community work near Lisbon", place: "Caneças", country: "Portugal",
    type: "Nonprofit", minimum: "2 weeks", pairs: true, fee: "€15/day",
    description: "Support a community nonprofit with social work, painting, and repairs.",
  },
  {
    id: "76948", title: "A permaculture eco house in Cornwall", place: "Cornwall", country: "United Kingdom",
    type: "Permaculture", minimum: "2 weeks", pairs: true,
    description: "Help with the garden, repairs, and kitchen at a permaculture project.",
  },
  {
    id: "78535", title: "A permaculture farm in Sicily", place: "Montelepre", country: "Italy",
    type: "Permaculture", minimum: "1 week", pairs: true,
    description: "Tend the gardens and crops and help with small repairs on a Sicilian farm.",
  },
  {
    id: "86457", title: "A tiny farm in Eidsvoll", place: "Eidsvoll", country: "Norway",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help out on a small farm in Eidsvoll.",
  },
  {
    id: "93343", title: "A farmstay in northern Norway", place: "Porsanger", country: "Norway",
    type: "Farmstay", minimum: "4 days", pairs: true,
    description: "Care for animals and help with farm chores and repairs.",
  },
  {
    id: "98375", title: "A small farm in Aksdal", place: "Aksdal", country: "Norway",
    type: "Farm", minimum: "2 weeks", pairs: true,
    description: "Help care for animals and pitch in with farm chores and repairs.",
  },
  {
    id: "117392", title: "Forest restoration and a glass house", place: "Bengtsfors", country: "Sweden",
    type: "Permaculture", minimum: "1 day", pairs: true,
    description: "Help restore a forest at a project that lists a glass house for accommodation.",
  },
  {
    id: "90521", title: "Gardening and outdoor projects", place: "Finnerödja", country: "Sweden",
    type: "Homestay", minimum: "1 week", pairs: true,
    description: "Lend a hand in the garden and with outdoor projects.",
  },
  {
    id: "40634", title: "An organic farm in Alaska", place: "Palmer, Alaska", country: "United States", outside: true,
    url: "https://www.worldpackers.com/positions/40634?source=web_discover_ab_full",
    type: "Farm", pairs: true,
    description: "Help grow vegetables on an organic farm near Palmer.",
  },
  {
    id: "44793", title: "A family ranch near Tuxpan", place: "Tuxpan, Veracruz", country: "Mexico", outside: true,
    url: "https://www.worldpackers.com/positions/44793?source=web_discover_ab_full",
    type: "Farm", minimum: "5 days", pairs: true,
    description: "Help with gardening, repairs, and building projects on a family-run ranch.",
  },
];
