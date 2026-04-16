// ============================================
// ГЛАВНАЯ СТРАНИЦА (ЛЕНТА РАБОТ)
// ============================================

let currentFilter = "all";
let currentSort = "recommended";
let allWorks = [];
let isLoading = false;

// Загрузка работ из Supabase
// Загрузка работ из Supabase (упрощённый вариант без JOIN)
async function loadWorks() {
    if (isLoading) return;
    isLoading = true;
    
    const grid = document.getElementById("worksGrid");
    if (grid) {
        grid.innerHTML = '<div class="loading-spinner" style="grid-column: 1/-1; text-align: center; padding: 60px;"><i class="fas fa-spinner fa-pulse"></i> Загрузка работ...</div>';
    }
    
    try {
        if (!window.supabaseClient) {
            throw new Error('Supabase клиент не загружен');
        }
        
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Загружаем работы
        let query = supabase
            .from('works')
            .select('*')
            .eq('is_private', false)
            .order('created_at', { ascending: false })
            .limit(12);
        
        if (currentFilter !== "all") {
            query = query.eq('category', currentFilter);
        }
        
        const { data: works, error } = await query;
        if (error) throw error;
        
        // Загружаем профили авторов отдельно
        if (works && works.length > 0) {
            const userIds = [...new Set(works.map(w => w.user_id))];
            
            const { data: profiles, error: profilesError } = await supabase
                .from('profiles')
                .select('id, username, full_name, avatar_url')
                .in('id', userIds);
            
            if (!profilesError && profiles) {
                const profileMap = {};
                profiles.forEach(p => { profileMap[p.id] = p; });
                
                // Добавляем профили к работам
                allWorks = works.map(work => ({
                    ...work,
                    profiles: profileMap[work.user_id] || null
                }));
            } else {
                allWorks = works;
            }
        } else {
            allWorks = works || [];
        }
        
        renderWorks();
        
    } catch (error) {
        console.error("Ошибка загрузки работ:", error);
        if (grid) {
            grid.innerHTML = '<div class="error-message" style="grid-column: 1/-1; text-align: center; padding: 60px; color: #7D2826;"><i class="fas fa-exclamation-triangle"></i> Ошибка загрузки работ: ' + error.message + '</div>';
        }
    } finally {
        isLoading = false;
    }
}
// Рендер карточек работ
// Рендер карточек работ
function renderWorks() {
    const grid = document.getElementById("worksGrid");
    if (!grid) return;
    
    let filtered = [...allWorks];
    
    // Сортировка
    if (currentSort === "latest") {
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (currentSort === "oldest") {
        filtered.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else {
        // recommended — по лайкам
        filtered.sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
    }
    
    if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1; text-align: center; padding: 60px;"><i class="fas fa-images" style="font-size: 48px; color: #8A8861;"></i><p style="margin-top: 16px;">Пока нет работ в этой категории</p><p style="color: #8A8861;">Будьте первым, кто опубликует работу!</p></div>';
        return;
    }
    
    grid.innerHTML = filtered.map(work => {
        // Получаем данные автора (из JOIN или отдельно)
        const author = work.profiles || {};
        const authorName = author.full_name || author.username || 'Пользователь';
        // Аватар автора: если есть — используем, если нет — генерируем инициалы
        const authorAvatar = author.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=35&bold=true&name=${encodeURIComponent(authorName)}`;
        
        return `
            <div class="work-card" data-id="${work.id}">
                <a href="work-detail.html?id=${work.id}" style="text-decoration: none; color: inherit;">
                    <img src="${work.cover_image_url || 'https://placehold.co/320x240/8A8861/FFFDF6?text=No+Image'}" alt="${escapeHtml(work.title)}" class="card-image" loading="lazy">
                    <div class="card-info">
                        <div class="author">
                            <a href="profile.html?id=${work.user_id}" style="display: flex; align-items: center; gap: 8px; text-decoration: none; color: inherit;">
                                <div class="author-icon">
                                    <img src="${authorAvatar}" alt="${authorName}" style="width: 20px; height: 20px; border-radius: 50%; object-fit: cover;">
                                </div>
                                <span class="author-name">${escapeHtml(authorName)}</span>
                            </a>
                        </div>
                        <div class="stats">
                            <div class="stat-item"><i class="fas fa-heart"></i> ${work.likes_count || 0}</div>
                            <div class="stat-item"><i class="fas fa-eye"></i> ${work.views_count || 0}</div>
                        </div>
                    </div>
                </a>
            </div>
        `;
    }).join('');
}

// Поиск
let searchTimeout;
const searchInput = document.querySelector('.search-bar input');
if (searchInput) {
    searchInput.addEventListener('input', async (e) => {
        const query = e.target.value.trim();
        
        if (searchTimeout) clearTimeout(searchTimeout);
        
        searchTimeout = setTimeout(async () => {
            if (query.length === 0) {
                await loadWorks();
            } else {
                try {
                    const supabase = window.supabaseClient.getSupabaseClient();
                    const { data, error } = await supabase
                        .from('works')
                        .select('*')
                        .eq('is_private', false)
                        .ilike('title', `%${query}%`)
                        .limit(20);
                    
                    if (error) throw error;
                    allWorks = data || [];
                    renderWorks();
                } catch (error) {
                    console.error("Ошибка поиска:", error);
                }
            }
        }, 500);
    });
}

// Фильтры
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        currentFilter = btn.getAttribute('data-filter');
        await loadWorks();
    });
});

// Сортировка
const sortSelect = document.getElementById('sort-select');
if (sortSelect) {
    sortSelect.addEventListener('change', async (e) => {
        currentSort = e.target.value;
        renderWorks();
    });
}

// Эскейп для HTML
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Инициализация
// Инициализация
(async () => {
    // Ждём загрузку Supabase клиента
    let attempts = 0;
    const maxAttempts = 50;
    
    while (!window.supabaseClient && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
    }
    
    if (window.supabaseClient) {
        console.log('Supabase клиент загружен');
        await loadWorks();
    } else {
        console.error("Supabase клиент не загрузился");
        const grid = document.getElementById("worksGrid");
        if (grid) {
            grid.innerHTML = '<div class="error-message" style="text-align: center; padding: 60px; color: #7D2826;"><i class="fas fa-exclamation-triangle"></i> Не удалось подключиться к серверу. Обновите страницу.</div>';
        }
    }
})();