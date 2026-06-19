import { useEffect, useMemo, useState } from 'react';

const DASH = '—';

const rangeFilters = [
  {
    key: 'weight_kg',
    label: 'Вага, кг',
    minParam: 'min_weight_kg',
    maxParam: 'max_weight_kg',
    max: 1200,
    step: 1,
  },
  {
    key: 'wingspan_m',
    label: 'Розмах крил, м',
    minParam: 'min_wingspan_m',
    maxParam: 'max_wingspan_m',
    max: 20,
    step: 0.1,
  },
  {
    key: 'speed_kmh',
    label: 'Швидкість, км/год',
    minParam: 'min_speed_kmh',
    maxParam: 'max_speed_kmh',
    max: 1000,
    step: 1,
  },
  {
    key: 'range_km',
    label: 'Дальність, км',
    minParam: 'min_range_km',
    maxParam: 'max_range_km',
    max: 3000,
    step: 1,
  },
  {
    key: 'ceiling_m',
    label: 'Стеля, м',
    minParam: 'min_ceiling_m',
    maxParam: 'max_ceiling_m',
    max: 15000,
    step: 100,
  },
  {
    key: 'price_usd',
    label: 'Ціна, USD',
    minParam: 'min_price_usd',
    maxParam: 'max_price_usd',
    max: 10000000,
    step: 1000,
  },
];

function createEmptyRanges() {
  return Object.fromEntries(
    rangeFilters.map((filter) => [filter.key, { min: '', max: '' }]),
  );
}

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return response.json();
}

function getImageUrl(path) {
  if (!path) {
    return '';
  }

  return `/${path.replace(/^\/+/, '')}`;
}

function getDroneImages(drone) {
  if (Array.isArray(drone.images) && drone.images.length > 0) {
    return [...drone.images].sort((left, right) => left.image_order - right.image_order);
  }

  if (drone.main_image_path) {
    return [
      {
        id: `${drone.id}-main`,
        path: drone.main_image_path,
        image_order: 1,
        is_main: true,
      },
    ];
  }

  return [];
}

function formatNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') {
    return DASH;
  }

  return new Intl.NumberFormat('uk-UA', {
    maximumFractionDigits: 2,
    ...options,
  }).format(Number(value));
}

function formatMetric(value, unit, options) {
  if (value === null || value === undefined) {
    return DASH;
  }

  return `${formatNumber(value, options)} ${unit}`;
}

function formatPrice(value) {
  if (value === null || value === undefined) {
    return DASH;
  }

  return `$${formatNumber(value, { maximumFractionDigits: 0 }).replace(/\s/g, ' ')}`;
}

function formatEngine(engineCount, engineType) {
  if (engineCount && engineType) {
    return `${engineCount} × ${engineType}`;
  }

  if (engineType) {
    return engineType;
  }

  if (engineCount) {
    return `${engineCount}`;
  }

  return DASH;
}

function formatPayload(payloadKg, warheadKg) {
  const parts = [];

  if (payloadKg !== null && payloadKg !== undefined) {
    parts.push(`корисне ${formatNumber(payloadKg)} кг`);
  }

  if (warheadKg !== null && warheadKg !== undefined) {
    parts.push(`БЧ ${formatNumber(warheadKg)} кг`);
  }

  return parts.length > 0 ? parts.join(' / ') : DASH;
}

function formatCategoryTag(category) {
  return category ? `#${category.toLocaleLowerCase('uk-UA')}` : '';
}

function Topbar({ query, onQueryChange, sidebarOpen, onSidebarToggle, theme, onThemeToggle }) {
  return (
    <header className="topbar">
      <div className="brand">
        <button
          className="icon-button"
          type="button"
          title={sidebarOpen ? 'Сховати фільтри' : 'Показати фільтри'}
          aria-label={sidebarOpen ? 'Сховати фільтри' : 'Показати фільтри'}
          onClick={onSidebarToggle}
        >
          ☰
        </button>
        <div className="brand-title">
          <strong>RF Drone Catalog</strong>
          <span>Каталог БпЛА</span>
        </div>
      </div>

      <div className="search-box">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Пошук за назвою дрона..."
          aria-label="Пошук за назвою дрона"
        />
      </div>

      <div className="top-actions">
        <button
          className="icon-button"
          type="button"
          title="Змінити тему"
          aria-label="Змінити тему"
          onClick={onThemeToggle}
        >
          {theme === 'light' ? '☼' : '☾'}
        </button>
      </div>
    </header>
  );
}

function FilterSection({ title, children }) {
  return (
    <section className="filter-section">
      <div className="filter-title">
        <span>{title}</span>
        <span aria-hidden="true">⌄</span>
      </div>
      {children}
    </section>
  );
}

