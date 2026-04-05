import MovieApp from '@/components/MovieApp';
import { AuthProvider } from '@/context/AuthContext';
import { AppProvider } from '@/context/AppContext';
import { getMovies } from '@/utils/api';

export default async function WatchPage({ params }) {
  const { id } = await params;
  const movies = await getMovies();
  
  return (
    <AuthProvider>
      <AppProvider>
        <MovieApp movies={movies} initialWatchId={id} />
      </AppProvider>
    </AuthProvider>
  );
}
