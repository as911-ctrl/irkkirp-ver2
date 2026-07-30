document.addEventListener('DOMContentLoaded', async () => {
    const root = document.getElementById('catalogRenderBox');
    const search = document.getElementById('catalogSearchInput');
    const clear = document.getElementById('clearSearchBtn');
    const buttons = Array.from(document.querySelectorAll('.filter-tag-btn[data-target]'));
    const description = document.getElementById('categoryDescBox');

    if (!root || !search) return;

    let products = [];
    let activeCategory = 'all';
    const categoryNames = {
        all: 'Весь ассортимент', recke: 'RECKE BRICKEREI', modformat: 'Modformat',
        zhelez: 'Железногорский кирпич', oskol: 'Старооскольский кирпич',
        bavar: 'Баварская кладка', plinfa: 'Plinfa',
        flash: 'Флэш Графит'
    };
    const safe = value => String(value ?? '').replace(/[&<'"]/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[char]));
    const price = value => `${(Number(value) || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;

    function render() {
        const query = search.value.trim().toLowerCase();
        const shown = products.filter(item => {
            const searchable = `${item.title || ''} ${item.meta || ''} ${item.description || ''} ${item.category || ''}`.toLowerCase();
            return (activeCategory === 'all' || item.category === activeCategory) && searchable.includes(query);
        });

        clear.hidden = !query;
        if (description) {
            const sample = shown[0];
            description.classList.toggle('active-desc', activeCategory !== 'all' && !query && Boolean(sample));
            description.innerHTML = activeCategory !== 'all' && !query && sample
                ? `<div class="catalog-category-heading"><strong>${safe(categoryNames[activeCategory])}</strong><span>В каталоге ${shown.length} позиций</span></div>
                   <div class="catalog-category-specs"><span><b>Формат</b>${safe(sample.format || 'Уточняйте')}</span><span><b>Размер</b>${safe(sample.size || 'Уточняйте')}</span><span><b>Морозостойкость</b>${safe(sample.frost || 'Уточняйте')}</span><span><b>Водопоглощение</b>${safe(sample.water || 'Уточняйте')}</span><span><b>Поверхность</b>${safe(sample.surface || 'Уточняйте')}</span></div>`
                : '';
        }

        root.innerHTML = shown.length ? shown.map(item => `
            <a class="showcase-card catalog-store-card" href="product.html?id=${encodeURIComponent(item.id)}">
                <div class="showcase-img-box"><img class="catalog-brick-photo" src="${safe(item.img)}" alt="${safe(item.title)}" loading="lazy"></div>
                <div class="showcase-info">
                    <div class="catalog-card-top"><span class="showcase-meta">${safe(item.meta)}</span><em>${Number(item.stock) > 0 ? 'В наличии' : 'Под заказ'}</em></div>
                    <h3>${safe(item.title)}</h3>
                    <p class="showcase-short-desc">${safe(item.description || item.desc || '')}</p>
                    <div class="catalog-brick-price-tag"><small>Цена за шт.</small><strong>${price(item.price)}</strong></div>
                </div>
            </a>`).join('')
            : '<p class="catalog-empty-state">По этому запросу пока нет товаров. Попробуйте другой бренд или очистите поиск.</p>';
    }

    buttons.forEach(button => button.addEventListener('click', event => {
        event.preventDefault();
        activeCategory = button.dataset.target || 'all';
        buttons.forEach(item => item.classList.toggle('active', item === button));
        render();
    }));
    search.addEventListener('input', render);
    clear.addEventListener('click', () => { search.value = ''; search.focus(); render(); });

    try {
        products = await fetchProducts();
        render();
    } catch (error) {
        console.error('Не удалось загрузить каталог:', error);
        root.innerHTML = '<p class="catalog-empty-state">Каталог временно недоступен. Пожалуйста, обновите страницу позже.</p>';
    }
});