function RangeControl({ filter, value, onChange }) {
  const maxSliderValue = value.max || filter.max;

  return (
    <div className="range-control">
      <div className="range-label">{filter.label}</div>
      <input
        type="range"
        min="0"
        max={filter.max}
        step={filter.step}
        value={maxSliderValue}
        onChange={(event) => onChange(filter.key, 'max', event.target.value)}
        aria-label={`${filter.label} максимум`}
      />
      <div className="range-inputs">
        <input
          type="number"
          min="0"
          step={filter.step}
          value={value.min}
          placeholder="від"
          onChange={(event) => onChange(filter.key, 'min', event.target.value)}
          aria-label={`${filter.label} мінімум`}
        />
        <span>—</span>
        <input
          type="number"
          min="0"
          step={filter.step}
          value={value.max}
          placeholder="до"
          onChange={(event) => onChange(filter.key, 'max', event.target.value)}
          aria-label={`${filter.label} максимум`}
        />
      </div>
    </div>
  );
}

function Sidebar({
  categories,
  engineTypes,
  categoryCounts,
  engineTypeCounts,
  selectedCategoryIds,
  selectedEngineTypeIds,
  rangeValues,
  onCategoryToggle,
  onEngineTypeToggle,
  onRangeChange,
  onReset,
  onApply,
  onClose,
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-inner">
        <div className="filter-header">
          <h2>Фільтри</h2>
          <button className="icon-button" type="button" title="Закрити" aria-label="Закрити фільтри" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="filter-scroll">
          <FilterSection title="Категорія">
            {categories.map((category) => (
              <label className="check-row" key={category.id}>
                <input
                  type="checkbox"
                  checked={selectedCategoryIds.includes(category.id)}
                  onChange={() => onCategoryToggle(category.id)}
                />
                <span>{category.name}</span>
                <span className="count-pill">{categoryCounts.get(category.id) || 0}</span>
              </label>
            ))}
          </FilterSection>

          <FilterSection title="Тип двигуна">
            {engineTypes.map((engine) => (
              <label className="check-row" key={engine.id}>
                <input
                  type="checkbox"
                  checked={selectedEngineTypeIds.includes(engine.id)}
                  onChange={() => onEngineTypeToggle(engine.id)}
                />
                <span>{engine.name}</span>
                <span className="count-pill">{engineTypeCounts.get(engine.id) || 0}</span>
              </label>
            ))}
          </FilterSection>

          <FilterSection title="Числові параметри">
            {rangeFilters.map((filter) => (
              <RangeControl
                key={filter.key}
                filter={filter}
                value={rangeValues[filter.key]}
                onChange={onRangeChange}
              />
            ))}
          </FilterSection>
        </div>

        <div className="filter-footer">
          <button className="button" type="button" onClick={onReset}>Скинути</button>
          <button className="button primary" type="button" onClick={onApply}>Застосувати</button>
        </div>
      </div>
    </aside>
  );
}

function DronePlaceholder({ text = 'Зображення БпЛА' }) {
  return (
    <div className="placeholder-plane" aria-hidden="true">
      <div>
        <svg viewBox="0 0 260 120" fill="none">
          <path
            d="M20 62L112 48L143 14C149 7 162 10 161 21L156 48L236 59C244 60 244 72 236 73L156 84L161 100C164 110 151 116 144 108L113 84L20 71C12 70 12 63 20 62Z"
            fill="currentColor"
          />
          <path d="M122 49L136 84" stroke="rgba(255,255,255,.55)" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <div className="ph-title">{text}</div>
      </div>
    </div>
  );
}

function SpecRow({ label, value }) {
  return (
    <div className="spec-row">
      <div className="spec-label">{label}:</div>
      <div className="spec-value">{value}</div>
    </div>
  );
}

