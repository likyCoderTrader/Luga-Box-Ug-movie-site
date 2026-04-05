// ═══════════════════════════════════════
//  LugaBox — Movie Grouping Engine
//  Collapses multi-part/series into cards
// ═══════════════════════════════════════

const PART_REGEX = /(?:\s|-|_)*(?:Season\s*\d+\s*Episode|Part|Episode|Ep|S\d+E|p|pt)[\s-]*(\d+)$/i;

export function groupMovies(rawList) {
  if (!rawList || rawList.length === 0) return [];

  const groups = {};
  const nonParts = [];

  rawList.forEach(m => {
    if (m.isSeriesGroup) {
      groups[m.title] = m;
      return;
    }
    const match = (m.title || '').match(PART_REGEX);
    if (match) {
      const baseName = m.title.substring(0, match.index).trim();
      if (!groups[baseName]) {
        groups[baseName] = {
          ...m,
          id: `group-${baseName.toLowerCase().replace(/\s+/g, '-')}`,
          title: baseName,
          isSeriesGroup: true,
          episodes: [],
          category_ids: new Set(m.category_ids || [])
        };
      }
      groups[baseName].episodes.push(m);
      (m.category_ids || []).forEach(cid => groups[baseName].category_ids.add(cid));
    } else {
      nonParts.push(m);
    }
  });

  const finalSingles = [];
  nonParts.forEach(m => {
    const title = m.title?.trim();
    if (groups[title]) {
      groups[title].episodes.push(m);
      (m.category_ids || []).forEach(cid => groups[title].category_ids.add(cid));
    } else {
      finalSingles.push(m);
    }
  });

  const finalized = [...finalSingles];
  Object.values(groups).forEach(g => {
    g.category_ids = Array.from(g.category_ids);
    g.episodes.sort((a, b) => {
      const matchA = (a.title || '').match(PART_REGEX);
      const matchB = (b.title || '').match(PART_REGEX);
      if (!matchA) return -1;
      if (!matchB) return 1;
      return parseInt(matchA[1]) - parseInt(matchB[1]);
    });
    const seen = new Set();
    g.episodes = g.episodes.filter(e => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });
    if (!g.artwork_url && g.episodes.length > 0) {
      g.artwork_url = g.episodes[0].artwork_url;
    }
    finalized.push(g);
  });

  return finalized;
}
