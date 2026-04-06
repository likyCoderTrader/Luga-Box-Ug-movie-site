import { supabase } from './supabase';

/**
 * Persists movie metadata to local Supabase for resilience and faster searching.
 * This is the core of the 'Resilience Layer' mentioned in the Deployment Audit.
 */
export async function syncMoviesToDatabase(movies) {
  if (!movies || movies.length === 0) return { success: false, error: 'No movies to sync' };
  
  try {
    const records = movies.map(m => ({
      id: m.id,
      title: m.title,
      description: m.description || '',
      artwork_url: m.artwork_url,
      video_url: m.video_url,
      video_sources: m.video_sources || [],
      category_ids: m.category_ids || [],
      vj_labels: m.vj_labels || [],
      rating: m.rating || '8.0',
      views: parseInt(m.views) || 0,
      type: m.type || 'movie',
      upload_date: m.upload_date,
      is_popular: !!m.isPopular,
      is_series: !!m.isSeries,
      is_recent: !!m.isRecent,
      is_random: !!m.isRandom,
      last_synced_at: new Date().toISOString()
    }));

    // Chunk size of 100 to avoid request limits
    const chunkSize = 100;
    for (let i = 0; i < records.length; i += chunkSize) {
      const chunk = records.slice(i, i + chunkSize);
      const { error } = await supabase
        .from('movies')
        .upsert(chunk, { onConflict: 'id' });
      if (error) throw error;
    }

    return { success: true, count: records.length };
  } catch (error) {
    console.error("Sync to database failed:", error);
    return { success: false, error: error.message };
  }
}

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

// 🛡️ URL Normalization & Source Validation
export function normalizeUrl(url) {
  if (!url) return '';
  let clean = url.trim();
  // Upgrade http to https for browser security compliance
  if (clean.startsWith('http://')) {
    clean = 'https://' + clean.substring(7);
  }
  return clean;
}