function DroneCard({ drone, onOpenLightbox }) {
  const images = getDroneImages(drone);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const selectedImage = images[selectedImageIndex] || images[0];
  const imageUrl = getImageUrl(selectedImage?.path);
  const hasMultipleImages = images.length > 1;

  useEffect(() => {
    setSelectedImageIndex(0);
  }, [drone.id, images.length]);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
  }, [imageUrl]);

  function showPreviousImage() {
    if (!hasMultipleImages) {
      return;
    }

    setSelectedImageIndex((current) => (current - 1 + images.length) % images.length);
  }

  function showNextImage() {
    if (!hasMultipleImages) {
      return;
    }

    setSelectedImageIndex((current) => (current + 1) % images.length);
  }

  return (
    <article className="drone-card">
      <div className={`image-wrap ${imageLoaded && !imageFailed ? 'has-real-image' : ''}`}>
        {imageUrl && !imageFailed && (
          <img
            src={imageUrl}
            alt={drone.name}
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
          />
        )}
        <DronePlaceholder text={images.length === 0 ? 'Немає фото' : 'Зображення БпЛА'} />
        {hasMultipleImages && (
          <>
            <button
              className="image-nav image-nav-prev"
              type="button"
              title="Попереднє зображення"
              aria-label="Попереднє зображення"
              onClick={showPreviousImage}
            >
              ‹
            </button>
            <button
              className="image-nav image-nav-next"
              type="button"
              title="Наступне зображення"
              aria-label="Наступне зображення"
              onClick={showNextImage}
            >
              ›
            </button>
            <div className="image-counter">
              {selectedImageIndex + 1} / {images.length}
            </div>
          </>
        )}
        {images.length > 0 && (
          <button
            className="image-expand"
            type="button"
            title="Відкрити зображення"
            aria-label="Відкрити зображення"
            onClick={() => onOpenLightbox(drone, selectedImageIndex)}
          >
            ⛶
          </button>
        )}
      </div>

      <div className="card-body">
        <div className="card-head">
          <h3>{drone.name}</h3>
        </div>

        <div className="spec-list">
          <SpecRow label="Вага" value={formatMetric(drone.weight_kg, 'кг')} />
          <SpecRow label="Розмах крил" value={formatMetric(drone.wingspan_m, 'м')} />
          <SpecRow label="Макс. швидкість" value={formatMetric(drone.speed_kmh, 'км/год')} />
          <SpecRow label="Стеля" value={formatMetric(drone.ceiling_m, 'м')} />
          <SpecRow label="Дальність" value={formatMetric(drone.range_km, 'км')} />
          <SpecRow label="Тривалість польоту" value={formatMetric(drone.endurance_h, 'год')} />
          <SpecRow label="Двигун" value={formatEngine(drone.engine_count, drone.engine_type)} />
          <SpecRow label="Корисне навантаження / БЧ" value={formatPayload(drone.payload_kg, drone.warhead_kg)} />
          <SpecRow label="Ціна" value={formatPrice(drone.price_usd)} />
        </div>

        <div className="card-footer">
          <span className="category-tag">{formatCategoryTag(drone.category)}</span>
        </div>
      </div>
    </article>
  );
}

