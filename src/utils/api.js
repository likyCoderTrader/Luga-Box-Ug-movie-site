

// Deterministic rating from title string (same movie = same rating always)
export function stableRating(title) {
  if (!title) return '8.0';
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = ((hash << 5) - hash) + title.charCodeAt(i);
    hash |= 0;
  }
  const normalized = ((Math.abs(hash) % 200) / 200); // 0..1
  return (7.5 + normalized * 2.0).toFixed(1); // 7.5..9.5
}

// Define category reverse map for the new API
const GENRE_TO_ID = {
  'Action': '6',
  'Comedy': '8',
  'Horror': '9',
  'Kung Fu': '10',
  'Animation': '12',
  'Drama': '13',
};

export async function getMovies() {
  try {
    const [vjRes, suRes, suSeriesRes, suRecentRes, suRandomRes] = await Promise.allSettled([
      fetch('https://vjluga.com/api/movies', { next: { revalidate: 3600 } }),
      fetch('https://api.s-u.in/api/popular', { next: { revalidate: 3600 } }),
      fetch('https://api.s-u.in/api/series', { next: { revalidate: 3600 } }),
      fetch('https://api.s-u.in/api/recent', { next: { revalidate: 3600 } }),
      fetch('https://api.s-u.in/api/random', { next: { revalidate: 3600 } })
    ]);

    let allMovies = [];

    // Process original VJLuga API with proper mapping
    if (vjRes.status === 'fulfilled' && vjRes.value.ok) {
      const data = await vjRes.value.json();
      const rawMovies = data.movies || [];
      const mappedVj = rawMovies.map(m => ({
        id: `vj_${m.id}`,
        title: m.title,
        upload_date: m.upload_date || m.createdAt,
        category_ids: m.category_ids || [],
        artwork_url: m.artwork_url,
        rating: m.rating || stableRating(m.title),
        vj_labels: m.vj_labels || [],
        views: m.views || 0,
        video_url: m.video_url || (m.video_urls && m.video_urls[0]),
        description: m.description,
        type: 'movie'
      }));
      allMovies = [...mappedVj];
    }

    // Helper to map s-u.in API data
    const mapSuData = (suData) => {
      if (!Array.isArray(suData)) return [];
      return suData.map(item => {
        const catIds = [];
        if (Array.isArray(item.genres)) {
           item.genres.forEach(g => {
             if (GENRE_TO_ID[g]) catIds.push(GENRE_TO_ID[g]);
           });
        }
        if (item.type === 'series' || item.type === 'episode') {
           catIds.push('14');
        }
        
        // VJ IDs based on name
        if (item.vj_name?.toLowerCase().includes('junior')) catIds.push('1');
        else if (item.vj_name?.toLowerCase().includes('jingo')) catIds.push('2');
        else if (item.vj_name?.toLowerCase().includes('mark')) catIds.push('3');
        else if (item.vj_name?.toLowerCase().includes('emmy')) catIds.push('4');
        else if (item.vj_name?.toLowerCase().includes('kevo')) catIds.push('5');
        else if (item.vj_name?.toLowerCase().includes('ice p')) catIds.push('7');

        // Fallback to "Others" if no specific genre category or VJ was mapped
        if (catIds.length === 0) catIds.push('15');

        return {
          id: `su_${item.id}`,
          title: item.title,
          upload_date: item.created_at?.replace(' ', 'T') || new Date().toISOString(),
          category_ids: catIds,
          artwork_url: item.image_url,
          rating: item.rating || stableRating(item.title),
          vj_labels: item.vj_name ? [`VJ ${item.vj_name}`] : ['VJ'],
          views: item.views || 0,
          video_url: item.download_url,
          description: item.description,
          series_id: item.series_id,
          episode_number: item.episode_number,
          type: item.type,
          mobifliks_id: item.mobifliks_id,
          details_url: item.details_url
        };
      });
    };

    // Process new APIs
    if (suRes.status === 'fulfilled' && suRes.value.ok) {
      const suData = await suRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suData)];
    }

    if (suSeriesRes.status === 'fulfilled' && suSeriesRes.value.ok) {
      const suSeriesData = await suSeriesRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suSeriesData)];
    }

    if (suRecentRes.status === 'fulfilled' && suRecentRes.value.ok) {
      const suRecentData = await suRecentRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suRecentData)];
    }

    if (suRandomRes.status === 'fulfilled' && suRandomRes.value.ok) {
      const suRandomData = await suRandomRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suRandomData)];
    }

    // --- STRICT PLAYABILITY FILTER ---
    // User requested to only display confirmed working videos. 
    // We filter out missing links or known unplayable "viewer" pages.
    allMovies = allMovies.filter(movie => {
      if (!movie.video_url) return false;
      const url = movie.video_url.toLowerCase();
      
      // Known unplayable s-u.in viewer pages (HTML, not video)
      if (url.includes('/viewer/')) return false;
      
      // Must be a full URL
      if (!url.startsWith('http')) return false;
      
      return true;
    });

    // Deduplicate movies and Group related Episodes
    const uniqueMoviesMap = new Map();
    const seriesGroups = new Map();

    allMovies.forEach(movie => {
       if (!movie || !movie.id) return;

       // Handle episode/series grouping via mobifliks_id or series_id
       const mfId = movie.mobifliks_id || '';
       const isEpisode = mfId.startsWith('series_') && mfId.includes('_ep');
       
       if (isEpisode) {
           const seriesId = mfId.split('_ep')[0];
           if (!seriesGroups.has(seriesId)) {
               let sName = "TV Series";
               try {
                  if (movie.details_url) {
                      const urlMatch = movie.details_url.match(/series_name=([^&]+)/);
                      if (urlMatch) sName = decodeURIComponent(urlMatch[1]).replace(/\+/g, ' ').split(' (')[0];
                  }
               } catch(e) {}

               seriesGroups.set(seriesId, {
                   id: seriesId,
                   title: sName,
                   artwork_url: movie.artwork_url,
                   category_ids: [...new Set([...(movie.category_ids || []), '14'])],
                   vj_labels: movie.vj_labels,
                   rating: movie.rating || '8.5',
                   upload_date: movie.upload_date,
                   views: movie.views || 0,
                   isSeriesGroup: true,
                   episodes: []
                 });
           }
           seriesGroups.get(seriesId).episodes.push(movie);
           return;
       }

       // Normal deduplication (Prefer VJLuga over s-u.in as it has direct links)
       const baseTitle = movie.title?.toLowerCase().trim();
       const existing = uniqueMoviesMap.get(baseTitle);
       
       if (!existing || (movie.video_url?.includes('.mp4') && !existing.video_url?.includes('.mp4'))) {
          uniqueMoviesMap.set(baseTitle, movie);
       }
    });

    // Sub-sort episodes inside groups and merge back
    seriesGroups.forEach(group => {
       group.episodes.sort((a,b) => {
          const numA = parseInt(a.mobifliks_id?.split('_ep')[1]) || 0;
          const numB = parseInt(b.mobifliks_id?.split('_ep')[1]) || 0;
          return numA - numB;
       });
       uniqueMoviesMap.set(group.id, group);
    });

    let finalMovies = Array.from(uniqueMoviesMap.values());

    // Sort to make the absolute BEST Megahit index 0 (For Hero selection)
    finalMovies.sort((a, b) => {
       const scoreA = (a.views || 0) + (parseFloat(a.rating || 0) * 100000);
       const scoreB = (b.views || 0) + (parseFloat(b.rating || 0) * 100000);
       return scoreB - scoreA;
    });

    return finalMovies;
  } catch (error) {
    console.error("Error fetching movies:", error);
    return [];
  }
}
