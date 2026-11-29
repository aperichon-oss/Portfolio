/* Mario Kart 8 Deluxe — 150cc time-trial world records.
   Source: mkwrs.com/mk8dx/wrs.php ("150cc World Records on: 2026-11-29").
   Only the rows read verbatim from the page are kept here. */

export const RECORDS_SOURCE = { site: "mkwrs.com", date: "2026-11-29", cc: "150cc" }

export type WorldRecord = { track: string; time: string; player: string; nation: string; date: string }

export const WORLD_RECORDS: WorldRecord[] = [
  { track: "Mario Kart Stadium", time: "1'33\"628", player: "Byron", nation: "Australia", date: "2026-10-14" },
  { track: "Water Park", time: "1'38\"132", player: "Vincent", nation: "USA", date: "2026-09-17" },
  { track: "Sweet Sweet Canyon", time: "1'47\"688", player: "にんなり", nation: "Japan", date: "2026-11-14" },
  { track: "Thwomp Ruins", time: "1'46\"750", player: "Alberto", nation: "Spain", date: "2026-09-24" },
  { track: "Mario Circuit", time: "1'43\"130", player: "Vincent", nation: "USA", date: "2026-10-23" },
  { track: "Toad Harbor", time: "2'01\"429", player: "yakisopa", nation: "Japan", date: "2026-09-02" },
  { track: "Twisted Mansion", time: "1'52\"735", player: "Vincent", nation: "USA", date: "2026-09-16" },
  { track: "Shy Guy Falls", time: "1'54\"700", player: "Isaac", nation: "USA", date: "2026-10-16" },
  { track: "Sunshine Airport", time: "1'56\"321", player: "Vincent", nation: "USA", date: "2026-09-19" },
  { track: "Dolphin Shoals", time: "1'51\"727", player: "のり", nation: "Japan", date: "2026-09-10" },
  { track: "Electrodrome", time: "1'54\"380", player: "Alberto", nation: "Spain", date: "2026-10-09" },
  { track: "Mount Wario", time: "1'39\"841", player: "L", nation: "Japan", date: "2026-09-04" },
  { track: "Cloudtop Cruise", time: "1'58\"645", player: "F。", nation: "Japan", date: "2026-10-04" },
  { track: "Bone-Dry Dunes", time: "1'45\"631", player: "Army", nation: "France", date: "2026-09-18" },
  { track: "Bowser's Castle", time: "1'57\"108", player: "Vincent", nation: "USA", date: "2026-09-09" },
  { track: "Rainbow Road", time: "1'57\"892", player: "Vincent", nation: "USA", date: "2026-09-02" },
  { track: "Wii Moo Moo Meadows", time: "1'22\"898", player: "Vincent", nation: "USA", date: "2026-10-19" },
  { track: "GBA Mario Circuit", time: "1'22\"411", player: "もぺち", nation: "Japan", date: "2026-11-16" },
  { track: "DS Cheep Cheep Beach", time: "1'45\"397", player: "Vincent", nation: "USA", date: "2026-09-09" },
  { track: "N64 Toad's Turnpike", time: "1'44\"457", player: "Vincent", nation: "USA", date: "2026-09-06" },
  { track: "GCN Dry Dry Desert", time: "1'51\"955", player: "Vincent", nation: "USA", date: "2024-12-14" },
  { track: "SNES Donut Plains 3", time: "1'12\"203", player: "Alpaco", nation: "Netherlands", date: "2026-09-02" },
  { track: "N64 Royal Raceway", time: "1'54\"148", player: "Vincent", nation: "USA", date: "2026-09-19" },
  { track: "3DS DK Jungle", time: "1'59\"819", player: "L", nation: "Japan", date: "2026-09-12" },
  { track: "DS Wario Stadium", time: "1'48\"984", player: "L", nation: "Japan", date: "2026-09-30" },
  { track: "GCN Sherbet Land", time: "1'45\"652", player: "Vincent", nation: "USA", date: "2026-11-12" },
  { track: "3DS Music Park", time: "1'48\"961", player: "ちくちくぴろんぴろん", nation: "Japan", date: "2026-10-13" },
  { track: "N64 Yoshi Valley", time: "1'56\"872", player: "Vincent", nation: "USA", date: "2026-09-02" },
  { track: "DS Tick-Tock Clock", time: "1'40\"997", player: "ありす", nation: "Japan", date: "2024-05-07" },
  { track: "3DS Piranha Plant Slide", time: "1'57\"161", player: "Pii", nation: "Norway", date: "2026-10-09" },
  { track: "Wii Grumble Volcano", time: "1'51\"167", player: "Acty", nation: "Japan", date: "2026-09-12" },
  { track: "N64 Rainbow Road", time: "1'18\"920", player: "Vincent", nation: "USA", date: "2026-10-12" },
  { track: "GCN Yoshi Circuit", time: "1'40\"349", player: "Vincent", nation: "USA", date: "2026-09-07" },
  { track: "Excitebike Arena", time: "1'37\"577", player: "Pii", nation: "Norway", date: "2026-11-08" },
  { track: "Dragon Driftway", time: "1'39\"220", player: "Vincent", nation: "USA", date: "2026-10-11" },
  { track: "Mute City", time: "1'50\"260", player: "¥146", nation: "Japan", date: "2026-09-08" },
  { track: "Wii Wario's Gold Mine", time: "2'00\"636", player: "Vincent", nation: "USA", date: "2026-10-04" },
  { track: "SNES Rainbow Road", time: "1'25\"117", player: "Vincent", nation: "USA", date: "2026-09-23" },
  { track: "Ice Ice Outpost", time: "1'43\"711", player: "Pii", nation: "Norway", date: "2026-10-21" },
  { track: "Hyrule Circuit", time: "1'45\"967", player: "Vincent", nation: "USA", date: "2026-11-06" },
  { track: "GCN Baby Park", time: "1'01\"511", player: "JenZua", nation: "Spain", date: "2026-09-16" },
  { track: "GBA Cheese Land", time: "1'41\"359", player: "Vincent", nation: "USA", date: "2026-04-27" },
  { track: "Wild Woods", time: "1'44\"652", player: "きなこもち", nation: "Japan", date: "2026-10-09" },
  { track: "Animal Crossing", time: "1'35\"213", player: "Vincent", nation: "USA", date: "2026-10-22" },
  { track: "3DS Neo Bowser City", time: "1'41\"960", player: "Vincent", nation: "USA", date: "2025-05-04" },
  { track: "GBA Ribbon Road", time: "1'43\"096", player: "Army", nation: "France", date: "2026-09-03" },
  { track: "Super Bell Subway", time: "1'38\"894", player: "Vincent", nation: "USA", date: "2026-09-30" },
  { track: "Big Blue", time: "1'22\"659", player: "SorNano", nation: "Japan", date: "2026-09-25" },
  { track: "Tour Paris Promenade", time: "1'48\"571", player: "F。", nation: "Japan", date: "2026-09-12" },
  { track: "3DS Toad Circuit", time: "1'19\"639", player: "Army", nation: "France", date: "2026-09-02" },
  { track: "N64 Choco Mountain", time: "1'50\"054", player: "Vincent", nation: "USA", date: "2026-10-06" },
  { track: "Wii Coconut Mall", time: "1'39\"961", player: "Army", nation: "France", date: "2026-09-17" },
  { track: "Tour Tokyo Blur", time: "1'24\"378", player: "Vincent", nation: "USA", date: "2026-09-26" },
  { track: "DS Shroom Ridge", time: "1'43\"416", player: "Vincent", nation: "USA", date: "2026-10-26" },
  { track: "GBA Sky Garden", time: "1'25\"045", player: "Wish", nation: "France", date: "2026-09-11" },
  { track: "Tour Ninja Hideaway", time: "1'50\"967", player: "L", nation: "Japan", date: "2026-10-11" },
  { track: "Tour New York Minute", time: "1'21\"472", player: "Army", nation: "France", date: "2026-09-05" },
  { track: "SNES Mario Circuit 3", time: "1'29\"791", player: "Vincent", nation: "USA", date: "2026-10-23" },
  { track: "N64 Kalimari Desert", time: "1'26\"891", player: "Vincent", nation: "USA", date: "2026-10-28" },
  { track: "DS Waluigi Pinball", time: "2'17\"627", player: "F。", nation: "Japan", date: "2026-10-30" },
  { track: "Tour Sydney Sprint", time: "1'58\"476", player: "Vincent", nation: "USA", date: "2026-09-16" },
  { track: "GBA Snow Land", time: "1'25\"344", player: "Vincent", nation: "USA", date: "2026-09-11" },
  { track: "Wii Mushroom Gorge", time: "1'26\"529", player: "fairy", nation: "Japan", date: "2026-09-09" },
  { track: "Sky-High Sundae", time: "1'52\"429", player: "q", nation: "Japan", date: "2026-09-23" },
  { track: "Tour London Loop", time: "2'05\"617", player: "Vincent", nation: "USA", date: "2026-09-30" },
]

const FLAGS: Record<string, string> = {
  USA: "🇺🇸", Japan: "🇯🇵", France: "🇫🇷", Spain: "🇪🇸", Australia: "🇦🇺", Netherlands: "🇳🇱", Norway: "🇳🇴",
}
export const flag = (nation: string) => FLAGS[nation] ?? "🏁"

/** Small aggregates shown on the city screens. */
export function recordStats() {
  const byPlayer = new Map<string, number>()
  const byNation = new Map<string, number>()
  WORLD_RECORDS.forEach((r) => {
    byPlayer.set(r.player, (byPlayer.get(r.player) ?? 0) + 1)
    byNation.set(r.nation, (byNation.get(r.nation) ?? 0) + 1)
  })
  const toSeconds = (t: string) => {
    const [m, rest] = t.split("'")
    return Number(m) * 60 + Number(rest.replace('"', "."))
  }
  const fastest = [...WORLD_RECORDS].sort((a, b) => toSeconds(a.time) - toSeconds(b.time))[0]
  return {
    topPlayers: [...byPlayer.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    topNations: [...byNation.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    fastest,
    total: WORLD_RECORDS.length,
  }
}
