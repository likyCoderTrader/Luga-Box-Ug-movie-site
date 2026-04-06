
import styles from '../MovieApp.module.css'; // Temporarily using main module for simplicity or create new one

export function MovieCard({ movie, onClick, activeNav, index, isTop10 }) {
  if (!movie) return null;

  const handleImageError = (e) => {
    e.target.onerror = null;
    e.target.src = '/logo-full.png'; // Fallback to brand logo
  };

  return (
    <div className={styles.movieCard} onClick={() => onClick?.(movie)}>
      {isTop10 && <div className={styles.top10Number}>{index + 1}</div>}
      <div className={styles.movieCardImg}>
        <img 
          src={movie.artwork_url || '/logo-full.png'} 
          alt={movie.title} 
          onError={handleImageError}
          loading="lazy"
        />
        <div className={styles.movieMetaTop}>
          <div className={styles.ratingBadge}>
            <i className="ri-star-fill"></i>
            {movie.rating || '8.5'}
          </div>
          {movie.quality === '4K' && <div className={styles.qualityBadge}>4K</div>}
        </div>
        
        <div className={styles.moviePlayBtn}>
          <div className={styles.playIconWrap}>
            <i className="ri-play-fill"></i>
          </div>
        </div>

        <div className={styles.movieHoverPanel}>
          <strong className={styles.movieHoverTitle}>{movie.title}</strong>
          <div className={styles.movieHoverTags}>
            {movie.vj_labels?.slice(0, 2).map((vj, i) => (
              <span key={i} className={styles.hoverTag}>{vj}</span>
            ))}
            {movie.hasSeries && <span className={styles.hoverTag}>Series</span>}
          </div>
          <div className={styles.movieHoverMeta}>
            <span>{movie.year || '2025'}</span>
            <span>{movie.duration || '2h 15m'}</span>
          </div>
        </div>
      </div>
      
      <div className={styles.movieCardStaticInfo}>
        <h4 className={styles.movieCardTitle}>{movie.title}</h4>
        <p className={styles.movieCardGenres}>
          {movie.vj_labels?.join(' • ') || 'Translated Movie'}
        </p>
      </div>
    </div>
  );
}
