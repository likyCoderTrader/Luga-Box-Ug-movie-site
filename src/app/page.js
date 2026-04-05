import MovieApp from '@/components/MovieApp';
import { AuthProvider } from '@/context/AuthContext';
import { AppProvider } from '@/context/AppContext';

import { getMovies } from '@/utils/api';

export default async function Home() {
  const movies = await getMovies();
  return (
    <AuthProvider>
      <AppProvider>
        <MovieApp movies={movies} />
      </AppProvider>
    </AuthProvider>
  );
}
