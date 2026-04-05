"use client";

import { useState } from 'react';
import styles from './MovieGrid.module.css';

export default function MovieGrid({ initialMovies }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedMovie, setSelectedMovie] = useState(null);

  const filters = ['all', 'VJ Junior', 'VJ Ice P'];

  const filteredMovies = initialMovies.filter((movie) => {
    const titleMatch = movie.title?.toLowerCase().includes(searchTerm.toLowerCase());
    const vjMatch = movie.vj_labels?.some((vj) => vj.toLowerCase().includes(searchTerm.toLowerCase()));
    const tagMatch = movie.tags?.some((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesSearch = titleMatch || vjMatch || tagMatch;
    
    let matchesFilter = true;
    if (activeFilter !== 'all') {
      matchesFilter = movie.vj_labels?.includes(activeFilter);
    }
    
    return matchesSearch && matchesFilter;
  });

  const getPrimaryVj = (labels) => (labels && labels.length > 0 ? labels[0] : 'Unknown');

  return (
    <>
      <div className={styles.controlsLayer}>
        <div className={styles.searchBar}>
          <i className="ri-search-line"></i>
          <input 
            type="text" 
            placeholder="Search by title, VJ, or tag..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.contentHeader}>
        <h3 className={styles.sectionTitle}>Latest & Trending</h3>
        <div className={styles.filterControls}>
          {filters.map(filter => (
            <button 
              key={filter}
              className={`${styles.filterBtn} ${activeFilter === filter ? styles.active : ''}`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {filteredMovies.length === 0 ? (
         <div className={styles.emptyState}>
           <i className="ri-error-warning-line"></i>
           <p>No movies found matching your criteria.</p>
         </div>
      ) : (
        <div className={styles.movieGrid}>
          {filteredMovies.map((movie) => (
            <div 
              key={movie.id} 
              className={styles.movieCard}
              onClick={() => setSelectedMovie(movie)}
            >
              <div className={styles.cardArtwork}>
                {/* Notice: Not using next/image directly to avoid config errors with unconfigured remote domains */}
                <img 
                  src={movie.artwork_url || 'https://via.placeholder.com/300x450?text=No+Cover'} 
                  alt={movie.title} 
                  loading="lazy" 
                />
                <div className={styles.cardOverlay}>
                  <i className={`ri-play-circle-fill ${styles.playIcon}`}></i>
                </div>
              </div>
              <div className={styles.cardInfo}>
                <h3 className={styles.cardTitle}>{movie.title}</h3>
                <div className={styles.cardMeta}>
                  <span className={styles.vjLabel}>{getPrimaryVj(movie.vj_labels)}</span>
                  <div className={styles.stats}>
                    <i className="ri-eye-line"></i> {movie.views || 0}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {selectedMovie && (
        <div className={`${styles.modalOverlay} ${styles.active}`} onClick={(e) => {
          if (e.target.classList.contains(styles.modalOverlay)) {
            setSelectedMovie(null);
          }
        }}>
          <div className={styles.modalContent}>
            <button className={styles.closeBtn} onClick={() => setSelectedMovie(null)}>
              <i className="ri-close-line"></i>
            </button>
            <div className={styles.modalBody}>
              <div className={styles.modalArtworkWrapper}>
                <img 
                  src={selectedMovie.artwork_url || 'https://via.placeholder.com/800x1200?text=No+Cover'} 
                  alt={selectedMovie.title} 
                />
                <div className={styles.playBtnOverlay}>
                  <a href={selectedMovie.video_url || '#'} target="_blank" rel="noreferrer" className={styles.watchBtn}>
                    <i className="ri-play-fill"></i> Watch Trailer
                  </a>
                </div>
              </div>
              <div className={styles.modalDetails}>
                <div className={styles.modalHeader}>
                  <h2>{selectedMovie.title}</h2>
                  <span className={styles.vjBadge}>{getPrimaryVj(selectedMovie.vj_labels)}</span>
                </div>
                
                <div className={styles.modalStats}>
                  <div className={styles.stat}><i className="ri-eye-line"></i> <span>{selectedMovie.views || 0}</span></div>
                  <div className={styles.stat}><i className="ri-download-line"></i> <span>{selectedMovie.downloads || 0}</span></div>
                  <div className={styles.stat}><i className="ri-heart-3-line"></i> <span>{selectedMovie.likes || 0}</span></div>
                </div>
                
                <div className={styles.modalDescription}>
                  <h3>Synopsis</h3>
                  <p>{selectedMovie.description || 'No description available.'}</p>
                </div>

                <div className={styles.modalTags}>
                  {selectedMovie.tags?.map(tag => (
                    <span key={tag} className={styles.tag}>{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