function Lightbox({ lightbox, onClose, onMove }) {
  const drone = lightbox?.drone;
  const images = drone ? getDroneImages(drone) : [];
  const imageIndex = lightbox?.imageIndex || 0;
  const selectedImage = images[imageIndex] || images[0];
  const hasMultipleImages = images.length > 1;
  const imageUrl = getImageUrl(selectedImage?.path);

  useEffect(() => {
    if (!lightbox) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }

      if (event.key === 'ArrowLeft' && hasMultipleImages) {
        event.preventDefault();
        onMove(-1);
      }

      if (event.key === 'ArrowRight' && hasMultipleImages) {
        event.preventDefault();
        onMove(1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasMultipleImages, lightbox, onClose, onMove]);

  if (!lightbox || !drone || !selectedImage) {
    return null;
  }

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${drone.name} зображення`}
      onClick={onClose}
    >
      <div className="lightbox-panel" onClick={(event) => event.stopPropagation()}>
        <div className="lightbox-top">
          <div>
            <div className="lightbox-title">{drone.name}</div>
          </div>
          <button
            className="lightbox-close"
            type="button"
            title="Закрити"
            aria-label="Закрити"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="lightbox-image-frame">
          {hasMultipleImages && (
            <button
              className="lightbox-nav lightbox-nav-prev"
              type="button"
              title="Попереднє зображення"
              aria-label="Попереднє зображення"
              onClick={() => onMove(-1)}
            >
              ‹
            </button>
          )}

          <img src={imageUrl} alt={drone.name} />

          {hasMultipleImages && (
            <button
              className="lightbox-nav lightbox-nav-next"
              type="button"
              title="Наступне зображення"
              aria-label="Наступне зображення"
              onClick={() => onMove(1)}
            >
              ›
            </button>
          )}
        </div>

        <div className="lightbox-footer">
          <span>{imageIndex + 1} / {images.length}</span>
        </div>
      </div>
    </div>
  );
}

function countBy(rows, key) {
  const counts = new Map();

  rows.forEach((row) => {
    const value = row[key];
    if (value !== null && value !== undefined) {
      counts.set(value, (counts.get(value) || 0) + 1);
    }
  });

  return counts;
}

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState('light');
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [engineTypes, setEngineTypes] = useState([]);
  const [drones, setDrones] = useState([]);
  const [allDrones, setAllDrones] = useState([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [selectedEngineTypeIds, setSelectedEngineTypeIds] = useState([]);
  const [rangeValues, setRangeValues] = useState(createEmptyRanges);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchJson('/api/categories', controller.signal),
      fetchJson('/api/engine-types', controller.signal),
      fetchJson('/api/drones', controller.signal),
    ])
      .then(([categoryRows, engineRows, droneRows]) => {
        setCategories(categoryRows);
        setEngineTypes(engineRows);
        setAllDrones(droneRows);
      })
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') {
          setError(`Не вдалося завантажити довідники: ${fetchError.message}`);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();

    if (query.trim()) {
      params.set('search', query.trim());
    }

    selectedCategoryIds.forEach((id) => params.append('category_id', String(id)));
    selectedEngineTypeIds.forEach((id) => params.append('engine_type_id', String(id)));

    rangeFilters.forEach((filter) => {
      const value = rangeValues[filter.key];
      if (value.min !== '') {
        params.set(filter.minParam, value.min);
      }
      if (value.max !== '') {
        params.set(filter.maxParam, value.max);
      }
    });

    setIsLoading(true);

    fetchJson(`/api/drones${params.toString() ? `?${params.toString()}` : ''}`, controller.signal)
      .then((rows) => {
        setDrones(rows);
        setError('');
      })
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') {
          setError(`Не вдалося завантажити каталог: ${fetchError.message}`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [query, selectedCategoryIds, selectedEngineTypeIds, rangeValues, refreshKey]);

  const categoryCounts = useMemo(() => countBy(allDrones, 'category_id'), [allDrones]);
  const engineTypeCounts = useMemo(() => countBy(allDrones, 'engine_type_id'), [allDrones]);

  function toggleCategory(categoryId) {
    setSelectedCategoryIds((current) =>
      current.includes(categoryId)
        ? current.filter((item) => item !== categoryId)
        : [...current, categoryId],
    );
  }

  function toggleEngineType(engineTypeId) {
    setSelectedEngineTypeIds((current) =>
      current.includes(engineTypeId)
        ? current.filter((item) => item !== engineTypeId)
        : [...current, engineTypeId],
    );
  }

  function updateRange(filterKey, bound, value) {
    setRangeValues((current) => ({
      ...current,
      [filterKey]: {
        ...current[filterKey],
        [bound]: value,
      },
    }));
  }

  function resetFilters() {
    setQuery('');
    setSelectedCategoryIds([]);
    setSelectedEngineTypeIds([]);
    setRangeValues(createEmptyRanges());
  }

  function refreshDrones() {
    setRefreshKey((current) => current + 1);
  }

  function openLightbox(drone, imageIndex) {
    setLightbox({ drone, imageIndex });
  }

  function closeLightbox() {
    setLightbox(null);
  }

  function moveLightboxImage(direction) {
    setLightbox((current) => {
      if (!current) {
        return current;
      }

      const imageCount = getDroneImages(current.drone).length;
      if (imageCount < 2) {
        return current;
      }

      return {
        ...current,
        imageIndex: (current.imageIndex + direction + imageCount) % imageCount,
      };
    });
  }

  return (
    <div className="app">
      <Topbar
        query={query}
        onQueryChange={setQuery}
        sidebarOpen={sidebarOpen}
        onSidebarToggle={() => setSidebarOpen((open) => !open)}
        theme={theme}
        onThemeToggle={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
      />

      <main className={`layout ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
        {sidebarOpen && (
          <Sidebar
            categories={categories}
            engineTypes={engineTypes}
            categoryCounts={categoryCounts}
            engineTypeCounts={engineTypeCounts}
            selectedCategoryIds={selectedCategoryIds}
            selectedEngineTypeIds={selectedEngineTypeIds}
            rangeValues={rangeValues}
            onCategoryToggle={toggleCategory}
            onEngineTypeToggle={toggleEngineType}
            onRangeChange={updateRange}
            onReset={resetFilters}
            onApply={refreshDrones}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        <section className="content">
          <div className="content-bar">
            <div className="result-count">
              Знайдено: <strong>{drones.length}</strong> дронів
            </div>
          </div>

          {error ? (
            <div className="empty-state error-state">
              <div>
                <h3>Помилка завантаження</h3>
                <p>{error}</p>
              </div>
            </div>
          ) : isLoading ? (
            <div className="empty-state loading-state">
              <div>
                <h3>Завантаження каталогу</h3>
                <p>Дані оновлюються з локальної бази.</p>
              </div>
            </div>
          ) : drones.length === 0 ? (
            <div className="empty-state">
              <div>
                <h3>Нічого не знайдено</h3>
                <p>Зміни пошуковий запит або скинь фільтри.</p>
              </div>
            </div>
          ) : (
            <div className="cards">
              {drones.map((drone) => (
                <DroneCard key={drone.id} drone={drone} onOpenLightbox={openLightbox} />
              ))}
            </div>
          )}
        </section>
      </main>

      <Lightbox
        lightbox={lightbox}
        onClose={closeLightbox}
        onMove={moveLightboxImage}
      />
    </div>
  );
}

export default App;
