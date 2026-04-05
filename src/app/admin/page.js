import { AuthProvider } from '@/context/AuthContext';
import { AppProvider } from '@/context/AppContext';
import AdminPanel from '@/components/admin/AdminPanel';

// Reuse the same fetch logic from main page
const GENRE_TO_ID = {
  'Action': '6', 'Comedy': '8', 'Horror': '9',
  'Kung Fu': '10', 'Animation': '12', 'Drama': '13',
};

async function getMovies() {
  try {
    const [vjRes, suRes] = await Promise.allSettled([
      fetch('https://vjluga.com/api/movies', { next: { revalidate: 3600 } }),
      fetch('https://api.s-u.in/api/popular', { next: { revalidate: 3600 } }),
    ]);
    let allMovies = [];
    if (vjRes.status === 'fulfilled' && vjRes.value.ok) {
      const data = await vjRes.value.json();
      allMovies = [...(data.movies || [])];
    }
    const mapSuData = (suData) => {
      if (!Array.isArray(suData)) return [];
      return suData.map(item => ({
        id: `su_${item.id}`, title: item.title, artwork_url: item.image_url,
        rating: (Math.random() * (9.5 - 7.5) + 7.5).toFixed(1),
        vj_labels: item.vj_name ? [`VJ ${item.vj_name}`] : ['VJ'],
        views: item.views || 0, video_url: item.download_url,
        category_ids: item.genres?.map(g => GENRE_TO_ID[g]).filter(Boolean) || ['15'],
        isSeriesGroup: item.type === 'series',
      }));
    };
    if (suRes.status === 'fulfilled' && suRes.value.ok) {
      const suData = await suRes.value.json();
      allMovies = [...allMovies, ...mapSuData(suData)];
    }
    return allMovies;
  } catch (e) { return []; }
}

export const metadata = {
  title: 'LugaBox Admin — Command Center',
  description: 'Platform administration and content management',
};

export default async function AdminPage() {
  const movies = await getMovies();
  return (
    <AuthProvider>
      <AppProvider>
        <AdminPanel movies={movies} />
      </AppProvider>
    </AuthProvider>
  );
}