export function isValidVideoSource(url) {
  if (!url || !url.startsWith('http')) return false;
  const lower = url.toLowerCase();
  // Known unplayable s-u.in viewer pages or HTML wrappers
  if (lower.includes('/viewer/')) return false;
  if (lower.includes('/watch/')) return false;
  if (lower.endsWith('.html') || lower.endsWith('.php')) return false;
  return true;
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
    const [vjRes, suMainRes, suSeriesRes, suPopularRes, suRecentRes, suRandomRes] = await Promise.allSettled([
      fetch('https://vjluga.com/api/movies', { next: { revalidate: 1800 } }),
      fetch('https://api.s-u.in/api/movies/with-file-size', { next: { revalidate: 1800 } }),
      fetch('https://api.s-u.in/api/series', { next: { revalidate: 1800 } }),
      fetch('https://api.s-u.in/api/popular', { next: { revalidate: 1800 } }),
      fetch('https://api.s-u.in/api/recent', { next: { revalidate: 1800 } }),
      fetch('https://api.s-u.in/api/random', { next: { revalidate: 1800 } })
    ]);


    let allMovies = [];

    // Process original VJLuga API with proper mapping
    if (vjRes.status === 'fulfilled' && vjRes.value.ok) {
      const data = await vjRes.value.json();
      const rawMovies = data.movies || [];
      const mappedVj = rawMovies.map(m => {
        const sources = [];
        if (m.video_url) sources.push(normalizeUrl(m.video_url));
        if (Array.isArray(m.video_urls)) {
           m.video_urls.forEach(u => {
             const clean = normalizeUrl(u);
             if (isValidVideoSource(clean) && !sources.includes(clean)) sources.push(clean);
           });
        }
        
        return {
          id: `vj_${m.id}`,
          title: m.title,
          upload_date: m.upload_date || m.createdAt,
          category_ids: m.category_ids || [],
          artwork_url: normalizeUrl(m.artwork_url),
          rating: m.rating || stableRating(m.title),
          vj_labels: m.vj_labels || [],
          views: m.views || 0,
          video_url: sources[0] || '',
          video_sources: sources,
          description: m.description,
          type: 'movie'
        };
      });
      allMovies = [...mappedVj];
    }


    // Helper to map s-u.in API data
    const mapSuData = (suData, categoryTags = {}) => {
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

        if (catIds.length === 0) catIds.push('15');

        const sources = [];
        const mainUrl = normalizeUrl(item.download_url);
        if (isValidVideoSource(mainUrl)) sources.push(mainUrl);

        return {
          id: `su_${item.id}`,
          title: item.title,
          upload_date: item.created_at?.replace(' ', 'T') || new Date().toISOString(),
          category_ids: catIds,
          artwork_url: normalizeUrl(item.image_url),
          rating: item.rating || stableRating(item.title),
          vj_labels: item.vj_name ? [`VJ ${item.vj_name}`] : ['VJ'],
          views: item.views || 0,
          video_url: sources[0] || '',
          video_sources: sources,
          file_size: item.file_size || item.size,
          description: item.description,
          series_id: item.series_id,
          episode_number: item.episode_number,
          type: item.type,
          mobifliks_id: item.mobifliks_id,
          details_url: item.details_url,
          ...categoryTags
        };
      });
    };

    // Process all s-u.in APIs with specific UI category markers
    if (suMainRes.status === 'fulfilled' && suMainRes.value.ok) {
      const suData = await suMainRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suData)];
    }

    if (suPopularRes.status === 'fulfilled' && suPopularRes.value.ok) {
      const suData = await suPopularRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suData, { isPopular: true })];
    }

    if (suSeriesRes.status === 'fulfilled' && suSeriesRes.value.ok) {
      const suSeriesData = await suSeriesRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suSeriesData, { isSeries: true })];
    }

    if (suRecentRes.status === 'fulfilled' && suRecentRes.value.ok) {
      const suRecentData = await suRecentRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suRecentData, { isRecent: true })];
    }

    if (suRandomRes.status === 'fulfilled' && suRandomRes.value.ok) {
      const suRandomData = await suRandomRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suRandomData, { isRandom: true })];
    }


    // --- STRICT PLAYABILITY FILTER ---
    // User requested to only display confirmed working videos. 
    // We already normalize and validate during mapping, but this is a final sweep.
    allMovies = allMovies.filter(movie => {
      // Must have at least one valid source
      return movie.video_sources && movie.video_sources.length > 0;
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
               // FALLBACK: Use the current item title, but strip episode info for the series name
               let sName = movie.title.replace(/\s*(?:Season|Episode|Part|Ep)\s*\d+/gi, '').trim() || "TV Series";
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
       
       if (!existing) {
          uniqueMoviesMap.set(baseTitle, movie);
       } else {
          // Merge source arrays to increase resilience
          const mergedSources = [...new Set([...(existing.video_sources || []), ...(movie.video_sources || [])])];
          existing.video_sources = mergedSources;
          existing.video_url = mergedSources[0] || existing.video_url;

          // Merge category flags (isPopular, isRecent, etc.)
          if (movie.isPopular) existing.isPopular = true;
          if (movie.isRecent) existing.isRecent = true;
          if (movie.isRandom) existing.isRandom = true;
          if (movie.isSeries) existing.isSeries = true;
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

    // --- RESILIENCE FALLBACK ---
    // If external APIs failed or returned zero movies, attempt to load from local cache
    if (finalMovies.length === 0) {
      console.log("External APIs returned no data. Attempting local Supabase fallback...");
      try {
        const { data: cachedMovies, error: dbError } = await supabase
          .from('movies')
          .select('*')
          .order('views', { ascending: false });
        
        if (!dbError && cachedMovies && cachedMovies.length > 0) {
          finalMovies = cachedMovies.map(m => ({
            ...m,
            vj_labels: m.vj_labels || [],
            video_sources: m.video_sources || [m.video_url],
            is_series: !!m.is_series
          }));
          console.log(`Loaded ${finalMovies.length} movies from Resilience Layer.`);
        }
      } catch (e) {
        console.warn("Resilience Layer fallback failed:", e);
      }
    }

    // Sort to make the absolute BEST Megahit index 0 (For Hero selection)
    finalMovies.sort((a, b) => {
       const scoreA = (a.views || 0) + (parseFloat(a.rating || 0) * 100000);
       const scoreB = (b.views || 0) + (parseFloat(b.rating || 0) * 100000);
       return scoreB - scoreA;
    });

    return finalMovies;
  } catch (error) {
    console.error("Error fetching movies:", error);
    
    // Final desperate fallback in case of absolute failure
    try {
      const { data: cachedMovies } = await supabase.from('movies').select('*').limit(50);
      if (cachedMovies) return cachedMovies;
    } catch(e) {}
    
    return [];
  }
}
