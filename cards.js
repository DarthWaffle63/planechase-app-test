const ALL_CARDS = [
  {
    "id": "09",
    "name": "Academy at Tolaria West",
    "type": "Plane",
    "img": "OPCA_Cards/09_Academy at Tolaria West.webp"
  },
  {
    "id": "11",
    "name": "Agyrem",
    "type": "Plane",
    "img": "OPCA_Cards/11_Agyrem.webp"
  },
  {
    "id": "12",
    "name": "Akoum",
    "type": "Plane",
    "img": "OPCA_Cards/12_Akoum.webp"
  },
  {
    "id": "13",
    "name": "Aretopolis",
    "type": "Plane",
    "img": "OPCA_Cards/13_Aretopolis.webp",
    "mechanics": {
      "counter": {
        "label": "Scroll",
        "initial": 1,
        "planeswalkAt": 10,
        "summary": "Gain {N} life"
      },
      "onChaos": "incrementCounter",
      "chaosSummary": "+1 Scroll, draw {N}"
    }
  },
  {
    "id": "14",
    "name": "Astral Arena",
    "type": "Plane",
    "img": "OPCA_Cards/14_Astral Arena.webp"
  },
  {
    "id": "15",
    "name": "Bant",
    "type": "Plane",
    "img": "OPCA_Cards/15_Bant.webp"
  },
  {
    "id": "16",
    "name": "Bloodhill Bastion",
    "type": "Plane",
    "img": "OPCA_Cards/16_Bloodhill Bastion.webp"
  },
  {
    "id": "17",
    "name": "Celestine Reef",
    "type": "Plane",
    "img": "OPCA_Cards/17_Celestine Reef.webp"
  },
  {
    "id": "01",
    "name": "Chaotic Aether",
    "type": "Phenomenon",
    "img": "OPCA_Cards/01_Chaotic Aether.webp",
    "mechanics": {
      "onEncounter": "chaoticAether"
    }
  },
  {
    "id": "18",
    "name": "Cliffside Market",
    "type": "Plane",
    "img": "OPCA_Cards/18_Cliffside Market.webp"
  },
  {
    "id": "20",
    "name": "Edge of Malacol",
    "type": "Plane",
    "img": "OPCA_Cards/20_Edge of Malacol.webp"
  },
  {
    "id": "21",
    "name": "Eloren Wilds",
    "type": "Plane",
    "img": "OPCA_Cards/21_Eloren Wilds.webp"
  },
  {
    "id": "23",
    "name": "Feeding Grounds",
    "type": "Plane",
    "img": "OPCA_Cards/23_Feeding Grounds.webp"
  },
  {
    "id": "24",
    "name": "Fields of Summer",
    "type": "Plane",
    "img": "OPCA_Cards/24_Fields of Summer.webp"
  },
  {
    "id": "26",
    "name": "Furnace Layer",
    "type": "Plane",
    "img": "OPCA_Cards/26_Furnace Layer.webp"
  },
  {
    "id": "27",
    "name": "Gavony",
    "type": "Plane",
    "img": "OPCA_Cards/27_Gavony.webp"
  },
  {
    "id": "28",
    "name": "Glen Elendra",
    "type": "Plane",
    "img": "OPCA_Cards/28_Glen Elendra.webp"
  },
  {
    "id": "29",
    "name": "Glimmervoid Basin",
    "type": "Plane",
    "img": "OPCA_Cards/29_Glimmervoid Basin.webp"
  },
  {
    "id": "30",
    "name": "Goldmeadow",
    "type": "Plane",
    "img": "OPCA_Cards/30_Goldmeadow.webp"
  },
  {
    "id": "31",
    "name": "Grand Ossuary",
    "type": "Plane",
    "img": "OPCA_Cards/31_Grand Ossuary.webp"
  },
  {
    "id": "33",
    "name": "Grixis",
    "type": "Plane",
    "img": "OPCA_Cards/33_Grixis.webp"
  },
  {
    "id": "34",
    "name": "Grove of the Dreampods",
    "type": "Plane",
    "img": "OPCA_Cards/34_Grove of the Dreampods.webp"
  },
  {
    "id": "35",
    "name": "Hedron Fields of Agadeem",
    "type": "Plane",
    "img": "OPCA_Cards/35_Hedron Fields of Agadeem.webp"
  },
  {
    "id": "37",
    "name": "Horizon Boughs",
    "type": "Plane",
    "img": "OPCA_Cards/37_Horizon Boughs.webp"
  },
  {
    "id": "38",
    "name": "Immersturm",
    "type": "Plane",
    "img": "OPCA_Cards/38_Immersturm.webp"
  },
  {
    "id": "02",
    "name": "Interplanar Tunnel",
    "type": "Phenomenon",
    "img": "OPCA_Cards/02_Interplanar Tunnel.webp",
    "mechanics": {
      "onEncounter": "interplanarTunnel",
      "actionLabel": "Reveal 5 Planes"
    }
  },
  {
    "id": "39",
    "name": "Isle of Vesuva",
    "type": "Plane",
    "img": "OPCA_Cards/39_Isle of Vesuva.webp"
  },
  {
    "id": "40",
    "name": "Izzet Steam Maze",
    "type": "Plane",
    "img": "OPCA_Cards/40_Izzet Steam Maze.webp"
  },
  {
    "id": "41",
    "name": "Jund",
    "type": "Plane",
    "img": "OPCA_Cards/41_Jund.webp"
  },
  {
    "id": "42",
    "name": "Kessig",
    "type": "Plane",
    "img": "OPCA_Cards/42_Kessig.webp"
  },
  {
    "id": "43",
    "name": "Kharasha Foothills",
    "type": "Plane",
    "img": "OPCA_Cards/43_Kharasha Foothills.webp"
  },
  {
    "id": "44",
    "name": "Kilnspire District",
    "type": "Plane",
    "img": "OPCA_Cards/44_Kilnspire District.webp",
    "mechanics": {
      "counter": {
        "label": "Charge",
        "initial": 1,
        "summary": "Add {N}R"
      }
    }
  },
  {
    "id": "45",
    "name": "Krosa",
    "type": "Plane",
    "img": "OPCA_Cards/45_Krosa.webp"
  },
  {
    "id": "46",
    "name": "Lair of the Ashen Idol",
    "type": "Plane",
    "img": "OPCA_Cards/46_Lair of the Ashen Idol.webp"
  },
  {
    "id": "47",
    "name": "Lethe Lake",
    "type": "Plane",
    "img": "OPCA_Cards/47_Lethe Lake.webp"
  },
  {
    "id": "48",
    "name": "Llanowar",
    "type": "Plane",
    "img": "OPCA_Cards/48_Llanowar.webp"
  },
  {
    "id": "50",
    "name": "Minamo",
    "type": "Plane",
    "img": "OPCA_Cards/50_Minamo.webp"
  },
  {
    "id": "51",
    "name": "Mirrored Depths",
    "type": "Plane",
    "img": "OPCA_Cards/51_Mirrored Depths.webp",
    "mechanics": {
      "utility": "coinFlip"
    }
  },
  {
    "id": "03",
    "name": "Morphic Tide",
    "type": "Phenomenon",
    "img": "OPCA_Cards/03_Morphic Tide.webp"
  },
  {
    "id": "52",
    "name": "Mount Keralia",
    "type": "Plane",
    "img": "OPCA_Cards/52_Mount Keralia.webp",
    "mechanics": {
      "counter": {
        "label": "Pressure",
        "initial": 0
      },
      "onLeave": "Mount Keralia deals {N} damage to each creature and each planeswalker.",
      "onLeaveRequiresCounter": true
    }
  },
  {
    "id": "53",
    "name": "Murasa",
    "type": "Plane",
    "img": "OPCA_Cards/53_Murasa.webp"
  },
  {
    "id": "04",
    "name": "Mutual Epiphany",
    "type": "Phenomenon",
    "img": "OPCA_Cards/04_Mutual Epiphany.webp"
  },
  {
    "id": "54",
    "name": "Naar Isle",
    "type": "Plane",
    "img": "OPCA_Cards/54_Naar Isle.webp",
    "mechanics": {
      "counter": {
        "label": "Flame",
        "initial": 0,
        "summary": "{N} dmg on upkeep"
      }
    }
  },
  {
    "id": "55",
    "name": "Naya",
    "type": "Plane",
    "img": "OPCA_Cards/55_Naya.webp"
  },
  {
    "id": "56",
    "name": "Nephalia",
    "type": "Plane",
    "img": "OPCA_Cards/56_Nephalia.webp"
  },
  {
    "id": "57",
    "name": "Norn's Dominion",
    "type": "Plane",
    "img": "OPCA_Cards/57_Norns Dominion.webp",
    "mechanics": {
      "onLeave": "Destroy each nonland permanent without a fate counter on it, then remove all fate counters from all permanents."
    }
  },
  {
    "id": "58",
    "name": "Onakke Catacomb",
    "type": "Plane",
    "img": "OPCA_Cards/58_Onakke Catacomb.webp"
  },
  {
    "id": "59",
    "name": "Orochi Colony",
    "type": "Plane",
    "img": "OPCA_Cards/59_Orochi Colony.webp"
  },
  {
    "id": "60",
    "name": "Orzhova",
    "type": "Plane",
    "img": "OPCA_Cards/60_Orzhova.webp"
  },
  {
    "id": "61",
    "name": "Otaria",
    "type": "Plane",
    "img": "OPCA_Cards/61_Otaria.webp"
  },
  {
    "id": "62",
    "name": "Panopticon",
    "type": "Plane",
    "img": "OPCA_Cards/62_Panopticon.webp"
  },
  {
    "id": "05",
    "name": "Planewide Disaster",
    "type": "Phenomenon",
    "img": "OPCA_Cards/05_Planewide Disaster.webp"
  },
  {
    "id": "63",
    "name": "Pools of Becoming",
    "type": "Plane",
    "img": "OPCA_Cards/63_Pools of Becoming.webp",
    "mechanics": {
      "onChaos": "poolsOfBecoming",
      "actionLabel": "Chaos: Reveal Top 3"
    }
  },
  {
    "id": "64",
    "name": "Prahv",
    "type": "Plane",
    "img": "OPCA_Cards/64_Prahv.webp"
  },
  {
    "id": "65",
    "name": "Quicksilver Sea",
    "type": "Plane",
    "img": "OPCA_Cards/65_Quicksilver Sea.webp"
  },
  {
    "id": "66",
    "name": "Raven's Run",
    "type": "Plane",
    "img": "OPCA_Cards/66_Ravens Run.webp"
  },
  {
    "id": "06",
    "name": "Reality Shaping",
    "type": "Phenomenon",
    "img": "OPCA_Cards/06_Reality Shaping.webp"
  },
  {
    "id": "67",
    "name": "Sanctum of Serra",
    "type": "Plane",
    "img": "OPCA_Cards/67_Sanctum of Serra.webp",
    "mechanics": {
      "onLeave": "Destroy all nonland permanents."
    }
  },
  {
    "id": "68",
    "name": "Sea of Sand",
    "type": "Plane",
    "img": "OPCA_Cards/68_Sea of Sand.webp"
  },
  {
    "id": "69",
    "name": "Selesnya Loft Gardens",
    "type": "Plane",
    "img": "OPCA_Cards/69_Selesnya Loft Gardens.webp"
  },
  {
    "id": "70",
    "name": "Shiv",
    "type": "Plane",
    "img": "OPCA_Cards/70_Shiv.webp"
  },
  {
    "id": "71",
    "name": "Skybreen",
    "type": "Plane",
    "img": "OPCA_Cards/71_Skybreen.webp"
  },
  {
    "id": "72",
    "name": "Sokenzan",
    "type": "Plane",
    "img": "OPCA_Cards/72_Sokenzan.webp"
  },
  {
    "id": "07",
    "name": "Spatial Merging",
    "type": "Phenomenon",
    "img": "OPCA_Cards/07_Spatial Merging.webp",
    "mechanics": {
      "onEncounter": "spatialMerging",
      "actionLabel": "Merge 2 Planes"
    }
  },
  {
    "id": "73",
    "name": "Stairs to Infinity",
    "type": "Plane",
    "img": "OPCA_Cards/73_Stairs to Infinity.webp",
    "mechanics": {
      "onChaos": "stairsToInfinity",
      "actionLabel": "Chaos: Peek Top Card",
      "dieRollNote": "Stairs to Infinity: Draw a card"
    }
  },
  {
    "id": "74",
    "name": "Stensia",
    "type": "Plane",
    "img": "OPCA_Cards/74_Stensia.webp"
  },
  {
    "id": "75",
    "name": "Stronghold Furnace",
    "type": "Plane",
    "img": "OPCA_Cards/75_Stronghold Furnace.webp"
  },
  {
    "id": "76",
    "name": "Takenuma",
    "type": "Plane",
    "img": "OPCA_Cards/76_Takenuma.webp"
  },
  {
    "id": "77",
    "name": "Talon Gates",
    "type": "Plane",
    "img": "OPCA_Cards/77_Talon Gates.webp"
  },
  {
    "id": "78",
    "name": "Tazeem",
    "type": "Plane",
    "img": "OPCA_Cards/78_Tazeem.webp"
  },
  {
    "id": "79",
    "name": "Tember City",
    "type": "Plane",
    "img": "OPCA_Cards/79_Tember City.webp"
  },
  {
    "id": "10",
    "name": "The Aether Flues",
    "type": "Plane",
    "img": "OPCA_Cards/10_The Aether Flues.webp"
  },
  {
    "id": "19",
    "name": "The Dark Barony",
    "type": "Plane",
    "img": "OPCA_Cards/19_The Dark Barony.webp"
  },
  {
    "id": "22",
    "name": "The Eon Fog",
    "type": "Plane",
    "img": "OPCA_Cards/22_The Eon Fog.webp"
  },
  {
    "id": "25",
    "name": "The Fourth Sphere",
    "type": "Plane",
    "img": "OPCA_Cards/25_The Fourth Sphere.webp"
  },
  {
    "id": "32",
    "name": "The Great Forest",
    "type": "Plane",
    "img": "OPCA_Cards/32_The Great Forest.webp"
  },
  {
    "id": "36",
    "name": "The Hippodrome",
    "type": "Plane",
    "img": "OPCA_Cards/36_The Hippodrome.webp"
  },
  {
    "id": "49",
    "name": "The Maelstrom",
    "type": "Plane",
    "img": "OPCA_Cards/49_The Maelstrom.webp"
  },
  {
    "id": "86",
    "name": "The Zephyr Maze",
    "type": "Plane",
    "img": "OPCA_Cards/86_The Zephyr Maze.webp"
  },
  {
    "id": "08",
    "name": "Time Distortion",
    "type": "Phenomenon",
    "img": "OPCA_Cards/08_Time Distortion.webp",
    "mechanics": {
      "onEncounter": "timeDistortion"
    }
  },
  {
    "id": "80",
    "name": "Trail of the Mage-Rings",
    "type": "Plane",
    "img": "OPCA_Cards/80_Trail of the Mage-Rings.webp"
  },
  {
    "id": "81",
    "name": "Truga Jungle",
    "type": "Plane",
    "img": "OPCA_Cards/81_Truga Jungle.webp"
  },
  {
    "id": "82",
    "name": "Turri Island",
    "type": "Plane",
    "img": "OPCA_Cards/82_Turri Island.webp"
  },
  {
    "id": "83",
    "name": "Undercity Reaches",
    "type": "Plane",
    "img": "OPCA_Cards/83_Undercity Reaches.webp"
  },
  {
    "id": "84",
    "name": "Velis Vel",
    "type": "Plane",
    "img": "OPCA_Cards/84_Velis Vel.webp"
  },
  {
    "id": "85",
    "name": "Windriddle Palaces",
    "type": "Plane",
    "img": "OPCA_Cards/85_Windriddle Palaces.webp"
  }
];
