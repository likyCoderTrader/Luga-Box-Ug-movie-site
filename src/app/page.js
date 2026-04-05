import MovieApp from '@/components/MovieApp';

async function getMovies() {
  try {
    const res = await fetch('https://vjluga.com/api/movies', {
      next: { revalidate: 3600 }
    });
    if (!res.ok) throw new Error('Failed to fetch movies');
    const data = await res.json();
    return data.movies || [];
  } catch (error) {
    console.error("Error fetching movies:", error);
    return [];
  }
}

export default async function Home() {
  const movies = await getMovies();
  return <MovieApp movies={movies} />;
}
